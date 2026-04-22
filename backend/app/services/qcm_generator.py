"""
Generation automatique de QCM via LLM (independant du RAG).
"""
import json
import logging
import re
from difflib import SequenceMatcher
from typing import List, Optional, Tuple

from langchain_groq import ChatGroq
from langchain_core.documents import Document

from app.core.config import settings
from app.services.document_loader import load_documents


_LLM_INSTANCE: Optional[ChatGroq] = None
_LOGGER = logging.getLogger(__name__)
_QCM_SOURCE_FILE = "PFD pour le chatbot des cours de sécurité routière.pdf"
_QCM_CONTEXT_MAX_CHARS = 8000


def _get_llm() -> ChatGroq:
    global _LLM_INSTANCE
    if _LLM_INSTANCE is None:
        max_tokens = max(2048, settings.MAX_TOKENS)
        max_tokens = min(3500, max_tokens)
        _LLM_INSTANCE = ChatGroq(
            model=settings.GROQ_MODEL,
            groq_api_key=settings.GROQ_API_KEY,
            max_tokens=max_tokens,
            temperature=0.2,
        )
    return _LLM_INSTANCE


def _normalize(text: str) -> str:
    t = text.lower()
    t = re.sub(r"[^a-z0-9\u0600-\u06FF\s]", " ", t)
    t = re.sub(r"\s+", " ", t).strip()
    return t


def _tokenize(text: str) -> List[str]:
    t = _normalize(text)
    return [tok for tok in t.split(" ") if len(tok) >= 3]


def _jaccard(a: str, b: str) -> float:
    ta = set(_tokenize(a))
    tb = set(_tokenize(b))
    if not ta or not tb:
        return 0.0
    return len(ta & tb) / max(len(ta | tb), 1)


def _sequence_ratio(a: str, b: str) -> float:
    return SequenceMatcher(None, _normalize(a), _normalize(b)).ratio()


def _is_similar(a: str, b: str) -> bool:
    if _normalize(a) == _normalize(b):
        return True
    if _sequence_ratio(a, b) >= 0.94:
        return True
    if _jaccard(a, b) >= 0.85:
        return True
    return False


def _strip_newlines_in_strings(text: str) -> str:
    out = []
    in_string = False
    escape = False

    for ch in text:
        if in_string:
            if escape:
                out.append(ch)
                escape = False
                continue
            if ch == "\\":
                out.append(ch)
                escape = True
                continue
            if ch == '"':
                in_string = False
                out.append(ch)
                continue
            if ch in ("\n", "\r"):
                out.append(" ")
                continue
            out.append(ch)
            continue

        if ch == '"':
            in_string = True
        out.append(ch)

    return "".join(out)


def _extract_balanced_json(text: str) -> str:
    start_obj = text.find("{")
    start_arr = text.find("[")
    starts = [i for i in (start_obj, start_arr) if i != -1]
    if not starts:
        return text

    start = min(starts)
    stack: List[str] = []
    in_string = False
    escape = False

    for i in range(start, len(text)):
        ch = text[i]
        if in_string:
            if escape:
                escape = False
                continue
            if ch == "\\":
                escape = True
                continue
            if ch == '"':
                in_string = False
            continue

        if ch == '"':
            in_string = True
            continue
        if ch in ("{", "["):
            stack.append(ch)
            continue
        if ch in ("}", "]"):
            if stack:
                stack.pop()
            if not stack:
                return text[start:i + 1]

    return text[start:]


def _close_unbalanced_json(text: str) -> str:
    stack: List[str] = []
    in_string = False
    escape = False

    for ch in text:
        if in_string:
            if escape:
                escape = False
                continue
            if ch == "\\":
                escape = True
                continue
            if ch == '"':
                in_string = False
            continue

        if ch == '"':
            in_string = True
            continue
        if ch in ("{", "["):
            stack.append(ch)
            continue
        if ch in ("}", "]"):
            if stack:
                stack.pop()

    if in_string or not stack:
        return text

    closers = []
    for opener in reversed(stack):
        closers.append("}" if opener == "{" else "]")
    return text + "".join(closers)


def _cleanup_json(text: str) -> str:
    cleaned = text
    cleaned = cleaned.replace("\u201c", '"').replace("\u201d", '"')
    cleaned = cleaned.replace("\u2019", "'").replace("`", '"')
    cleaned = cleaned.replace("\u2028", " ").replace("\u2029", " ")
    cleaned = cleaned.replace("\r\n", " ").replace("\n", " ").replace("\r", " ")
    cleaned = re.sub(r"[\x00-\x08\x0b\x0c\x0e-\x1f]", " ", cleaned)
    cleaned = _strip_newlines_in_strings(cleaned)
    cleaned = re.sub(r",\s*([}\]])", r"\1", cleaned)
    return cleaned


