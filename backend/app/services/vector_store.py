"""
Service de gestion du Vector Store (Pinecone Cloud).
Stocke les embeddings des documents pour la recherche sémantique.
Utilise HuggingFace Inference API (gratuit) pour les embeddings multilingues.
"""
from typing import List, Optional
from langchain_pinecone import PineconeVectorStore
from langchain_huggingface import HuggingFaceEndpointEmbeddings
from langchain_core.documents import Document
from pinecone import Pinecone, ServerlessSpec
from app.core.config import settings

# Singleton
_embeddings_model = None
_vector_store = None
_pinecone_client = None


def get_pinecone_client() -> Pinecone:
    """Retourne le client Pinecone."""
    global _pinecone_client
    if _pinecone_client is None:
        _pinecone_client = Pinecone(api_key=settings.PINECONE_API_KEY)
    return _pinecone_client


def ensure_index_exists() -> None:
    """Crée l'index Pinecone s'il n'existe pas."""
    pc = get_pinecone_client()
    existing = [idx.name for idx in pc.list_indexes()]
    if settings.PINECONE_INDEX_NAME not in existing:
        print(f"🔄 Création de l'index Pinecone : {settings.PINECONE_INDEX_NAME}")
        pc.create_index(
            name=settings.PINECONE_INDEX_NAME,
            dimension=384,  # paraphrase-multilingual-MiniLM-L12-v2
            metric="cosine",
            spec=ServerlessSpec(cloud="aws", region="us-east-1"),
        )
        print("✅ Index Pinecone créé")
    else:
        print(f"✅ Index Pinecone existant : {settings.PINECONE_INDEX_NAME}")


def get_embeddings_model() -> HuggingFaceEndpointEmbeddings:
    """Retourne le modèle d'embeddings HuggingFace (gratuit via Inference API)."""
    global _embeddings_model
    if _embeddings_model is None:
        print(f"🔄 Chargement du modèle d'embeddings : {settings.HUGGINGFACE_EMBEDDING_MODEL}")
        _embeddings_model = HuggingFaceEndpointEmbeddings(
            model=settings.HUGGINGFACE_EMBEDDING_MODEL,
            huggingfacehub_api_token=settings.HUGGINGFACE_API_KEY,
        )
        print("✅ Modèle d'embeddings HuggingFace chargé")
    return _embeddings_model


def get_vector_store() -> PineconeVectorStore:
    """Retourne l'instance PineconeVectorStore."""
    global _vector_store
    if _vector_store is None:
        ensure_index_exists()
        embeddings = get_embeddings_model()
        _vector_store = PineconeVectorStore(
            index_name=settings.PINECONE_INDEX_NAME,
            embedding=embeddings,
            pinecone_api_key=settings.PINECONE_API_KEY,
        )
        print("✅ Vector store Pinecone chargé")
    return _vector_store


def add_documents_to_store(chunks: List[Document]) -> None:
    """Ajoute des chunks de documents au vector store Pinecone."""
    if not chunks:
        print("⚠️ Aucun chunk à ajouter")
        return

    store = get_vector_store()
    store.add_documents(chunks)
    print(f"✅ {len(chunks)} chunk(s) ajouté(s) à Pinecone")


def search_similar(query: str, k: int = None, language: Optional[str] = None) -> List[Document]:
    """
    Recherche les documents les plus similaires à la requête.
    
    Args:
        query: La question de l'utilisateur
        k: Nombre de résultats à retourner
        language: Filtrer par langue ('fr' ou 'ar'), None pour toutes
    """
    if k is None:
        k = settings.TOP_K_RESULTS

    store = get_vector_store()

    # Filtrer par langue si spécifié
    filter_dict = {"language": language} if language else None

    results = store.similarity_search(
        query=query,
        k=k,
        filter=filter_dict,
    )

    return results


def clear_vector_store() -> None:
    """Supprime toutes les données de l'index Pinecone."""
    global _vector_store
    pc = get_pinecone_client()
    index = pc.Index(settings.PINECONE_INDEX_NAME)
    index.delete(delete_all=True)
    _vector_store = None
    print("✅ Vector store Pinecone vidé")


def get_store_stats() -> dict:
    """Retourne des statistiques sur le vector store."""
    pc = get_pinecone_client()
    index = pc.Index(settings.PINECONE_INDEX_NAME)
    stats = index.describe_index_stats()
    return {
        "total_chunks": stats.total_vector_count,
        "collection_name": settings.PINECONE_INDEX_NAME,
        "embedding_model": settings.HUGGINGFACE_EMBEDDING_MODEL,
    }
