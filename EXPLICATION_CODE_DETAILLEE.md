# 🔬 EXPLICATION DÉTAILLÉE: De Chargement Doc à Réponse Final

## Table des Matières
1. [Chargement de Documents](#1-chargement-de-documents)
2. [Découpage de Documents](#2-découpage-intelligent-de-documents)
3. [Flux Question → Réponse](#3-flux-question--réponse)
4. [Exemples Concrets](#4-exemples-concrets)

---

## 1. Chargement de Documents

### Vue Générale

```
backend/data/documents/
├── fr/                      ← Documents français
│   ├── code_route_tunisie.txt     (5000+ lignes)
│   ├── cours_francais.txt         (2000+ lignes)
│   └── instructions.pdf           (convertir en txt)
│
└── ar/                      ← Documents arabes
    ├── code_route_arabe.txt       (5000+ lignes)
    ├── cours_arabe.txt            (2000+ lignes)
    └── ...
```

### Code source: `document_loader.py`

#### Étape 1.1: Définir les Loaders

```python
# FILE LOADERS - Choisir le bon loader selon extension

FILE_LOADERS = {
    ".txt": _load_txt,      # Fonction pour fichiers texte
    ".pdf": _load_pdf,      # Fonction pour PDF
    ".docx": _load_docx,    # Fonction pour Word
}

def _load_txt(file_path: Path) -> str:
    """
    Charge un fichier TXT simple
    
    Args:
        file_path: Chemin du fichier .txt
    
    Returns:
        Contenu du fichier en string
    """
    # Lire le fichier avec encodage UTF-8 (supporte FR et AR)
    return file_path.read_text(encoding="utf-8")
    
    # Exemple:
    # file_path = Path("backend/data/documents/fr/code_route_tunisie.txt")
    # Retourne: "Article 1:\nTous les conducteurs doivent respecter..."
```

#### Étape 1.2: Charger Tous les Documents

```python
def load_documents() -> List[Document]:
    """
    Charge TOUS les documents du dossier data/documents/
    Retourne une liste de Document avec métadonnées
    
    Process:
    1. Chercher le dossier data/documents/
    2. Pour chaque sous-dossier (fr, ar):
        3. Pour chaque fichier supporté (.txt, .pdf, .docx):
            4. Charger le contenu
            5. Créer objet Document avec métadonnées
    6. Retourner liste de tous les Documents
    """
    
    documents = []
    docs_dir = Path(settings.DOCUMENTS_DIR)
    # settings.DOCUMENTS_DIR = "backend/data/documents"
    
    # ✅ Vérifier que le dossier existe
    if not docs_dir.exists():
        print(f"⚠️ Dossier {docs_dir} introuvable. Création...")
        docs_dir.mkdir(parents=True, exist_ok=True)
        # Crée: backend/data/documents/
        return documents  # Retourne liste vide
    
    # 🔄 Parcourir les sous-dossiers (fr, ar)
    for lang_dir in docs_dir.iterdir():  # iterdir() = enumerate folders/files
        # Vérifier que c'est un dossier ET que c'est "fr" ou "ar"
        if lang_dir.is_dir() and lang_dir.name in ("fr", "ar"):
            language = lang_dir.name  # "fr" ou "ar"
            
            # 🔄 Parcourir tous les fichiers du dossier
            for file_path in lang_dir.iterdir():
                # Vérifier l'extension du fichier
                if file_path.suffix.lower() in FILE_LOADERS:
                    # suffix = ".txt", ".pdf", ".docx"
                    
                    # Récupérer la fonction de chargement appropriée
                    loader = FILE_LOADERS[file_path.suffix.lower()]
                    
                    try:
                        print(f"📄 Chargement : {file_path.name} ({language})")
                        # Exemple: "Chargement : code_route_tunisie.txt (fr)"
                        
                        # Exécuter la fonction de chargement
                        content = loader(file_path)
                        # content = "Article 1:\n..."
                        
                        # Vérifier que le fichier n'est pas vide
                        if content.strip():
                            # ✅ Créer objet Document avec métadonnées
                            documents.append(Document(
                                page_content=content,  # Le texte du document
                                metadata={
                                    "source": file_path.name,    # "code_route_tunisie.txt"
                                    "language": language,        # "fr" ou "ar"
                                    "file_type": file_path.suffix.lower(),  # ".txt"
                                }
                            ))
                        else:
                            print(f"   ⚠️ Fichier vide, ignoré")
                    
                    except Exception as e:
                        print(f"   ❌ Erreur: {e}")
    
    print(f"✅ {len(documents)} document(s) chargé(s)")
    # Exemple: "✅ 4 document(s) chargé(s)"
    return documents

# EXEMPLE D'EXÉCUTION:
# ═════════════════════

# 📂 Fichiers sur disque:
# backend/data/documents/
# ├── fr/
# │   ├── code_route_tunisie.txt      (5000 lignes)
# │   └── cours_francais.txt          (2000 lignes)
# └── ar/
#     ├── code_route_arabe.txt        (5000 lignes)
#     └── cours_arabe.txt             (2000 lignes)

# 🔴 Exécution: documents = load_documents()

# 📤 Retourne:
# [
#   Document(
#       page_content="Article 1:\nTous les conducteurs..."  (5000 chars)
#       metadata={"source": "code_route_tunisie.txt", "language": "fr"}
#   ),
#   Document(
#       page_content="الفصل 1:\nعلى جميع السائقين..."  (5000 chars)
#       metadata={"source": "cours_francais.txt", "language": "fr"}
#   ),
#   Document(
#       page_content="المادة 1:\nیجب على جميع السائقین..."  (5000 chars)
#       metadata={"source": "code_route_arabe.txt", "language": "ar"}
#   ),
#   Document(
#       page_content="فصل 1:\nجميع السائقين..."  (2000 chars)
#       metadata={"source": "cours_arabe.txt", "language": "ar"}
#   )
# ]
# Total: 4 documents, ~14,000 caractères
```

---

## 2. Découpage Intelligent de Documents

### Pourquoi Découper?

```
AVANT (Fichier entier):
Document(5000 caractères) 
→ L'embedding vectoriel perd le contexte général
→ Recherche inexacte pour question spécifique

APRÈS (Découpage en chunks):
[
  Chunk 1: "Article 1: Priorités..." (800 chars)  ← Dans Pinecone
  Chunk 2: "Règles de dépassement..." (800 chars) ← Dans Pinecone
  Chunk 3: "Vitesses limites..." (800 chars)      ← Dans Pinecone
  Chunk 4: "Sanctions..." (800 chars)             ← Dans Pinecone
  ...
]
→ Chaque chunk a un contexte clair
→ Recherche précise pour "Quelle limite vitesse agglomération?"
→ Retourne Chunk 3 avec score 0.92
```

### Code Source: Découpage Récursif

```python
def split_documents(documents: List[Document]) -> List[Document]:
    """
    Découper tous les documents en chunks de taille optimale
    
    Input: Liste de 4 documents (14,000 chars total)
    Output: Liste de ~35 chunks (800 chars chacun)
    
    Process:
    1. Pour chaque document:
        2. Appeler _smart_split() - détecte type de document
        3. Découper selon stratégie appropriée
        4. Ajouter tous les chunks à la liste
    5. Retourner tous les chunks
    """
    
    all_chunks = []

    for doc in documents:
        # Appeler la fonction de découpage intelligent
        chunks = _smart_split(doc)
        # chunks = [Chunk1, Chunk2, Chunk3, ...]
        
        all_chunks.extend(chunks)
        # Ajouter tous les chunks à la liste finale
        
        print(f"   → {doc.metadata['source']} : {len(chunks)} chunks")
        # Exemple: "   → code_route_tunisie.txt : 8 chunks"

    print(f"✅ {len(all_chunks)} chunk(s) total créés")
    # Exemple: "✅ 35 chunk(s) total créés"
    
    return all_chunks


from langchain_text_splitters import RecursiveCharacterTextSplitter

def _fallback_split(doc: Document) -> List[Document]:
    """
    Découpage récursif par taille fixe (algo par défaut)
    
    Stratégie:
    1. Diviser par phrases (séparateur: ". " ou "? ")
    2. Si phrases trop longues, diviser par paragraphes ("\n\n")
    3. Si toujours trop long, diviser par caractères
    
    Paramètres:
    - chunk_size=800: Taille maximum de chaque chunk (en caractères)
    - chunk_overlap=150: Chevaucher 150 chars entre chunks
                         (pour garder le contexte)
    """
    
    separators = [
        "\n\n",         # Priorité 1: Paragraphes (saut double)
        "\n",           # Priorité 2: Lignes (saut simple)
        ". ",           # Priorité 3: Phrases en français
        ".\n",          # Priorité 4: Phrases avec saut
        " ",            # Priorité 5: Mots
        "",             # Priorité 6: Caractères (dernier recours)
    ]
    
    splitter = RecursiveCharacterTextSplitter(
        separators=separators,
        chunk_size=settings.CHUNK_SIZE,        # 800 chars
        chunk_overlap=settings.CHUNK_OVERLAP,  # 150 chars
        length_function=len,                   # Mesurer par nombre de caractères
    )
    
    # Découper le document
    chunks_content = splitter.split_text(doc.page_content)
    # chunks_content = ["Article 1: Prio...", "Règles de dép...", ...]
    
    # Créer des Document objects avec les métadonnées originales
    chunks = [
        Document(
            page_content=chunk,
            metadata={
                **doc.metadata,  # Garder métadonnées origines
                "chunk_index": i  # Ajouter index du chunk
            }
        )
        for i, chunk in enumerate(chunks_content)
    ]
    
    return chunks


# EXEMPLE CONCRET DE DÉCOUPAGE:
# ══════════════════════════════

# 📝 Document original: code_route_tunisie.txt (800 chars)
content = """
Article 1 - Des Principaux Générales
Tous les conducteurs doivent respecter le code...

Article 2 - Des Priorités
À un carrefour non-signalisé, le conducteur venant de droite...

Article 3 - Des Vitesses Limites
La vitesse maximale en agglomération est de 50 km/h.
Hors agglomération: 90 km/h.
Sur autoroute: 110 km/h.
"""

# 🔄 Exécution: chunks = _fallback_split(doc)

# 📤 Résultat:
chunks = [
    Document(
        page_content="""
Article 1 - Des Principaux Générales
Tous les conducteurs doivent respecter le code...

Article 2 - Des Priorités
À un carrefour non-signalisé, le conducteur venant de droite...
""",  # 400 chars
        metadata={
            "source": "code_route_tunisie.txt",
            "language": "fr",
            "chunk_index": 0
        }
    ),
    Document(
        page_content="""À un carrefour non-signalisé, le conducteur venant de droite...

Article 3 - Des Vitesses Limites
La vitesse maximale en agglomération est de 50 km/h.
Hors agglomération: 90 km/h.
""",  # 400 chars (overlap de 150 chars avec chunk 0)
        metadata={
            "source": "code_route_tunisie.txt",
            "language": "fr",
            "chunk_index": 1
        }
    ),
    Document(
        page_content="""
La vitesse maximale en agglomération est de 50 km/h.
Hors agglomération: 90 km/h.
Sur autoroute: 110 km/h.
""",  # 200 chars (overlap avec chunk 1)
        metadata={
            "source": "code_route_tunisie.txt",
            "language": "fr",
            "chunk_index": 2
        }
    )
]
```

---

## 3. Flux Question → Réponse

### Pipeline Complet (7 Étapes)

```
📝 USER: "Quelle est la limite de vitesse en agglomération ?"
    ↓
1️⃣ DETECT LANGUAGE (language_detector.py)
    Compte chars arabes
    → "fr"
    ↓
2️⃣ SEARCH SIMILAR (vector_store.py → Pinecone)
    Embedding: convertir question en vecteur 384-dim
    Recherche KNN dans Pinecone
    Filtre: score >= 0.35
    → [Doc S1(score:0.92), Doc S2(score:0.81)]
    ↓
3️⃣ VERIFY GROUNDING (rag_service.py)
    Extraire valeurs numériques (50 km/h)
    Vérifier présence dans doc
    → Valid ✓
    ↓
4️⃣ BUILD PROMPT (rag_service.py)
    System: "Tu es expert code route tunisien..."
    Context: "La vitesse est de 50 km/h [S1]..."
    Question: "Quelle limite ?"
    ↓
5️⃣ LLM CALL (Groq API)
    ChatGroq.invoke(prompt)
    → "La limite en agglomération est 50 km/h [S1]..."
    ↓
6️⃣ VERIFY CITATIONS (rag_service.py)
    For each phrase factuelle: has citation?
    → Valid ✓
    ↓
7️⃣ FORMAT RESPONSE (rag_service.py)
    Extract citations: S1 → {score, source, preview}
    Detect signs: "limites" → pas dans BD
    → ChatResponse JSON
    ↓
💬 RESPONSE: "La limite est 50 km/h [S1]..."
```

### Code Détaillé (rag_service.py)

#### Étape 3 & 4: Fonction Principale `ask_question()`

```python
def ask_question(
    question: str,
    language: Optional[str] = None,
) -> dict:
    """
    Fonction principale du RAG pipeline
    
    Args:
        question: Question posée par l'utilisateur
                 Ex: "Quelle est la limite de vitesse en agglomération ?"
        language: Langue forcée ('fr'/'ar'), None = détection auto
    
    Returns:
        dict = {
            "answer": str,         # Réponse générée
            "language": str,       # Langue détectée
            "sources": list,       # Citations avec scores
            "signs": list,         # Panneaux détectés
            "context_found": bool  # Contexte trouvé?
        }
    """
    
    # ═══════════════════════════════════════════════════════════════
    # ÉTAPE 1: Détection de la langue
    # ═══════════════════════════════════════════════════════════════
    
    # Si langue pas fournie, détecter automatiquement
    if not language:
        language = detect_language(question)
        # detect_language("Quelle limite ?") → "fr"
    
    # ═══════════════════════════════════════════════════════════════
    # ÉTAPE 2: Recherche vectorielle
    # ═══════════════════════════════════════════════════════════════
    
    # Rechercher les documents similaires dans Pinecone
    docs = search_similar(
        query=question,
        k=4,              # Récupérer top-4 documents
        language=language # Filtrer par langue
    )
    # docs = [
    #   Document(..., score=0.92),  # Chunk 1: "Vitesse en agglomération: 50 km/h"
    #   Document(..., score=0.81),  # Chunk 2: "Priorités à carrefour"
    # ]
    
    # ═══════════════════════════════════════════════════════════════
    # ÉTAPE 3: Vérifier qu'il y a des résultats pertinents
    # ═══════════════════════════════════════════════════════════════
    
    if _looks_like_no_data(question, language):
        # Vérifier si question hors sujet (ex: "Bonjour")
        return {
            "answer": SMALL_TALK_MSG[language],
            "language": language,
            "sources": [],
            "signs": [],
            "context_found": False,
        }
    
    if not docs:
        # Aucun document trouvé dans vector store
        return {
            "answer": NO_DATA_MSG[language],
            # NO_DATA_MSG["fr"] = "Aucune information pertinente n'est disponible..."
            "language": language,
            "sources": [],
            "signs": [],
            "context_found": False,
        }
    
    # ═══════════════════════════════════════════════════════════════
    # ÉTAPE 4: Construire le prompt pour le LLM
    # ═══════════════════════════════════════════════════════════════
    
    # Créer string de contexte avec tous les docs trouvés
    context = "\n\n".join([
        f"[S{i+1}] {doc.page_content}"
        for i, doc in enumerate(docs)
    ])
    # context = """[S1] La vitesse maximale en agglomération est de 50 km/h...
    #             [S2] À un carrefour, le droit de priorité..."""
    
    # Créer le prompt complèt
    prompt = f"""Tu es un expert en sécurité routière en Tunisie.
Réponds à la question basée UNIQUEMENT sur le contexte fourni ci-dessous.
Si l'information n'est pas dans le contexte, dis-le clairement.
Cite TOUJOURS ta source avec [S1], [S2], etc.

Contexte:
{context}

Question: {question}

Réponse:"""
    
    # ═══════════════════════════════════════════════════════════════
    # ÉTAPE 5: Appeler le LLM (Groq)
    # ═══════════════════════════════════════════════════════════════
    
    # Obtenir l'instance LLM (singleton)
    llm = _get_groq_llm()
    
    try:
        # Appeler le LLM
        result = llm.invoke(prompt)
        # result.content = "La vitesse maximale en agglomération est 50 km/h [S1]..."
        
        answer_raw = result.content
    except Exception as e:
        print(f"❌ Erreur LLM: {e}")
        answer_raw = "Désolé, erreur de génération."
    
    # ═══════════════════════════════════════════════════════════════
    # ÉTAPE 6: Vérifier les citations
    # ═══════════════════════════════════════════════════════════════
    
    # Extraire les IDs de citation trouvés dans réponse
    citation_ids = _extract_citation_ids(answer_raw)
    # citation_ids = ["S1"] (trouvé dans la réponse)
    
    # Créer set des IDs valides (S1, S2, S3, S4)
    valid_ids = set(f"S{i+1}" for i in range(len(docs)))
    # valid_ids = {"S1", "S2", "S3", "S4"}
    
    # Vérifier que chaque phrase factuelle a une citation
    if not _is_answer_fully_cited(answer_raw, valid_ids):
        # Si une phrase factuelle n'a pas de citation, LOG avertissement
        print("⚠️  Réponse partiellement citée, elle peut contenir hallucinations")
    
    answer = answer_raw
    
    # ═══════════════════════════════════════════════════════════════
    # ÉTAPE 7: Formater la réponse avec sources
    # ═══════════════════════════════════════════════════════════════
    
    # Extraire les sources utilisées (seulement les citations présentes)
    sources = []
    for cid in citation_ids:
        cite_idx = int(cid[1:]) - 1  # Convertir S1 → 0, S2 → 1
        if 0 <= cite_idx < len(docs):
            doc = docs[cite_idx]
            sources.append({
                "citation_id": cid,
                "content_preview": doc.page_content[:500],  # 500 premiers chars
                "source": doc.metadata.get("source"),       # code_route_tunisie.txt
                "language": doc.metadata.get("language"),   # "fr"
                "score": doc.metadata.get("score", 0.0),   # 0.92
            })
    
    # Détecter les panneaux mentionnés dans la réponse
    signs = detect_signs_in_text(answer, language)
    # signs = [] (pas de panneau dans cette réponse)
    
    # Retourner réponse complète
    return {
        "answer": answer,
        "language": language,
        "sources": sources,
        "signs": signs,
        "context_found": len(docs) > 0,
    }
```

#### Fonction `_get_groq_llm()` - Initialisation LLM

```python
def _get_groq_llm() -> ChatGroq:
    """
    Obtenir instance LLM (initialiser une seule fois)
    Pattern: Singleton thread-safe
    
    Avantage: Réutiliser la même instance au lieu d'initialiser à chaque appel
    """
    
    global _llm_instance, _llm_lock
    
    # Si instance déjà créée, la retourner
    if _llm_instance is not None:
        return _llm_instance
    
    # Sinon, initialiser une seule fois (thread-safe)
    with _llm_lock:  # Lock pour éviter race condition
        if _llm_instance is None:
            print("🔄 Initialisation LLM Groq...")
            
            # Créer instance ChatGroq
            _llm_instance = ChatGroq(
                api_key=settings.GROQ_API_KEY,        # Clé API
                model_name=settings.GROQ_MODEL,       # "llama-3.1-8b-instant"
                temperature=0.2,                      # Réponses plus déterministes
                max_tokens=settings.MAX_TOKENS,       # 1024 chars max
            )
            
            print("✅ LLM Groq prêt")
    
    return _llm_instance
```

---

## 4. Exemples Concrets

### Exemple 1: Question Simple (Limite Vitesse)

```
═══════════════════════════════════════════════════════════════
USER INPUT:
═══════════════════════════════════════════════════════════════
"Quelle est la limite de vitesse en agglomération ?"

═══════════════════════════════════════════════════════════════
ÉTAPE 1: DETECT LANGUAGE
═══════════════════════════════════════════════════════════════
input: "Quelle est la limite de vitesse en agglomération ?"
arabic_chars: 0
french_chars: 47
ratio: 0/47 = 0%
→ language = "fr" ✓

═══════════════════════════════════════════════════════════════
ÉTAPE 2: SEARCH SIMILAR
═══════════════════════════════════════════════════════════════
query: "Quelle est la limite de vitesse en agglomération ?"

Embedding vector (384-dim): [-0.12, 0.45, 0.78, ..., 0.23]

Pinecone similarity_search_with_relevance_scores(k=4):
  ├─ Comparaison avec tous les chunks
  ├─ Score cosine pour chaque chunk
  └─ Retour top-4:

[1] Chunk from "code_route_tunisie.txt" [chunk_index=12]
    Content: "En agglomération, la vitesse maximale est fixée à 50 km/h."
    Score: 0.92 (98% pertinent ✅)
    
[2] Chunk from "cours_francais.txt" [chunk_index=5]
    Content: "Voici les priorités aux carrefours..."
    Score: 0.68 (68% pertinent, moins bon)
    
[3] Chunk from "code_route_tunisie.txt" [chunk_index=18]
    Content: "Hors agglomération, la limite est 90 km/h."
    Score: 0.65 (65% pertinent)
    
[4] Chunk from "cours_francais.txt" [chunk_index=7]
    Content: "Le permis de conduire exige l'apprentissage du code..."
    Score: 0.42 (42% pas très pertinent)

→ docs = [Chunk1(0.92), Chunk2(0.68), Chunk3(0.65), Chunk4(0.42)]

═══════════════════════════════════════════════════════════════
ÉTAPE 3: VERIFY GROUNDING
═══════════════════════════════════════════════════════════════
Chunk1 text: "En agglomération, la vitesse maximale est fixée à 50 km/h."
Extract numeric: 50 km/h ← Pattern \d+ (km/h|...)
Verify present: ✓ "50 km/h" trouvé dans chunk
→ Valid ✓

═══════════════════════════════════════════════════════════════
ÉTAPE 4: BUILD PROMPT
═══════════════════════════════════════════════════════════════
prompt = """Tu es un expert en sécurité routière en Tunisie.
Réponds à la question basée UNIQUEMENT sur le contexte fourni ci-dessous.
Si l'information n'est pas dans le contexte, dis-le clairement.
Cite TOUJOURS ta source avec [S1], [S2], etc.

Contexte:
[S1] En agglomération, la vitesse maximale est fixée à 50 km/h.
[S2] Voici les priorités aux carrefours...
[S3] Hors agglomération, la limite est 90 km/h.
[S4] Le permis de conduire exige l'apprentissage du code...

Question: Quelle est la limite de vitesse en agglomération ?

Réponse:"""

═══════════════════════════════════════════════════════════════
ÉTAPE 5: LLM CALL (Groq)
═══════════════════════════════════════════════════════════════
LLM: llama-3.1-8b-instant
Temperature: 0.2 (déterministe)
Max tokens: 1024

→ LLM génère: "En agglomération, la vitesse maximale est de 50 km/h [S1]. 
              Cette limite s'applique dans les zones urbaines pour assurer 
              la sécurité des piétons et des véhicules. Hors agglomération, 
              la limite augmente à 90 km/h [S3]."

═══════════════════════════════════════════════════════════════
ÉTAPE 6: VERIFY CITATIONS
═══════════════════════════════════════════════════════════════
answer_raw = "En agglomération, la vitesse maximale est de 50 km/h [S1]..."
Extract citations: [S1, S3]
Valid citations: {S1, S2, S3, S4}

Check factual sentences:
├─ "la vitesse maximale est de 50 km/h [S1]" 
│  ├─ Is factual? Match pattern \d+ (km/h) → YES
│  ├─ Has citation? Has [S1] → YES ✓
│  └─ Valid!
│
├─ "Cette limite s'applique dans les zones urbaines..."
│  ├─ Is factual? "zones urbaines" not in _FACTUAL_PATTERNS → NO
│  └─ Skip (no citation required)
│
└─ "Hors agglomération, la limite augmente à 90 km/h [S3]"
   ├─ Is factual? Match pattern \d+ (km/h) → YES
   ├─ Has citation? Has [S3] → YES ✓
   └─ Valid!

→ All factual sentences cited ✓

═══════════════════════════════════════════════════════════════
ÉTAPE 7: FORMAT RESPONSE
═══════════════════════════════════════════════════════════════
sources extracted from citations:
├─ [S1]: 
│  ├─ cite_idx = 1-1 = 0
│  ├─ doc = docs[0]
│  ├─ Preview: "En agglomération, la vitesse maximale est fixée à 50 km/h."
│  ├─ Source: "code_route_tunisie.txt"
│  ├─ Score: 0.92
│  └─ Language: "fr"
│
└─ [S3]:
   ├─ cite_idx = 3-1 = 2
   ├─ doc = docs[2]
   ├─ Preview: "Hors agglomération, la limite est 90 km/h."
   ├─ Source: "code_route_tunisie.txt"
   ├─ Score: 0.65
   └─ Language: "fr"

detect_signs_in_text(answer):
├─ Search keywords in answer
├─ Look in SIGNS_DATABASE (40+ panneaux)
└─ None found → signs = []

═══════════════════════════════════════════════════════════════
FINAL RESPONSE
═══════════════════════════════════════════════════════════════
{
  "answer": "En agglomération, la vitesse maximale est de 50 km/h [S1]. 
             Cette limite s'applique dans les zones urbaines pour assurer 
             la sécurité des piétons et des véhicules. Hors agglomération, 
             la limite augmente à 90 km/h [S3].",
  
  "language": "fr",
  
  "sources": [
    {
      "citation_id": "S1",
      "content_preview": "En agglomération, la vitesse maximale est fixée à 50 km/h.",
      "source": "code_route_tunisie.txt",
      "language": "fr",
      "score": 0.92
    },
    {
      "citation_id": "S3",
      "content_preview": "Hors agglomération, la limite est 90 km/h.",
      "source": "code_route_tunisie.txt",
      "language": "fr",
      "score": 0.65
    }
  ],
  
  "signs": [],
  
  "context_found": true
}

═══════════════════════════════════════════════════════════════
FRONTEND DISPLAY
═══════════════════════════════════════════════════════════════
🤖 Assistant:
En agglomération, la vitesse maximale est de 50 km/h [S1]. 
Cette limite s'applique dans les zones urbaines pour assurer 
la sécurité des piétons et des véhicules. Hors agglomération, 
la limite augmente à 90 km/h [S3].

📄 Sources:
[S1] code_route_tunisie.txt (Score: 92%)
     "En agglomération, la vitesse maximale est fixée à 50 km/h."

[S3] code_route_tunisie.txt (Score: 65%)
     "Hors agglomération, la limite est 90 km/h."
```

### Exemple 2: Question sur Panneau

```
═══════════════════════════════════════════════════════════════
USER INPUT:
═══════════════════════════════════════════════════════════════
"Que signifie le panneau STOP ?"

═══════════════════════════════════════════════════════════════
ÉTAPE 1-2: DETECT + SEARCH (même processus)
═══════════════════════════════════════════════════════════════
language = "fr"
docs = [
  Chunk: "Le panneau STOP est un panneau d'interdiction...",
  Chunk: "Arrêt obligatoire à la ligne blanche...",
  ...
]

═══════════════════════════════════════════════════════════════
ÉTAPE 5: LLM RESPONSE
═══════════════════════════════════════════════════════════════
answer_raw = """
Le panneau STOP [S1] est un panneau d'interdiction circulaire blanc 
et rouge signifiant arrêt obligatoire [S2]. À l'approche d'un panneau 
STOP, le conducteur doit marquer un arrêt complet à la ligne blanche 
avant de procéder [S2].
"""

═══════════════════════════════════════════════════════════════
ÉTAPE 7: DETECT SIGNS
═══════════════════════════════════════════════════════════════
detect_signs_in_text(answer):
├─ Search text for keywords
├─ Find "panneau STOP" AND "STOP" in text → YES
├─ Look in SIGNS_DATABASE
│  └─ Entry: {id: "stop", name_fr: "Stop - Arrêt obligatoire", ...}
│
└─ Add to signs list:
   {
     "id": "stop",
     "name": "Stop",
     "name_fr": "Stop - Arrêt obligatoire",
     "name_ar": "قف - توقف إجباري",
     "category": "Interdiction",
     "image": "stop.svg",
     "category_label": "Panneaux d'Interdiction",
     "category_emoji": "🚫",
     "category_color": "#ff0000"  (rouge)
   }

═══════════════════════════════════════════════════════════════
FINAL RESPONSE
═══════════════════════════════════════════════════════════════
{
  "answer": "Le panneau STOP [S1] est un panneau...",
  "language": "fr",
  "sources": [...],
  "signs": [
    {
      "id": "stop",
      "name_fr": "Stop - Arrêt obligatoire",
      "category": "Interdiction",
      "image": "stop.svg"
    }
  ],
  "context_found": true
}

═══════════════════════════════════════════════════════════════
FRONTEND DISPLAY
═══════════════════════════════════════════════════════════════
🤖 Assistant: Le panneau STOP [S1] est un panneau d'interdiction...

🛑 Panneau Détecté:
  Nom: Stop - Arrêt obligatoire
  Catégorie: Interdiction 🚫
  [Image SVG du panneau stop]
```

### Exemple 3: Question en Arabe

```
═══════════════════════════════════════════════════════════════
USER INPUT:
═══════════════════════════════════════════════════════════════
"ما هي حدود السرعة في المناطق المعمورة ؟"
(What are the speed limits in populated areas?)

═══════════════════════════════════════════════════════════════
ÉTAPE 1: DETECT LANGUAGE
═══════════════════════════════════════════════════════════════
arabic_chars: 24 (ما، هي، حدود، السرعة، إلخ)
french_chars: 0
ratio: 24/24 = 100% > 30% → language = "ar" ✓

═══════════════════════════════════════════════════════════════
ÉTAPE 2: SEARCH (Filtrer par language="ar")
═══════════════════════════════════════════════════════════════
Pinecone filter: {language: "ar"}
← Chercher uniquement dans chunks arabes

docs = [
  Document (source: "code_route_arabe.txt", language: "ar", score: 0.94),
  Document (source: "cours_arabe.txt", language: "ar", score: 0.71),
  ...
]

═══════════════════════════════════════════════════════════════
ÉTAPE 4-5: BUILD PROMPT + LLM (en Arabe)
═══════════════════════════════════════════════════════════════
prompt (en arabe):
"أنت خبير في سلامة الطرق في تونس.
أجب على السؤال بناءً على السياق التالي فقط...

السياق:
[S1] في المناطق المعمورة، حد السرعة الأقصى هو 50 كم/س.
...

السؤال: ما هي حدول السرعة في المناطق المعمورة ؟

الإجابة:"

LLM generates:
answer_ar = "حد السرعة في المناطق المعمورة هو 50 كم/س [S1]. 
             يجب على السائقين احترام هذا الحد لضمان السلامة..."

═══════════════════════════════════════════════════════════════
ÉTAPE 6-7: VERIFY + FORMAT
═══════════════════════════════════════════════════════════════
✓ Citation présente: [S1]
✓ Phrase factuelle citée
✓ Pas de hallucination

signs = [] (pas de panneau mentionné)

═══════════════════════════════════════════════════════════════
FINAL RESPONSE
═══════════════════════════════════════════════════════════════
{
  "answer": "حد السرعة في المناطق المعمورة هو 50 كم/س [S1]...",
  "language": "ar",
  "sources": [
    {
      "citation_id": "S1",
      "content_preview": "في المناطق المعمورة، حد السرعة الأقصى هو 50 كم/س.",
      "source": "code_route_arabe.txt",
      "language": "ar",
      "score": 0.94
    }
  ],
  "signs": [],
  "context_found": true
}
```

---

## Résumé du Flux Complet

```
CHARGEMENT:
  backend/data/documents/
    ├── fr/*.txt  ─┐
    └── ar/*.txt  ─┼─→ load_documents()
                   └─→ List[Document] (4-8 docs)

DÉCOUPAGE:
  List[Document] ──→ split_documents() ──→ List[Chunk]
                                            (30-50 chunks)
  
  Pinecone Cloud
  └─ Upload chunks + embeddings
  
INDEXATION:
  Pinecone Index: "securite-routiere"
  ├─ Vector search (384-dim)
  ├─ Metadata filtering (language)
  └─ Similarity scoring (cosine)

QUESTION → RÉPONSE:
  1. detect_language() → "fr" / "ar"
  2. search_similar() → Top-4 chunks
  3. _verify_grounding() → Check hallucination
  4. Build prompt (system + context + question)
  5. ChatGroq.invoke() → LLM generation
  6. _verify_answer_fully_cited() → Check citations
  7. extract_sources() + detect_signs()
  
  ChatResponse JSON
  └─ Frontend Angular display

FRONTEND:
  Response + Sources + Signs rendering
  └─ User reads answer with [S1][S2] links
```

---

## Points Clés à Retenir

1. **Embedding Vector (384-dim)**: Représentation numérique de la question/chunk
2. **Cosine Similarity**: Mesurer proximité entre vecteurs (0 à 1)
3. **Citation [S1]**: Indexe vers le chunk #1 utilisé dans réponse
4. **Factual Verification**: Vérifier que réponse est citée dans docs
5. **Language Filtering**: Chercher dans la même langue que la question
6. **Hallucination Detection**: Bloquer si valeur numérique pas dans source

---

Maintenant, avez-vous des questions spécifiques sur une étape du processus ?
