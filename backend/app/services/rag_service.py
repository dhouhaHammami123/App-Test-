"""
Service RAG (Retrieval-Augmented Generation).
Orchestre la recherche vectorielle + génération LLM.
Utilise Groq (gratuit) avec Llama 3.1 pour la génération.
"""
from typing import Optional
from langchain_groq import ChatGroq
from app.core.config import settings
from app.services.vector_store import search_similar
from app.services.language_detector import detect_language, get_system_prompt
from app.services.sign_detector import detect_signs_in_text


def get_llm():
    """Retourne le modèle LLM Groq (gratuit)."""
    return ChatGroq(
        model=settings.GROQ_MODEL,
        groq_api_key=settings.GROQ_API_KEY,
        max_tokens=settings.MAX_TOKENS,
        temperature=0.3,
    )


def ask_question(question: str, language: Optional[str] = None) -> dict:
    """
    Pipeline RAG complet :
    1. Détecte la langue de la question
    2. Recherche les chunks pertinents dans le vector store
    3. Construit le prompt avec le contexte
    4. Génère la réponse via le LLM
    
    Args:
        question: La question de l'utilisateur
        language: Forcer la langue ('fr' ou 'ar'), auto-détection si None
        
    Returns:
        dict avec la réponse, la langue détectée et les sources
    """
    # 1. Détection de la langue
    detected_lang = language or detect_language(question)
    print(f"🌍 Langue détectée : {detected_lang}")

    # 2. Recherche des documents pertinents
    relevant_docs = search_similar(
        query=question,
        k=settings.TOP_K_RESULTS,
        language=None,  # Chercher dans les deux langues pour plus de contexte
    )

    if not relevant_docs:
        no_data_msg = {
            "fr": "Désolé, je n'ai pas trouvé d'informations pertinentes dans ma base de données. Veuillez reformuler votre question.",
            "ar": "عذراً، لم أجد معلومات ذات صلة في قاعدة البيانات. يرجى إعادة صياغة سؤالك."
        }
        return {
            "answer": no_data_msg.get(detected_lang, no_data_msg["fr"]),
            "language": detected_lang,
            "sources": [],
            "context_found": False,
        }

    # 3. Construire le contexte à partir des documents trouvés
    context_parts = []
    sources = []
    for doc in relevant_docs:
        context_parts.append(doc.page_content)
        source_info = {
            "content_preview": doc.page_content[:150] + "...",
            "source": doc.metadata.get("source", "inconnu"),
            "language": doc.metadata.get("language", "inconnu"),
        }
        if source_info not in sources:
            sources.append(source_info)

    context = "\n\n---\n\n".join(context_parts)

    # 4. Construire le prompt
    prompt_template = get_system_prompt(detected_lang)
    full_prompt = prompt_template.format(context=context, question=question)

    # 5. Générer la réponse via le LLM
    try:
        llm = get_llm()
        response = llm.invoke(full_prompt)
        answer = response.content
    except Exception as e:
        error_msg = {
            "fr": f"Erreur lors de la génération de la réponse : {str(e)}",
            "ar": f"خطأ أثناء إنشاء الإجابة: {str(e)}"
        }
        return {
            "answer": error_msg.get(detected_lang, error_msg["fr"]),
            "language": detected_lang,
            "sources": sources,
            "context_found": True,
            "error": str(e),
        }

    # Détecter les panneaux mentionnés dans la réponse + la question
    combined_text = question + " " + answer
    detected_signs = detect_signs_in_text(combined_text, detected_lang)

    return {
        "answer": answer,
        "language": detected_lang,
        "sources": sources,
        "signs": detected_signs,
        "context_found": True,
    }
