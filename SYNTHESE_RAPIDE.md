# 📋 SYNTHÈSE RAPIDE - Architecture Chatbot

## 1. Vue Rapide des Fichiers Clés

### Backend (FastAPI/Python)

```
backend/
├── app/
│   ├── main.py ← Point d'entrée, config CORS
│   ├── database.py ← SQLAlchemy MySQL
│   │
│   ├── api/ ← Endpoints REST
│   │   ├── chat.py ← 🌟 Ask question, Image detection, Feedback
│   │   ├── auth.py ← Login/Register, Google OAuth
│   │   ├── conversations.py ← CRUD conversations
│   │   ├── users.py ← Profil utilisateur
│   │   └── (qcm, courses, documents, stats)
│   │
│   ├── services/ ← Logique métier
│   │   ├── rag_service.py ← 🌟 Pipeline RAG complet
│   │   ├── vector_store.py ← Pinecone + embeddings
│   │   ├── language_detector.py ← Détection FR/AR
│   │   ├── document_loader.py ← Chargement docs
│   │   ├── sign_detector.py ← 40+ panneaux détection
│   │   ├── auth_service.py ← JWT, bcrypt, OAuth2
│   │   ├── image_detector.py ← Groq Vision API
│   │   ├── audit_logger.py ← Logging actions
│   │   └── (email, vector_store helpers)
│   │
│   ├── models/ ← SQLAlchemy ORM
│   │   ├── user.py ← User, roles, auth
│   │   ├── conversation.py ← Conversation, Message
│   │   ├── feedback.py ← Évaluations 👍/👎
│   │   ├── qcm.py ← Tests QCM
│   │   └── course.py ← Modules cours
│   │
│   ├── schemas/ ← Pydantic Validation
│   │   ├── chat.py ← ChatRequest, ChatResponse
│   │   ├── auth.py ← Login, Register schemas
│   │   ├── conversation.py ← Conv schemas
│   │   └── (qcm, course schemas)
│   │
│   └── core/
│       ├── config.py ← Variables d'environnement (API keys, DB, RAG params)
│       └── security.py ← Headers HTTP, Rate limiting
│
├── data/
│   ├── documents/
│   │   ├── fr/ ← Documents français (TXT)
│   │   ├── ar/ ← Documents arabes (TXT)
│   │   └── pannaux/ ← Images panneaux
│   └── chroma_db/ ← Vector store (Pinecone cloud)
│
└── scripts/
    ├── ingest_documents.py ← Bulk ingestion
    ├── create_admin.py ← Admin initial
    └── (other admin scripts)
```

### Frontend (Angular)

```
frontend/
└── Plateforme-Securite-Routiere-master/
    └── src/app/
        ├── apprenant/chatbot/ ← 🌟 Main Chat UI
        │   ├── chatbot.ts ← Component logic
        │   ├── chatbot.html ← Template
        │   └── chatbot.css ← Styles
        │
        ├── admin/chatbot-training/ ← Admin: Ingest docs
        │
        ├── auth/
        │   ├── login/ ← Login page
        │   └── register/ ← Registration page
        │
        ├── core/services/
        │   ├── chatbot.service.ts ← 🌟 HTTP calls to /api/chat/*
        │   ├── auth.service.ts ← JWT, login/logout
        │   └── storage.service.ts ← LocalStorage helper
        │
        ├── pages/conversations/ ← Chat history sidebar
        │
        └── app.routes.ts ← Routing config
```

---

## 2. Pipeline RAG Détaillé (Étapes 1-7)

```
Question utilisateur
    ↓
1️⃣ DETECT LANGUAGE
   └─ detect_language() → "fr" or "ar"
    ↓
2️⃣ SEARCH VECTOR STORE
   └─ search_similar(query, lang="fr", k=4)
      └─ Pinecone similarity search
         └─ Return: [Doc1(score:0.92), Doc2(score:0.81)]
    ↓
3️⃣ VERIFY NO DATA
   └─ _looks_like_no_data(docs)
      └─ If true: Return NO_DATA_MSG
         If false: Continue
    ↓
4️⃣ BUILD PROMPT
   └─ Prepare system prompt + context + question
      └─ System: "Tu es expert sécurité routière..."
         Context: "Doc1 text [S1]..."
         Question: "Quelle est la limite..."
    ↓
5️⃣ GENERATE RESPONSE (Groq LLM)
   └─ ChatGroq.invoke(prompt)
      └─ "La limite est 50 km/h [S1]..."
    ↓
6️⃣ VERIFY ANSWER CITED
   └─ _verify_answer_fully_cited()
      └─ Check each factual sentence has [Sx] citation
         Return: Valid ✓ or Invalid ✗
    ↓
7️⃣ EXTRACT & DETECT
   └─ extract_citation_ids([S1]) → Map to docs
   └─ detect_signs_in_text(answer) → Find panneaux
    ↓
Return: ChatResponse {
  answer: "La limite est 50 km/h [S1]...",
  language: "fr",
  sources: [{S1: {score: 0.92, ...}}],
  signs: [],
  context_found: true
}
```