def _extract_json(text: str) -> dict:
    cleaned = text.strip()
    if cleaned.startswith("```"):
        cleaned = re.sub(r"^```[a-zA-Z]*", "", cleaned)
        cleaned = cleaned.strip().rstrip("```").strip()

    payload = _extract_balanced_json(cleaned)
    payload = _cleanup_json(payload)
    payload = _close_unbalanced_json(payload)

    try:
        return json.loads(payload)
    except json.JSONDecodeError:
        # Fallback: try Python literal evaluation for single-quoted JSON.
        try:
            import ast

            py_like = re.sub(r"\btrue\b", "True", payload, flags=re.IGNORECASE)
            py_like = re.sub(r"\bfalse\b", "False", py_like, flags=re.IGNORECASE)
            py_like = re.sub(r"\bnull\b", "None", py_like, flags=re.IGNORECASE)
            return ast.literal_eval(py_like)
        except Exception as exc:
            raise ValueError("JSON invalide retourne par le modele.") from exc


def _extract_questions_from_text(text: str) -> List[dict]:
    cleaned = _cleanup_json(text)
    marker = cleaned.find("\"questions\"")
    if marker != -1:
        sub = cleaned[marker:]
        array_start = sub.find("[")
        if array_start != -1:
            cleaned = sub[array_start:]

    start = cleaned.find("[")
    if start != -1:
        cleaned = cleaned[start:]

    questions: List[dict] = []
    depth = 0
    in_string = False
    escape = False
    buf: List[str] = []
    capturing = False

    for ch in cleaned:
        if in_string:
            buf.append(ch)
            if escape:
                escape = False
                continue
            if ch == "\\":
                escape = True
                continue
            if ch == '"':
                in_string = False
            continue

        if ch == '"':
            in_string = True
            buf.append(ch)
            continue

        if ch == "{":
            depth += 1
            capturing = True
            buf.append(ch)
            continue

        if ch == "}":
            if capturing:
                depth -= 1
                buf.append(ch)
                if depth == 0:
                    raw_obj = "".join(buf)
                    buf = []
                    capturing = False
                    try:
                        obj_text = _cleanup_json(raw_obj)
                        obj_text = _close_unbalanced_json(obj_text)
                        obj = json.loads(obj_text)
                        if isinstance(obj, dict):
                            questions.append(obj)
                    except Exception:
                        pass
            continue

        if capturing:
            buf.append(ch)

    return questions


def _parse_questions_from_response(content: str) -> Tuple[dict, List[dict]]:
    try:
        payload = _extract_json(content)
    except ValueError:
        questions = _extract_questions_from_text(content)
        payload = {"title": "QCM genere", "description": "QCM auto-genere"}
        return payload, questions

    if isinstance(payload, list):
        return {"title": "QCM genere", "description": "QCM auto-genere"}, payload
    if isinstance(payload, dict):
        return payload, payload.get("questions") or []

    return {"title": "QCM genere", "description": "QCM auto-genere"}, []


def _build_context(language: str, max_chars: int = _QCM_CONTEXT_MAX_CHARS) -> str:
    docs = load_documents()
    filtered = [
        d for d in docs
        if d.metadata.get("language") == language
        and d.metadata.get("source") == _QCM_SOURCE_FILE
    ]
    if not filtered:
        return ""

    parts: List[str] = []
    total = 0
    for doc in filtered:
        source = doc.metadata.get("source", "document")
        snippet = doc.page_content.strip()
        if not snippet:
            continue
        snippet = snippet[:3000]
        block = f"Source: {source}\n{snippet}"
        parts.append(block)
        total += len(block)
        if total >= max_chars:
            break

    return "\n\n---\n\n".join(parts)


def _build_prompt(
    context: str,
    language: str,
    mode: str,
    theme: Optional[str],
    question_count: int,
    difficulty: str,
) -> str:
    if language == "ar":
        theme_line = f"الموضوع المحدد: {theme}" if theme else ""
        return f"""أنت خبير في السلامة المرورية في تونس.
    اكتب اختبار اختيار من متعدد (QCM) بصيغة JSON فقط وبشكل مضغوط.
المطلوب:
- عدد الأسئلة: {question_count}
- مستوى الصعوبة: {difficulty}
- كل سؤال يحتوي 4 إجابات بالضبط مع إجابة صحيحة واحدة.
- تجنب التكرار وإعادة صياغة نفس المفهوم.
- يجب أن يذكر العنوان الموضوع المحدد (أو قائمة الموضوعات).
- لا تضف أي نص خارج JSON.
    - JSON صارم: علامات اقتباس مزدوجة فقط، بدون فواصل زائدة، ولا أسطر داخل النصوص.
{theme_line}

هيكل JSON المطلوب:
{{
  "title": "...",
  "description": "...",
  "questions": [
    {{
      "text": "...",
    "explanation": "... (جملة قصيرة جدا)",
      "answers": [
        {{"text": "...", "is_correct": true}},
        {{"text": "...", "is_correct": false}},
        {{"text": "...", "is_correct": false}},
        {{"text": "...", "is_correct": false}}
      ]
    }}
  ]
}}

السياق:
{context}
"""

    theme_line = f"Theme specifique: {theme}" if theme else ""
    return f"""Tu es un expert en securite routiere en Tunisie.
Genere un QCM au format JSON uniquement et compact.
Exigences:
- Nombre de questions: {question_count}
- Niveau: {difficulty}
- 4 reponses par question, 1 seule correcte.
- Evite toute repetition ou reformulation d'un meme concept.
- Le titre doit mentionner le theme (ou la liste des themes).
- Aucun texte hors JSON.
- JSON strict: guillemets doubles, pas de virgules finales, pas de retours a la ligne dans les chaines.
{theme_line}

Format JSON attendu:
{{
  "title": "...",
  "description": "...",
  "questions": [
    {{
      "text": "...",
    "explanation": "... (tres court)",
      "answers": [
        {{"text": "...", "is_correct": true}},
        {{"text": "...", "is_correct": false}},
        {{"text": "...", "is_correct": false}},
        {{"text": "...", "is_correct": false}}
      ]
    }}
  ]
}}

Contexte:
{context}
"""


