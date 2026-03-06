"""
Service de chargement et découpage des documents.
Supporte les fichiers TXT, PDF et DOCX.
Charge depuis le dossier data/documents/ et découpe en chunks.
"""
from pathlib import Path
from typing import List
from langchain_text_splitters import RecursiveCharacterTextSplitter
from langchain_core.documents import Document
from app.core.config import settings


def _load_txt(file_path: Path) -> str:
    """Charge un fichier texte."""
    return file_path.read_text(encoding="utf-8")


def _load_pdf(file_path: Path) -> str:
    """Charge un fichier PDF avec PyPDF2."""
    from PyPDF2 import PdfReader
    reader = PdfReader(str(file_path))
    text_parts = []
    for page in reader.pages:
        page_text = page.extract_text()
        if page_text:
            text_parts.append(page_text)
    return "\n\n".join(text_parts)


def _load_docx(file_path: Path) -> str:
    """Charge un fichier DOCX avec python-docx."""
    import docx
    doc = docx.Document(str(file_path))
    return "\n\n".join(para.text for para in doc.paragraphs if para.text.strip())


# Extensions supportées et leurs loaders
FILE_LOADERS = {
    ".txt": _load_txt,
    ".pdf": _load_pdf,
    ".docx": _load_docx,
}


def load_documents() -> List[Document]:
    """
    Charge tous les fichiers (TXT, PDF, DOCX) depuis data/documents/fr/ et ar/.
    Retourne une liste de Documents LangChain avec métadonnées.
    """
    documents = []
    docs_dir = Path(settings.DOCUMENTS_DIR)

    if not docs_dir.exists():
        print(f"⚠️ Le dossier {docs_dir} n'existe pas. Création...")
        docs_dir.mkdir(parents=True, exist_ok=True)
        return documents

    # Parcourir les sous-dossiers (fr/, ar/)
    for lang_dir in docs_dir.iterdir():
        if lang_dir.is_dir() and lang_dir.name in ("fr", "ar"):
            language = lang_dir.name
            for file_path in lang_dir.iterdir():
                if file_path.suffix.lower() in FILE_LOADERS:
                    loader = FILE_LOADERS[file_path.suffix.lower()]
                    try:
                        print(f"📄 Chargement : {file_path.name} ({language}) [{file_path.suffix}]")
                        content = loader(file_path)
                        if content.strip():
                            doc = Document(
                                page_content=content,
                                metadata={
                                    "source": file_path.name,
                                    "language": language,
                                    "file_type": file_path.suffix.lower(),
                                }
                            )
                            documents.append(doc)
                        else:
                            print(f"   ⚠️ Fichier vide, ignoré")
                    except Exception as e:
                        print(f"   ❌ Erreur: {e}")

    print(f"✅ {len(documents)} document(s) chargé(s)")
    return documents


def split_documents(documents: List[Document]) -> List[Document]:
    """Découpe les documents en chunks de taille fixe avec chevauchement."""
    text_splitter = RecursiveCharacterTextSplitter(
        chunk_size=settings.CHUNK_SIZE,
        chunk_overlap=settings.CHUNK_OVERLAP,
        length_function=len,
        separators=["\n\n", "\n", ".", "،", " ", ""],
    )

    chunks = text_splitter.split_documents(documents)
    print(f"✅ {len(chunks)} chunk(s) créé(s)")
    return chunks