---

## 3. Authentification Flow

```
┌─ LOGIN ─────────────────┐
│ email + password        │
└────────┬────────────────┘
         ↓
   Verify password (bcrypt)
         ↓
   ✓ Valid? Generate tokens:
   │  ├─ access_token: JWT 15 min
   │  ├─ refresh_token: JWT 7 days
   │  └─ Store in localStorage
         ↓
   Use in API calls:
   │  Header: Authorization: Bearer {access_token}
         ↓
   Token expires after 15 min → 401
         ↓
   Call POST /api/auth/refresh
   │  Body: {refresh_token}
         ↓
   Get new access_token
         ↓
   Continue API calls
   
   ❌ PROBLEM: Frontend doesn't auto-call refresh!
      → Must manually relogin after 15 min
```

---

## 4. Tableau des 10 Problèmes

| # | Problème | Gravité | Fichier | Fix Rapide |
|---|----------|---------|---------|-----------|
| 1 | Email verification manquante | 🔴 GRAVE | `auth.py` | Ajouter workflow vérif |
| 2 | Refresh token ignoré | 🔴 GRAVE | `auth.service.ts` | Ajouter interceptor HTTP |
| 3 | No rate limit upload image | 🟡 MOYEN | `chatbot.ts` | Délai 2 sec min |
| 4 | Pas expiration conversations | 🟡 MOYEN | `conversation.py` | Soft delete + archive |
| 5 | Vision model invalide | 🔴 GRAVE | `config.py` | Changer: `mixtral-8x7b-32768` |
| 6 | Pas validation taille image | 🟡 MOYEN | `chat.py` | Vérifier size < 5MB |
| 7 | Vector store pas versionné | 🟡 MOYEN | `vector_store.py` | Ajouter metadata date |
| 8 | DB error handling faible | 🟡 MOYEN | `main.py` | Ajouter queue/retry |
| 9 | Audit trail incomplet | 🟡 MOYEN | `audit_logger.py` | Log toutes requêtes |
| 10 | Pas offline support | 🟢 FAIBLE | Frontend | Service Worker |

---

## 5. Points de Terminaison Clés (API Routes)

### Chat
```
POST /api/chat/ask
  Input: {question, language?}
  Output: {answer, sources, signs, context_found}

POST /api/chat/detect-sign (image upload)
  Input: {image: File}
  Output: {sign_name, description, category}

POST /api/chat/ingest
  Input: {clear_existing?}
  Output: {status, documents_loaded, chunks_created}

GET /api/chat/stats
  Output: {total_chunks, collection_name, embedding_model}

POST /api/chat/feedback
  Input: {session_id, question, answer, is_positive, comment?}
  Output: {status, feedback_id}
```

### Auth
```
POST /api/auth/register
  Input: {email, password, full_name}
  Output: {user_id, message}

POST /api/auth/login
  Input: {email, password}
  Output: {access_token, refresh_token, user}

POST /api/auth/refresh
  Input: {refresh_token}
  Output: {access_token}

POST /api/auth/google
  Input: {credential}
  Output: {access_token, user}
```

### Conversations
```
GET /api/conversations
  Output: [Conversation]

POST /api/conversations
  Input: {title?}
  Output: Conversation

GET /api/conversations/{id}
  Output: {id, title, messages[]}

PATCH /api/conversations/{id}
  Input: {title}
  Output: Conversation

DELETE /api/conversations/{id}
  Output: {status}
```

---

## 6. Configuration Importante (.env)

```bash
# DATABASE
DATABASE_URL=mysql+pymysql://root:@localhost:3306/securite_routiere_db

# API KEYS (gratuit/cloud)
GROQ_API_KEY=gsk_xxx...
HUGGINGFACE_API_KEY=hf_xxx...
PINECONE_API_KEY=xxx...

# MODELS
GROQ_MODEL=llama-3.1-8b-instant
GROQ_VISION_MODEL=mixtral-8x7b-32768  # ❌ FIX: était invalide!
HUGGINGFACE_EMBEDDING_MODEL=sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2

# SECURITY
JWT_SECRET_KEY=super-secret-key-CHANGE!
JWT_ACCESS_TOKEN_EXPIRE_MINUTES=15
JWT_REFRESH_TOKEN_EXPIRE_DAYS=7

# GMAIL SMTP
SMTP_EMAIL=your@gmail.com
SMTP_PASSWORD=app_password_here

# RAG PARAMS
CHUNK_SIZE=800
CHUNK_OVERLAP=150
TOP_K_RESULTS=4
MIN_SIMILARITY_SCORE=0.35
```

---

## 7. Commandes Utiles