def _filter_questions(
    questions: List[dict],
    existing_questions: List[str],
) -> List[dict]:
    kept: List[dict] = []
    existing = existing_questions[:]

    for item in questions:
        text = (item.get("text") or "").strip()
        if not text:
            continue

        is_dup = any(_is_similar(text, old) for old in existing)
        if is_dup:
            continue

        is_dup_local = any(_is_similar(text, k.get("text", "")) for k in kept)
        if is_dup_local:
            continue

        kept.append(item)
        existing.append(text)

    return kept


def generate_qcm_from_docs(
    language: str,
    mode: str,
    theme: Optional[str],
    question_count: int,
    difficulty: str,
    existing_questions: List[str],
) -> dict:
    context = _build_context(language)
    if not context:
        raise ValueError("Aucun document disponible pour la generation.")

    llm = _get_llm()
    remaining = question_count
    attempts = 0
    collected: List[dict] = []
    existing = existing_questions[:]
    payload: dict = {"title": "QCM genere", "description": "QCM auto-genere"}
    last_cleaned: List[dict] = []

    while remaining > 0 and attempts < 6:
        batch_size = min(5, remaining)
        prompt = _build_prompt(context, language, mode, theme, batch_size, difficulty)
        response = llm.invoke(prompt)
        content = response.content or ""
        _LOGGER.info("QCM LLM response length: %s", len(content))

        payload_part, questions = _parse_questions_from_response(content)
        if not questions:
            _LOGGER.error("QCM LLM raw response (truncated): %s", content[:2000])

        if payload_part.get("title"):
            payload["title"] = payload_part.get("title")
        if payload_part.get("description"):
            payload["description"] = payload_part.get("description")

        cleaned = []
        for q in questions:
            answers = q.get("answers") or []
            if len(answers) < 4:
                continue
            if not any(a.get("is_correct") for a in answers):
                continue
            q["answers"] = answers[:4]
            cleaned.append(q)

        last_cleaned = cleaned
        filtered = _filter_questions(cleaned, existing)
        for q in filtered:
            text = (q.get("text") or "").strip()
            if text:
                existing.append(text)

        collected.extend(filtered)
        remaining = question_count - len(collected)
        attempts += 1

        if remaining > 0 and not filtered:
            break

    if len(collected) < question_count:
        # Fallback: une passe plus permissive pour completer le quota.
        needed = question_count - len(collected)
        prompt = _build_prompt(context, language, mode, theme, min(10, needed), difficulty)
        response = llm.invoke(prompt)
        content = response.content or ""
        payload_part, questions = _parse_questions_from_response(content)
        if payload_part.get("title"):
            payload["title"] = payload_part.get("title")
        if payload_part.get("description"):
            payload["description"] = payload_part.get("description")

        cleaned = []
        for q in questions:
            answers = q.get("answers") or []
            if len(answers) < 4:
                continue
            if not any(a.get("is_correct") for a in answers):
                continue
            q["answers"] = answers[:4]
            cleaned.append(q)

        last_cleaned = cleaned

        existing_texts = {((q.get("text") or "").strip()) for q in collected}
        for q in cleaned:
            text = (q.get("text") or "").strip()
            if not text or text in existing_texts:
                continue
            collected.append(q)
            existing_texts.add(text)
            if len(collected) >= question_count:
                break

    if len(collected) < question_count and last_cleaned:
        existing_texts = {((q.get("text") or "").strip()) for q in collected}
        for q in last_cleaned:
            text = (q.get("text") or "").strip()
            if not text:
                continue
            if text in existing_texts:
                continue
            collected.append(q)
            existing_texts.add(text)
            if len(collected) >= question_count:
                break

    if len(collected) < question_count:
        if not collected:
            raise ValueError("Pas assez de questions uniques apres filtrage.")
        _LOGGER.warning(
            "Questions insuffisantes (%s/%s). Retour partiel.",
            len(collected),
            question_count,
        )

    payload["questions"] = collected[:question_count]
    return payload
