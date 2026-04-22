# 📚 Documentation Complete du Système de Chatbot

## Table des Matières
1. [Vue d'ensemble](#vue-densemble)
2. [Architecture du Système](#architecture-du-système)
3. [Tous les Fichiers Impliqués](#tous-les-fichiers-impliqués)
4. [Flux de Communication Détaillé](#flux-de-communication-détaillé)
5. [Problèmes Identifiés & Analyse](#problèmes-identifiés--analyse)
6. [Schémas Visuels](#schémas-visuels)

---

## Vue d'Ensemble

Votre système de chatbot est une **application web bilingue (Français/Arabe)** spécialisée en **sécurité routière en Tunisie**. Elle combine :

- **Backend FastAPI** (Python) : serveur API RESTful avec logique RAG
- **Frontend Angular** : interface utilisateur moderne et interactive
- **Vector Store Pinecone** : stockage des embeddings pour recherche sémantique
- **Base de données MySQL** : persistance des conversations et utilisateurs
- **LLM Groq** : génération de réponses intelligentes
- **Authentification JWT** : sécurisation des utilisateurs

### Fonctionnalités Principales

| Fonctionnalité | Description |
|---|---|
| **Chat Intelligent** | Poser des questions sur le code de la route (FR/AR) |
| **Authentification** | Connexion JWT + Google OAuth2 |
| **Historique Conversations** | Sauvegarde des dialogues par utilisateur |
| **Détection de Panneaux** | Reconnaissance d'images de signalisation |
| **Détection de Langue** | Détection automatique FR/AR |
| **Feedback** | Évaluation des réponses (👍/👎) |
| **Sources Citées** | Affichage des documents source avec références [S1], [S2], etc. |

---

## Architecture du Système

### Diagramme Global

```
┌─────────────────────────────────────────────────────────────────┐
│                      CLIENT (Navigateur Web)                     │
│  ┌──────────────────────────────────────────────────────────┐  │
│  │           Angular Frontend (Plateforme)                  │  │
│  │  ├─ Page Login/Register                                  │  │
│  │  ├─ Chatbot (Interface Chat)                             │  │
│  │  ├─ Admin Dashboard (Gestion Documents)                  │  │
│  │  └─ Conversations Sidebar (Historique)                   │  │
│  └──────────────────────────────────────────────────────────┘  │
└─────────────────────┬──────────────────────────────────────────┘
                      │ HTTP/HTTPS
                      │ REST API
┌─────────────────────▼──────────────────────────────────────────┐
│                   FastAPI Backend (Port 8000)                   │
│  ┌──────────────────────────────────────────────────────────┐  │
│  │              API Routers (Endpoints)                      │  │
│  │  ├─ /api/auth/*      (Login, Register, OAuth2)          │  │
│  │  ├─ /api/chat/*      (Ask, Ingest, Feedback)            │  │
│  │  ├─ /api/conversations/*  (CRUD conversations)           │  │
│  │  ├─ /api/users/*     (Profil utilisateur)                │  │
│  │  ├─ /api/qcm/*       (Modules QCM)                       │  │
│  │  ├─ /api/courses/*   (Gestion des cours)                 │  │
│  │  ├─ /api/documents/* (Upload/Gestion docs)               │  │
│  │  └─ /api/statistics/ (Statistiques)                      │  │
│  └──────────────────────────────────────────────────────────┘  │
│                          │                                      │
│             ┌────────────┼────────────┐                        │
│             │            │            │                        │
│  ┌──────────▼─┐  ┌──────▼──────┐  ┌─▼────────────┐            │
│  │    RAG      │  │  Services   │  │ Models &     │            │
│  │  Pipeline   │  │ (Auth, Doc, │  │ Database     │            │
│  │             │  │  Logging)   │  │ (SQLAlchemy) │            │
│  │ ├─ Search   │  │             │  │              │            │
│  │ ├─ Verify   │  │ ├─ Language │  │ ├─ User      │            │
│  │ ├─ LLM Call │  │ │   Detect  │  │ ├─ Conversat.│            │
│  │ ├─ Ground   │  │ ├─ Sign     │  │ ├─ Message   │            │
│  │ │   Check   │  │ │   Detect  │  │ ├─ Feedback  │            │
│  │ └─ Citation │  │ └─ Auth     │  │ └─ QCM       │            │
│  │   Verify    │  │             │  │              │            │
│  └────┬────────┘  └──────┬──────┘  └─┬────────────┘            │
│       │                  │           │                         │
└───────┼──────────────────┼───────────┼─────────────────────────┘
        │                  │           │
   ┌────┴────┐    ┌────────┴────┐  ┌──┴──────────┐
   │ Pinecone│    │   MySQL     │  │ Groq LLM    │
   │ Vector  │    │ Database    │  │ (API Cloud) │
   │ Store   │    │             │  │             │
   │ (Cloud) │    │ localhost   │  │ API Key     │
   └─────────┘    └─────────────┘  └─────────────┘
      Cloud          3306              Cloud
```

---

## Tous les Fichiers Impliqués

### 🔙 BACKEND (Python/FastAPI)

#### **1. Configuration & Initialisation**

| Fichier | Rôle |
|---------|------|
| `backend/app/__init__.py` | Package Python |
| `backend/app/main.py` | 🔑 **Application FastAPI principale** - Initialisation, CORS, middlewares, montage des routers |
| `backend/app/database.py` | Configuration SQLAlchemy, connexion MySQL |
| `backend/app/core/config.py` | 🔑 **Variables d'environnement** - Clés API, chemins documents, paramètres RAG |
| `backend/app/core/security.py` | Middlewares de sécurité (Headers HTTP, Rate Limiting) |

#### **2. API Endpoints (Routers)**

| Fichier | Points de Terminaison |
|---------|----------------------|
| `backend/app/api/chat.py` | 🔑 **POST /api/chat/ask** - Poser question<br>**POST /api/chat/ingest** - Ingérer docs<br>**GET /api/chat/stats** - Stats vector store<br>**POST /api/chat/feedback** - Soumetre feedback |
| `backend/app/api/conversations.py` | **GET /api/conversations** - Lister conversations<br>**POST** - Créer<br>**GET /{id}** - Récupérer avec messages<br>**PATCH /{id}** - Renommer |
| `backend/app/api/auth.py` | **POST /api/auth/register** - Inscription<br>**POST /api/auth/login** - Connexion<br>**POST /api/auth/refresh** - Refresh token<br>**POST /api/auth/google** - OAuth2 Google |
| `backend/app/api/users.py` | **GET /api/users/me** - Profil utilisateur<br>**PUT /api/users/{id}** - Mise à jour profil |
| `backend/app/api/qcm.py` | **GET /api/qcm** - Lister QCM<br>**POST /api/qcm/{id}/submit** - Soumettre réponses |
| `backend/app/api/courses.py` | **GET /api/courses** - Lister cours<br>**GET /api/courses/{id}** - Détails cours |
| `backend/app/api/documents.py` | **POST /api/documents/upload** - Uploader doc<br>**GET /api/documents** - Lister docs |
| `backend/app/api/statistics.py` | **GET /api/statistics/user** - Stats utilisateur |

#### **3. Modèles de Données (SQLAlchemy/ORM)**

| Fichier | Modèles |
|---------|---------|
| `backend/app/models/user.py` | `User` - Accounts avec auth google, roles |
| `backend/app/models/conversation.py` | 🔑 `Conversation` - Une par utilisateur<br>`Message` - Questions/Réponses avec timestamps |
| `backend/app/models/feedback.py` | `Feedback` - Évaluations 👍/👎 |
| `backend/app/models/qcm.py` | `QCM`, `Question`, `Answer`, `UserQCMResult` - Tests QCM |
| `backend/app/models/course.py` | `Course` - Modules de formation |

#### **4. Schémas de Validation Pydantic**

| Fichier | Schémas |
|---------|---------|
| `backend/app/schemas/chat.py` | 🔑 `ChatRequest`, `ChatResponse`<br>`SourceInfo` (citations [S1], [S2])<br>`SignInfo` (panneaux détectés)<br>`FeedbackRequest`, `FeedbackResponse` |
| `backend/app/schemas/auth.py` | `UserRegister`, `UserLogin`, `TokenResponse` |
| `backend/app/schemas/conversation.py` | `ConversationCreate`, `ConversationDetail`, `ConversationSummary` |

#### **5. Services Métier (Logique Applicative)**

| Fichier | Fonctionnalité | Détail |
|---------|---|---|
| `backend/app/services/rag_service.py` | 🔑 **RAG Pipeline** | `ask_question()` - Orchestration complète du RAG<br>- Détecte langue<br>- Recherche similarité<br>- Vérifie grounding factuel<br>- Générate via LLM<br>- Cite sources |
| `backend/app/services/vector_store.py` | **Vector Store Pinecone** | `get_vector_store()` - Singleton<br>`search_similar()` - Recherche top-k<br>`add_documents_to_store()` - Ingestion<br>`get_store_stats()` - Statistiques |
| `backend/app/services/language_detector.py` | **Détection FR/AR** | `detect_language()` - Heuristique unicode |
| `backend/app/services/document_loader.py` | **Chargement Documents** | Support .txt, .pdf, .docx<br>Découpage intelligent par sections<br>Alerte PDF scanné |
| `backend/app/services/sign_detector.py` | **Détection Panneaux** | Base de 40+ panneaux<br>Mots-clés FR/AR<br>Détection dans réponses<br>Mapping images SVG |
| `backend/app/services/auth_service.py` | **Authentification** | `hash_password()` - Bcrypt<br>`create_access_token()` - JWT 15 min<br>`create_refresh_token()` - JWT 7j<br>Google OAuth2<br>Rate limiting auth |
| `backend/app/services/audit_logger.py` | **Audit Logs** | Logging actions utilisateurs |
| `backend/app/services/email_service.py` | **Emails** | Confirmation inscription SMTP |
| `backend/app/services/image_detector.py` | **Vision IA** | Détection panneaux par image<br>Groq Vision API |

#### **6. Données & Documents**

| Chemin | Contenu |
|--------|---------|
| `backend/data/documents/fr/` | 📄 Code route français (TXT) |
| `backend/data/documents/ar/` | 📄 Code route arabe (TXT) |
| `backend/data/documents/pannaux/` | 🖼️ Images panneaux (SVG/PNG) |
| `backend/data/chroma_db/` | 🗄️ Base Pinecone (Cloud) |

#### **7. Scripts d'Administration**

| Script | Rôle |
|--------|------|
| `backend/scripts/ingest_documents.py` | Ingestion bulk documents → Vector Store |
| `backend/scripts/create_admin.py` | Création compte admin initial |
| `backend/scripts/create_qcm_tables.py` | DDL tables QCM |
| `backend/scripts/generate_signs.py` | Génération base panneaux |
| `backend/scripts/debug_rag_ceinture.py` | Debug RAG ceinture sécurité |

---

### 🎨 FRONTEND (Angular)

#### **1. Configuration**

| Fichier | Rôle |
|---------|------|
| `frontend/Plateforme-*/src/main.ts` | 🔑 Point d'entrée Angular |
| `frontend/Plateforme-*/src/app/app.ts` | Composant racine |
| `frontend/Plateforme-*/src/app/app.routes.ts` | Routage (Navigation) |
| `frontend/Plateforme-*/src/environments/environment.ts` | Config dev (API URL) |
| `frontend/Plateforme-*/angular.json` | Config build |

#### **2. Services Globaux (Injection)**

| Fichier | Service | Méthodes |
|---------|---------|----------|
| `frontend/src/app/core/services/chatbot.service.ts` | 🔑 `ChatbotService` | `askQuestion()` - Appel API<br>`detectSign()` - Image upload<br>`getConversations()` - Liste<br>`getMessages()` - Détail<br>`submitFeedback()` |
| `frontend/src/app/core/services/auth.service.ts` | `AuthService` | `login()`, `register()`<br>`logout()`, `refresh()`<br>`isAuthenticated()` |
| `frontend/src/app/core/services/storage.service.ts` | `StorageService` | LocalStorage/SessionStorage |

#### **3. Pages & Composants**

| Chemin | Composant | Rôle |
|--------|-----------|------|
| `frontend/src/app/apprenant/chatbot/` | 🔑 **Chatbot** | Page chat principale<br>Envoi messages<br>Affichage conversation<br>Upload image<br>Speech recognition |
| `frontend/src/app/apprenant/chatbot/chatbot.html` | Template | Interface chat<br>Suggestions questions<br>Sources affichées<br>Boutons feedback |
| `frontend/src/app/apprenant/chatbot/chatbot.css` | Styles | Design responsive |
| `frontend/src/app/admin/chatbot-training/` | Admin Training | Ingestion documents<br>Stats vector store<br>Test RAG |
| `frontend/src/app/auth/login/` | Login | Formulaire connexion |
| `frontend/src/app/auth/register/` | Register | Inscription utilisateur |
| `frontend/src/app/pages/conversations/` | Conversations | Historique dialogues |

#### **4. Internationalization (i18n)**

| Fichier | Contenu |
|---------|---------|
| `frontend/public/i18n/fr.json` | Traductions français |
| `frontend/public/i18n/ar.json` | Traductions arabe |

---

## Flux de Communication Détaillé

### **1️⃣ Flux Chat Standard (Question → Réponse)**

```
┌─────────────────────────────────────────────────────────────┐
│ USER: "Quelle est la limite de vitesse en agglomération ?"  │
└────────────────────────┬────────────────────────────────────┘
                         │  this.userMessage = "Quelle..."
                         │  sendMessage()
                         ▼
         ┌───────────────────────────────────┐
         │  Angular Chatbot Component        │
         │  ├─ Affiche message user          │
         │  ├─ isLoading = true              │
         │  └─ Appelle chatbotService.ask()  │
         └────────────┬──────────────────────┘
                      │  HTTP POST /api/chat/ask
                      │  Body: { question: "Quelle...", language: "fr" }
                      ▼
         ┌───────────────────────────────────┐
         │  FastAPI: @router.post("/ask")    │
         │  Endpoint: chat.py                │
         │  ├─ Récupère conversation_id      │
         │  ├─ Appelle ask_question()        │
         │  └─ Sauvegarde messages          │
         └────────────┬──────────────────────┘
                      │
      ┌───────────────┴────────────────────┐
      │                                    │
      ▼                                    ▼
   RAG Service                        Database (MySQL)
   ─────────────                      ────────────────
   ask_question()                     Coversations.save()
   
   1. detect_language("Quelle...")
      → "fr"
      
   2. search_similar(query, lang="fr")
      ├─ Pinecone embedding vector
      ├─ Recherche top-4
      ├─ Filtre score ≥ 0.35
      └─ Retourne [Doc S1, Doc S2, Doc S3]
         [Contenu: "Agglomération: 50 km/h", score: 0.87]
         [Contenu: "Code route article 12", score: 0.72]
      
   3. _verify_factual_grounding(docs)
      ├─ Extraction numéros: "50 km/h"
      ├─ Vérif présence document: OK
      └─ Valide ✓
      
   4. ChatGroq.invoke(prompt)
      ├─ System: "Tu es expert sécurité routière..."
      ├─ Context: "Agglomération: 50 km/h [S1]..."
      ├─ Question: "Quelle est la limite..."
      └─ Génère: "La limite de vitesse en agglomération 
                   est 50 km/h [S1]. Vous devez..."
      
   5. _verify_answer_fully_cited()
      ├─ Phrase: "50 km/h [S1]" → Citation présente ✓
      ├─ Phrase: "Vous devez respecter..." → Intro, pas fact ✓
      └─ Valide ✓
      
   6. get_citations(answer)
      └─ Retourne: {
          "S1": {content_preview: "Agglomération...",
                 source: "code_route.txt",
                 score: 0.87,
                 language: "fr"}
        }
      
   7. detect_signs_in_text(answer)
      └─ Cherche mots-clés panneaux
          Aucun trouvé dans : "50 km/h"
          → signs = []

   ▼ (Retour)
   { 
     answer: "La limite de vitesse en agglomération 
              est 50 km/h [S1]. Vous devez respecter...",
     language: "fr",
     sources: [
       { citation_id: "S1",
         content_preview: "Agglomération: 50 km/h",
         source: "code_route.txt",
         score: 0.87,
         language: "fr" }
     ],
     signs: [],
     context_found: true,
     timestamp: "2024-..."
   }
   │
   │  Message user sauvegardé:
   │  INSERT Conversations.messages(
   │    conversation_id=123,
   │    role='user',
   │    content='Quelle...',
   │    language='fr'
   │  )
   │
   │  Message bot sauvegardé:
   │  INSERT Conversations.messages(
   │    conversation_id=123,
   │    role='assistant',
   │    content='La limite...',
   │    language='fr'
   │  )
   │
   ▼
   ┌──────────────────────────────────┐
   │ Angular: Chatbot Component       │
   │ ├─ Reçoit ChatResponse           │
   │ ├─ Affiche réponse en chat       │
   │ ├─ Affiche sources avec score    │
   │ ├─ isLoading = false             │
   │ └─ User peut voter 👍/👎         │
   └──────────────────────────────────┘
           │
           ▼
   ┌──────────────────────────────────┐
   │ BOT: "La limite de vitesse en    │
   │ agglomération est 50 km/h [S1]"  │
   │                                  │
   │ 📄 Source:                        │
   │    [S1] code_route.txt (score: 87%)│
   │         "Agglomération: 50 km/h" │
   │                                  │
   │ 👍  👎                            │
   └──────────────────────────────────┘
```

---

### **2️⃣ Flux Upload Image (Détection Panneau)**

```
┌────────────────────────────────────┐
│ USER: Sélectionne image panneau    │
└─────────────┬──────────────────────┘
              │  <input type="file">
              ▼
   ┌──────────────────────┐
   │ Angular Component    │
   │ triggerImageUpload() │
   │ onImageSelected()    │
   │ ├─ Lit fichier       │
   │ ├─ Affiche preview   │
   │ └─ Appelle detect()  │
   └──────────┬───────────┘
              │  HTTP POST /api/chat/detect-sign
              │  FormData: { image: File }
              ▼
   ┌──────────────────────────┐
   │ FastAPI detect-sign      │
   │ ├─ Sauvegarde image      │
   │ ├─ Appelle::             │
   │ │  image_detector .      │
   │ │  analyze_image()       │
   │ ├─ Groq Vision API call  │
   │ └─ Parsing output        │
   └──────────┬───────────────┘
              │
              ▼
   ┌──────────────────────────────┐
   │ Groq Vision (meta-llama/     │
   │ llama-4-scout)               │
   │ ├─ Image: [binary]           │
   │ ├─ Prompt: "Ceci est quel    │
   │ │           panneau ?"       │
   │ └─ Réponse: "Stop sign,      │
   │              must_stop: ..., │
   │              penalties: ..." │
   └──────────┬──────────────────┘
              │
              ▼
   ┌──────────────────────────┐
   │ Parse Response           │
   │ ├─ Extraire sign_name    │
   │ ├─ Chercher dans BD      │
   │ │  sign_detector.py      │
   │ └─ Retourner avec image  │
   │    et description        │
   └──────────┬───────────────┘
              │  Réponse JSON
              ▼
   ┌──────────────────────────────┐
   │ { sign_name: "Stop",         │
   │   description: "Stop sign.   │
   │   Vous devez...",            │
   │   category: "Interdiction",  │
   │   confidence: "95%",         │
   │   rules: ["Arrêt obligatoire"│
   │             "Ceinture..."]   │
   │ }                            │
   └──────────┬──────────────────┘
              │
              ▼
   ┌────────────────────────────────┐
   │ Angular: Affiche panneau       │
   │ ├─ Image preview               │
   │ ├─ Nom détecté: "Stop"         │
   │ ├─ Description: "Vous devez..." │
   │ └─ Bouton: "Poser question"    │
   └────────────────────────────────┘
```

---

### **3️⃣ Flux Authentification & Conversations**

```
┌─────────────────────────────────┐
│ USER: Clique "Se connecter"     │
└──────────────┬──────────────────┘
               │  Navigation → /login
               ▼
   ┌────────────────────────┐
   │ Angular Login Page     │
   │ ├─ Email, Password     │
   │ └─ LoginButton clicked │
   └────────────┬───────────┘
                │  POST /api/auth/login
                │  { email, password }
                ▼
   ┌────────────────────────────┐
   │ FastAPI auth.py login()    │
   │ ├─ Cherche user par email  │
   │ ├─ verify_password()       │
   │ │  (bcrypt compare)        │
   │ ├─ Génère tokens:          │
   │ │  - access_token (15 min) │
   │ │  - refresh_token (7 j)   │
   │ └─ Retourne tokens         │
   └────────────┬───────────────┘
                │  { access_token, refresh_token }
                ▼
   ┌──────────────────────────────┐
   │ Angular: AuthService         │
   │ ├─ Stocke tokens (localStorage│
   │ ├─ Set headers Authorization │
   │ └─ Redirige /chatbot         │
   └────────────┬─────────────────┘
                │
                ▼
   ┌──────────────────────────┐
   │ Angular: Chatbot Page    │
   │ ├─ Appelle ngOnInit()    │
   │ ├─ createConversation()  │
   │ └─ loadConversations()   │
   └────────────┬─────────────┘
                │  GET /api/conversations
                │  Header: Authorization: Bearer {token}
                ▼
   ┌──────────────────────────────┐
   │ FastAPI conversations.py list│
   │ ├─ Token vérifié ✓           │
   │ ├─ user_id = decode(token)   │
   │ ├─ SELECT * FROM             │
   │ │  conversations WHERE       │
   │ │  user_id = {user_id}       │
   │ └─ Retourne [conv1, conv2...]│
   └────────────┬─────────────────┘
                │
                ▼
   ┌──────────────────────────┐
   │ Angular: Affiche liste   │
   │ ├─ "Conversation 1"      │
   │ ├─ "Conversation 2"      │
   │ └─ "+ Nouvelle conv"     │
   └────────────┬─────────────┘
                │  User clique conv1
                ▼
   ┌──────────────────────────────┐
   │ FastAPI get_conversation()   │
   │ ├─ GET /api/conv/{id}        │
   │ ├─ SELECT messages WHERE     │
   │ │  conversation_id = {id}    │
   │ │  ORDER BY created_at       │
   │ └─ Retourne messages         │
   └────────────┬─────────────────┘
                │  [msg1, msg2, msg3...]
                ▼
   ┌──────────────────────────────┐
   │ Angular Chatbot Component    │
   │ ├─ Efface messages actuels   │
   │ ├─ Ajoute historique         │
   │ └─ Affiche conversation      │
   └──────────────────────────────┘
```

---

## Problèmes Identifiés & Analyse

### 🔴 **PROBLÈME 1: Pas de Validation de Confirmation Email**

**Fichier Concerné:** `backend/app/api/auth.py`, `backend/app/models/user.py`

**Détail:**
- ✗ Champ `is_verified` existe mais n'est jamais mis à jour
- ✗ Pas d'envoi email de confirmation lors de l'inscription
- ✗ Un utilisateur peut se connecter immédiatement sans vérifier son email
- ✗ Route `/verify-email/{token}` manquante

**Conséquences:**
- **GRAVE** ⚠️ Compte spammeurs/bots facile
- Pas de garantie que l'email est valid
- Fuite potentielle d'emails si l'utilisateur perd l'accès

**Recommandation:** Créer workflow email verification avant activation compte

---

### 🔴 **PROBLÈME 2: Refresh Token pas Implémenté au Frontend**

**Fichier Concerné:** `frontend/src/app/core/services/auth.service.ts`

**Détail:**
- ✓ Backend supporte `/api/auth/refresh` endpoint
- ✗ Frontend n'utilise jamais refresh token
- ✗ Access token 15 min → User logout après 15 min même s'actif
- ✗ Pas d'interceptor HTTP pour auto-refresh

**Conséquences:**
- **GRAVE** ⚠️ UX très frustrante: session expiration fréquente
- Users doivent se reconnecter pendant une conversation
- Historique chat perdu

**Fix Recommandé:**
```typescript
// Ajouter interceptor auto-refresh
if (error.status === 401) {
  return this.authService.refreshToken().pipe(
    switchMap(() => this.http.request(request))
  );
}
```

---

### 🔴 **PROBLÈME 3: Pas de Protection Rate Limiting au Frontend Image Upload**

**Fichier Concerné:** `frontend/src/app/apprenant/chatbot/chatbot.ts`

**Détail:**
- ✓ Backend valide fichier image
- ✗ Frontend n'limite pas uploads
- ✗ User peut envoyer 100s d'images en succession rapide
- ✗ API rate limit (B5: 100 req/min par IP) peut se faire exploiter

**Conséquences:**
- **MOYEN** ⚠️ DoS potentiel par utilisateur malveillant
- Gâchis de ressources Groq Vision (payant)
- Serveur surchargé

**Fix:** Ajouter délai minimum entre uploads (2 sec) + compteur

---

### 🟡 **PROBLÈME 4: Pas d'Expiration des Conversations**

**Fichier Concerné:** `backend/app/models/conversation.py`

**Détail:**
- Conversations sont stockées indéfiniment
- Pas de politique d'archivage/suppression
- Base de données peut exploser en volume après temps

**Conséquences:**
- **MOYEN** ⚠️ Performance BD à long terme
- Coût stockage augmente
- RGPD: pas de right-to-be-forgotten

**Recommandation:** Ajouter `deleted_at` soft-delete, archiver après 1 an

---

### 🟡 **PROBLÈME 5: Groq Vision Model Non à Jour**

**Fichier Concerné:** `backend/app/core/config.py`

**Détail:**
```python
GROQ_VISION_MODEL: str = "meta-llama/llama-4-scout-17b-16e-instruct"
```
- ✗ Ce modèle n'existe pas dans Groq API (2024)
- ✗ Image detection va échouer silencieusement

**Conséquences:**
- **GRAVE** ⚠️ Fonctionnalité image complètement cassée
- Pas d'erreur visible pour l'user

**Fix Urgent:**
```python
GROQ_VISION_MODEL: str = "mixtral-8x7b-32768"  # Ou vérifier API actuelle
```

---

### 🟡 **PROBLÈME 6: Pas de Validation Taille Image**

**Fichier Concerné:** `backend/app/api/chat.py` detect_sign endpoint

**Détail:**
- ✗ Pas de check taille fichier
- ✗ User peut uploader 100MB image
- ✗ Groq API timeout/erreur

**Conséquences:**
- **MOYEN** ⚠️ Crash serveur possible
- Bad UX avec timeouts silencieux

**Fix:** Valider `if file.size > 5_000_000:` → HTTPException 413

---

### 🟡 **PROBLÈME 7: Vector Store Pinecone Pas de Versionning**

**Fichier Concerné:** `backend/app/services/vector_store.py`

**Détail:**
- Quand on ingère documents, anciens chunks restent
- Pas de tracked versions
- Si doc erroné ingéré, impossible de savoir quand/quoi

**Conséquences:**
- **MOYEN** ⚠️ Traçabilité faible
- Données potentiellement obsolètes en production
- Rollback difficile

---

### 🟡 **PROBLÈME 8: Pas de Gestion Erreur Database Gracieuse**

**Fichier Concerné:** `backend/app/main.py`

**Détail:**
```python
try:
    Base.metadata.create_all(bind=engine)
except Exception as e:
    print(f"⚠️  MySQL indisponible — feedbacks seront désactivés : {e}")
```
- Feedback sauvegardés seulement si MySQL up
- Pas de queue/retry mechanism
- Feedback perdu en silence

**Conséquences:**
- **MOYEN** ⚠️ Perte de données feedback
- Admin ne sait pas ça se produit

---

### 🟡 **PROBLÈME 9: Pas d'Audit Trail Complet**

**Fichier Concerné:** `backend/app/services/audit_logger.py` (existe mais sous-utilisé)

**Détail:**
- Les endpoints `/api/chat/ask` ne log pas les questions
- Impossible de tracer historique RAG pour debug
- Pas de qui a ingéré quels documents quand

**Conséquences:**
- **MOYEN** ⚠️ Compliance/Debug difficile
- Incident response ralentie

---

### 🟢 **PROBLÈME 10: Frontend Pas d'Offline Support**

**Fichier Concerné:** `frontend/src/app/apprenant/chatbot/chatbot.ts`

**Détail:**
- Pas de Service Worker
- User offline → UI freeze sans message
- Pas de draft sauvegarde local

**Conséquences:**
- **FAIBLE** ℹ️ UX: user pense le chat est cassé
- Pas de message d'erreur clair

---

### 📊 Tableau Synthétique des Problèmes

| # | Problème | Gravité | Impact | Effort Fix |
|---|----------|---------|--------|-----------|
| 1 | Email verification | 🔴 GRAVE | Sécurité | Moyen |
| 2 | Refresh token manquant | 🔴 GRAVE | UX | Moyen |
| 3 | No rate limit upload | 🟡 MOYEN | Sécurité | Faible |
| 4 | Pas d'expiration conv | 🟡 MOYEN | Performance | Moyen |
| 5 | Vision model invalide | 🔴 GRAVE | Fonctionnalité | Très faible |
| 6 | Pas de validation size | 🟡 MOYEN | Robustesse | Très faible |
| 7 | Vector store versionning | 🟡 MOYEN | Traçabilité | Moyen |
| 8 | Gestion DB pas robuste | 🟡 MOYEN | Fiabilité | Faible |
| 9 | Audit trail incomplet | 🟡 MOYEN | Compliance | Moyen |
| 10 | Pas offline support | 🟢 FAIBLE | UX | Moyen |

---

## Schémas Visuels

### Diagramme Complet du Flux Chat avec Détails

```
╔════════════════════════════════════════════════════════════════╗
║                  FLUX COMPLET CHATBOT RAG                      ║
╚════════════════════════════════════════════════════════════════╝

[CLIENT BROWSER - Angular Frontend]
════════════════════════════════════════════════════════════════
    │
    │ (1) User: "Combien de points perte excès vitesse 20km/h ?"
    ├─ chatbot.ts: sendMessage()
    │  ├─ Add to messages array
    │  ├─ isLoading = true
    │  └─ Call chatbotService.askQuestion({question, conversation_id})
    │
    ▼ HTTP POST /api/chat/ask

[BACKEND - FastAPI Server]
════════════════════════════════════════════════════════════════
    │ (2) @router.post("/ask")
    ├─ Input: ChatRequest { question, language }
    ├─ Extract: current_user, conversation_id
    │
    ├─ (3) Call: rag_service.ask_question(question, language)
    │       │
    │       ├─ [3.1] detect_language(question)
    │       │         ├─ Count arabic chars
    │       │         └─ Return "fr" or "ar"
    │       │
    │       ├─ [3.2] search_similar(question, language="fr")
    │       │         ├─ PINECONE API CALL ──┐
    │       │         ├─ Generate embedding   │
    │       │         ├─ Similarity search    │ Cloud Pinecone
    │       │         ├─ Filter score ≥ 0.35 │
    │       │         └─ Return top-4 docs ◄─┘
    │       │         Result: [
    │       │           Doc("Excès 20km/h = 6 pts [S1]", score=0.92),
    │       │           Doc("Sanction points article 12 [S2]", score=0.81),
    │       │           Doc("Retrait permis si 12 pts [S3]", score=0.77)
    │       │         ]
    │       │
    │       ├─ [3.3] _looks_like_no_data(docs) → False ✓
    │       │
    │       ├─ [3.4] Prompt construction:
    │       │   System: "Tu es expert code route Tunisie..."
    │       │   Context: "Excès 20km/h = 6 pts [S1]...", 
    │       │   Question: "Combien de points..."
    │       │
    │       ├─ [3.5] GROQ LLM API CALL ────┐
    │       │   Model: llama-3.1-8b         │
    │       │   Call: chat.invoke(prompt)   │ Cloud Groq
    │       │   Return: "Excès vitesse      │
    │       │            20km/h = 6 points  │
    │       │            déduction [S1]..." │
    │       │                             ◄─┘
    │       │
    │       ├─ [3.6] _verify_answer_fully_cited()
    │       │         ├─ For each sentence:
    │       │         │  ├─ Is factual? (numeric, legal keyword)
    │       │         │  └─ Has citation [Sx]?
    │       │         ├─ "6 points [S1]" ✓ (has citation)
    │       │         ├─ "déduction de permis" ✗ (not factual)
    │       │         └─ Return valid ✓
    │       │
    │       ├─ [3.7] Extract named: _extract_citation_ids()
    │       │         ├─ Find pattern \bS\d+\b
    │       │         └─ ["S1"] → Map to docs
    │       │
    │       ├─ [3.8] detect_signs_in_text(answer)
    │       │         ├─ Search keywords "points", "retrait"
    │       │         ├─ Not in SIGNS_DATABASE
    │       │         └─ signs = []
    │       │
    │       └─ Return ChatResponse {
    │             answer: "Excès vitesse 20km/h...",
    │             language: "fr",
    │             sources: [{S1: ...}],
    │             signs: [],
    │             context_found: true,
    │             timestamp: "2024-..."
    │           }
    │
    ├─ (4) Save to MySQL:
    │      IF (current_user AND conversation_id):
    │         INSERT messages(
    │            conversation_id=123,
    │            role='user',
    │            content='Combien de points...',
    │            language='fr',
    │            created_at=NOW()
    │         )
    │         INSERT messages(
    │            conversation_id=123,
    │            role='assistant',
    │            content='Excès vitesse...',
    │            language='fr',
    │            created_at=NOW()
    │         )
    │
    └─ Return ChatResponse (JSON)

[CLIENT BROWSER - Angular]
════════════════════════════════════════════════════════════════
    │ (5) Receive ChatResponse
    ├─ botMsg = Message {
    │    content: "Excès vitesse 20km/h = 6 points [S1]...",
    │    sender: 'bot',
    │    sources: [{
    │      citation_id: "S1",
    │      content_preview: "Excès vitesse 20km/h = 6 points",
    │      source: "code_route_tunisie.txt",
    │      score: 0.92
    │    }],
    │    signs: []
    │  }
    │
    ├─ Add to messages array
    ├─ isLoading = false
    │
    └─ Render: 
       ┌────────────────────────────────────┐
       │ 🤖 Assistant                        │
       │ Excès vitesse 20km/h = 6 points    │
       │ [S1]. Votre permis sera retrait... │
       │                                    │
       │ 📄 Sources:                        │
       │  [S1] code_route_tunisie.txt       │
       │       Score: 92%                   │
       │       "Excès vitesse 20km/h..."    │
       │                                    │
       │ [👍] [👎]   [💾] [🔊]             │
       └────────────────────────────────────┘

LEGEND:
   ├─ Condition/Process
   └─ Result/Output
   [xxx] API/Service Call
```

---

### Architecture d'Authentification JWT

```
┌──────────────────────────────────┐
│     USER LOGIN FLOW              │
└──────────────────────────────────┘

1️⃣ REGISTRATION
   User Input: email, password, name
        ↓
   POST /api/auth/register
        ↓
   Backend:
   ├─ Validate email not exists
   ├─ Hash password: bcrypt.hashpw()
   ├─ INSERT user (is_active=false, is_verified=false)
   ├─ Send email verification ❌ (MISSING!)
   └─ Return: { user_id, message }

2️⃣ LOGIN
   User Input: email, password
        ↓
   POST /api/auth/login
        ↓
   Backend:
   ├─ Find user by email
   ├─ Compare password: bcrypt.checkpw(plain, hashed)
   ├─ Check rate limit (5 attempts/5min)
   ├─ Generate access_token (JWT, 15 min)
   │  Payload: { sub: user_id, type: 'access', exp: now+15min }
   │  Sign: HS256(payload, JWT_SECRET_KEY)
   │
   ├─ Generate refresh_token (JWT, 7 days) ← FRONTEND IGNORES! ❌
   │  Payload: { sub: user_id, type: 'refresh', exp: now+7days }
   │  Sign: HS256(payload, JWT_REFRESH_SECRET_KEY)
   │
   └─ Return: { access_token, refresh_token, user: {...} }

3️⃣ SUBSEQUENT REQUESTS
   Client Header: Authorization: Bearer {access_token}
        ↓
   Backend Middleware:
   ├─ Extract token from header
   ├─ Decode: jwt.decode(token, JWT_SECRET_KEY)
   ├─ Verify: exp > now
   ├─ If valid → Continue with decoded user_id
   ├─ If expired/invalid → 401 Unauthorized ← USER LOGS OUT! ❌
   └─ No auto refresh attempt

4️⃣ SESSION REFRESH (IMPLEMENTED BUT UNUSED) ❌
   IF token expired:
   POST /api/auth/refresh
   Body: { refresh_token }
        ↓
   Backend:
   ├─ Decode refresh_token (JWT_REFRESH_SECRET_KEY)
   ├─ Verify type='refresh'
   ├─ Generate NEW access_token
   └─ Return: { access_token }

   ⚠️ PROBLEM: Frontend doesn't call this!
   → Access token expires → 401 error
   → Frontend must relogin
   → User loses conversation context
```

---

### Flux Détection Panneaux

```
┌──────────────────────────────────┐
│  SIGN DETECTION ARCHITECTURE     │
└──────────────────────────────────┘

1️⃣ TEXT-BASED DETECTION (In RAG Answer)
   ┌─────────────────────────────┐
   │ Assistant Answer:           │
   │ "Le stop est obligatoire.. │
   │  Vous ne devez pas dépasser │
   │  sans signalisation."      │
   └────────────────┬────────────┘
                    │
                    ▼
   ┌──────────────────────────────────┐
   │ detect_signs_in_text(answer)     │
   │ (sign_detector.py)               │
   │                                  │
   │ For each SIGNS_DATABASE entry:   │
   │   ├─ ENGLISH keywords:           │
   │   │  ["stop", "stop sign"]      │
   │   ├─ FRENCH keywords:            │
   │   │  ["stop", "arrêt"]          │
   │   ├─ ARABIC keywords:            │
   │   │  ["قف", "توقف إجباري"]     │
   │   │                              │
   │   ├─ Match in answer text?       │
   │   │  "stop" found! ✓             │
   │   │                              │
   │   └─ Add to signs list: {        │
   │        id: "stop",               │
   │        name_fr: "Stop",          │
   │        name_ar: "قف",            │
   │        category: "Interdiction",  │
   │        image: "stop.svg"         │
   │      }                           │
   │                                  │
   └──────────────────────────────────┘
                    │
                    ▼
   ┌──────────────────────────────┐
   │ Return: signs = [{           │
   │   id: "stop",                │
   │   name: "Stop",              │
   │   name_fr: "Stop",           │
   │   name_ar: "قف",             │
   │   category: "Interdiction",   │
   │   image: "stop.svg"          │
   │ }]                           │
   └──────────────────────────────┘

2️⃣ IMAGE-BASED DETECTION (Upload)
   ┌──────────────────┐
   │ User Upload:     │
   │ [image file]     │
   └────────┬─────────┘
            │  POST /api/chat/detect-sign
            │  FormData { image: File }
            ▼
   ┌──────────────────────────────────┐
   │ API Endpoint (chat.py)           │
   │ ├─ Load image from FormData      │
   │ ├─ Call image_detector.py        │
   │ └─ pass to Groq Vision API       │
   └─────────────┬────────────────────┘
                 │
                 ▼
   ┌──────────────────────────────────┐
   │ Groq Vision Model                │
   │ meta-llama/llama-4-scout         │
   │ ❌ DOESN'T EXIST!                │
   │                                  │
   │ Prompt:                          │
   │ "This is a traffic sign.         │
   │  Identify it. Name, category,    │
   │  rules in Tunisia."              │
   │                                  │
   │ Response: (if works)             │
   │ "Stop sign. Mandatory stop.      │
   │  Failure = 6 points + fine"      │
   └──────────────────────────────────┘
                 │
                 ▼
   ┌──────────────────────────────────┐
   │ Parse Response                   │
   │ ├─ Extract: sign_name            │
   │ ├─ Search sign_detector.py       │
   │ │  SIGNS_DATABASE                │
   │ ├─ Find matching sign            │
   │ └─ Return with metadata          │
   │                                  │
   │ { sign_name: "Stop",             │
   │   description: "...",            │
   │   category: "Interdiction",      │
   │   image: "stop.svg",             │
   │   rules: [...] }                 │
   └──────────────────────────────────┘

3️⃣ SIGNS DATABASE STRUCTURE (40+ panneaux)
   sign_detector.py SIGNS_DATABASE:
   
   [
     {
       id: "interdit_circuler",
       name_fr: "Interdiction de circuler",
       name_ar: "ممنوع المرور",
       category: "Interdiction",
       image: "interdit_circuler.svg",
       keywords_fr: ["interdiction", "circulation interdite"],
       keywords_ar: ["ممنوع المرور"]
     },
     {
       id: "stop",
       name_fr: "Stop - Arrêt obligatoire",
       name_ar: "قف - توقف إجباري",
       category: "Interdiction",
       image: "stop.svg",
       keywords_fr: ["stop", "arrêt obligatoire"],
       keywords_ar: ["قف", "توقف إجباري"]
     },
     ... (38+ more signs)
   ]
```

---

### Architecture de Sécurité

```
┌───────────────────────────────────────────┐
│    SECURITY ARCHITECTURE                  │
└───────────────────────────────────────────┘

1️⃣ AUTHENTICATION
   ┌──────────────────┐
   │ JWT Token        │
   │ ├─ Access (15m)  │
   │ ├─ Refresh (7d)  │
   │ └─ Bcrypt hash   │
   └──────────────────┘

2️⃣ RATE LIMITING
   ┌─────────────────────────────────┐
   │ Login Rate Limit:               │
   │ Max 5 attempts / 5 min per IP   │
   │ → After: 429 Too Many Requests  │
   │                                 │
   │ API Rate Limit (B5):            │
   │ Max 100 requests / 60 sec       │
   │ → After: 429 Too Many Requests  │
   └─────────────────────────────────┘

3️⃣ HTTP SECURITY HEADERS (Middleware)
   ┌─────────────────────────────────┐
   │ X-Frame-Options: DENY           │
   │ X-Content-Type-Options: nosniff │
   │ X-XSS-Protection: 1; mode=block │
   │ Strict-Transport-Security: ...  │
   │ Content-Security-Policy: ...    │
   └─────────────────────────────────┘

4️⃣ INPUT VALIDATION (Pydantic Schemas)
   ┌─────────────────────────────────┐
   │ ChatRequest:                    │
   │ ├─ question: min 2, max 1000    │
   │ ├─ language: match (fr|ar)      │
   │ └─ Sanitize: remove HTML/<tag> │
   │                                 │
   │ FeedbackRequest:                │
   │ ├─ session_id: max 100          │
   │ ├─ comment: max 1000            │
   │ └─ Validate ranges              │
   └─────────────────────────────────┘

5️⃣ CORS
   ┌─────────────────────────────────┐
   │ Allowed Origins:                │
   │ ├─ http://localhost:4200        │
   │ ├─ http://localhost:8000        │
   │ └─ http://127.0.0.1:8000        │
   │                                 │
   │ Credentials: True               │
   │ Methods: * (all)                │
   │ Headers: * (all)                │
   └─────────────────────────────────┘

⚠️  MISSING SECURITY FEATURES:
   ├─ Email verification flow ❌
   ├─ CSRF token validation ❌
   ├─ File upload size limit ❌
   ├─ Image upload rate limit ❌
   ├─ SQL injection protection (SQLAlchemy ok) ✓
   ├─ Audit logging (partial) ⚠️
   ├─ Data encryption at rest ❌
   └─ Two-factor authentication (2FA) ❌
```

---

## Conclusion

Votre système de **chatbot RAG bilingue** est une architecture bien structurée avec :

✅ **Points Forts:**
- RAG pipeline solide avec vérification citations
- Détection langue automatique
- Support multilingue (FR/AR)
- JWT authentication avec refresh tokens
- Vector store scalable (Pinecone)
- UI responsive avec Angular moderne

❌ **Points Critiques à Fixer:**
1. **Email verification** (Grave)
2. **Auto-refresh token frontend** (Grave)
3. **Groq Vision model invalide** (Grave)

⚠️ **Points Amenager:**
4. Rate limiting image upload
5. Validation taille image
6. Expiration conversations
7. Audit logging complet
8. Offline support frontend

Tous ces éléments et plus de détails techniques sont couverts dans cette documentation.