### Démarrer Backend
```bash
cd backend
python -m venv venv
.\venv\Scripts\activate  # Windows
source venv/bin/activate  # Mac/Linux

pip install -r requirements.txt

# Run server
python -m uvicorn app.main:app --reload --port 8000
```

### Démarrer Frontend
```bash
cd frontend/Plateforme-Securite-Routiere-master
npm install
ng serve --open
# Ou: npm start
```

### Ingérer Documents
```bash
cd backend
python scripts/ingest_documents.py
```

### Tester API
```bash
# Ask question
curl -X POST http://localhost:8000/api/chat/ask \
  -H "Content-Type: application/json" \
  -d '{"question": "Limite vitesse ?", "language": "fr"}'

# Get stats
curl http://localhost:8000/api/chat/stats
```

---

## 8. Diagramme Données Principales

```
┌──────────────────────────────────────┐
│           MySQL Database             │
├──────────────────────────────────────┤
│                                      │
│  Users                               │
│  ├─ id (primary)                     │
│  ├─ email (unique)                   │
│  ├─ hashed_password                  │
│  ├─ is_verified ← 🔑 Pas utilisé!   │
│  ├─ is_active                        │
│  └─ created_at                       │
│                                      │
│  Conversations (1-to-many User)      │
│  ├─ id (primary)                     │
│  ├─ user_id (FK)                     │
│  ├─ title                            │
│  ├─ language ('fr' / 'ar')           │
│  ├─ created_at                       │
│  └─ updated_at                       │
│                                      │
│  Messages (1-to-many Conversation)   │
│  ├─ id (primary)                     │
│  ├─ conversation_id (FK)             │
│  ├─ role ('user' / 'assistant')      │
│  ├─ content (TEXT)                   │
│  ├─ language                         │
│  └─ created_at                       │
│                                      │
│  Feedback                            │
│  ├─ id (primary)                     │
│  ├─ session_id                       │
│  ├─ question                         │
│  ├─ answer                           │
│  ├─ is_positive (boolean)            │
│  ├─ comment (optional)               │
│  └─ created_at                       │
│                                      │
└──────────────────────────────────────┘

┌──────────────────────────────────────┐
│      Pinecone Vector Store           │
├──────────────────────────────────────┤
│                                      │
│  Vector Embeddings (Cloud)           │
│  ├─ Document chunks (800 chars)      │
│  ├─ embeddings (384-dim)             │
│  ├─ metadata: {language, source}     │
│  ├─ similarity score (cosine)        │
│  └─ Indexed for fast search          │
│                                      │
└──────────────────────────────────────┘
```

---

## 9. Résumé des Migrations Nécessaires

```python
# 0001_initial.py
# ✓ Tables créées: User, Conversation, Message, Feedback, QCM, Course

# MANQUANTE:
# [ ] Email verification columns: is_verified, email_verification_token, verification_token_expires_at
# [ ] Conversation archiving: deleted_at (soft delete)

# À Ajouter (si besoin):
# [ ] Audit logs table
# [ ] Session table
# [ ] Vector store version tracking
```

---

## 10. Checklist QA Avant Production

- [ ] Test login/logout cycle complet
- [ ] Test token refresh après 15 min
- [ ] Test email verification workflow
- [ ] Test image upload (< 5MB OK, > 5MB rejected)
- [ ] Test rate limiting (100 req/min)
- [ ] Test RAG avec documents FR et AR
- [ ] Test feedback submit/stats
- [ ] Test sign detection dans réponses
- [ ] Test conversation persistence (reload page)
- [ ] Test multi-language (switch FR/AR)
- [ ] Vérifier tous les .env secrets configurés
- [ ] Test Google OAuth (si utilisé)
- [ ] Vérifier CORS (frontend URL correct)
- [ ] Tester avec Postman tous endpoints
- [ ] Log review (no sensitive data exposed)

---

## 📞 Contact & Support

**Problèmes Login?**
- Check JWT_SECRET_KEY configuration
- Check user.is_verified (once fixed)
- Check rate limit not exceeded (429 error)

**Problèmes Chat?**
- Verify PINECONE_API_KEY set
- Check documents ingested (GET /api/chat/stats)
- Review RAG service logs
- Test with direct Groq API call

**Problèmes Images?**
- Fix GROQ_VISION_MODEL in config.py ← Urgent!
- Check file < 5MB
- Check file is image (jpg/png/webp)

---

## Documents Créés

1. **DOCUMENTATION_CHATBOT_COMPLET.md** ← Vue d'ensemble complète, détails de chaque fichier, flux détaillés
2. **CORRECTIONS_PRIORITAIRES.md** ← Code snippets pour 5 corrections principales avec exemples
3. **Cette SYNTHESE_RAPIDE.md** ← Quick reference tableur

👉 **Commencez par lire DOCUMENTATION_CHATBOT_COMPLET.md pour comprendre l'architecture**

👉 **Puis consultez CORRECTIONS_PRIORITAIRES.md pour implémenter les fixes**
