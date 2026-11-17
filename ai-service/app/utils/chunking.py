import hashlib
from typing import List, Dict, Any, Optional
from langchain_text_splitters import RecursiveCharacterTextSplitter
from app.core.logging import logger

def chunk_document_pages(
    pages: List[Dict[str, Any]],
    document_id: str,
    source_name: str,
    user_id: Optional[str] = None,
    chunk_size: int = 500,
    chunk_overlap: int = 50
) -> List[Dict[str, Any]]:
    """
    Chunks extracted pages using RecursiveCharacterTextSplitter.
    Preserves exact chunk_size=500, chunk_overlap=50 from original RAG implementation.
    Attaches complete tracing metadata: chunkId, documentId, userId, pageNumber, chunkIndex, originalFilename.
    """
    splitter = RecursiveCharacterTextSplitter(
        chunk_size=chunk_size,
        chunk_overlap=chunk_overlap,
        separators=["\n\n", "\n", ". ", " ", ""]
    )

    chunks = []
    chunk_counter = 0

    for page_data in pages:
        page_num = page_data["page"]
        page_text = page_data["text"]

        split_texts = splitter.split_text(page_text)
        for sub_text in split_texts:
            clean_sub = sub_text.strip()
            if not clean_sub:
                continue

            chunk_counter += 1
            content_hash = hashlib.md5(clean_sub.encode("utf-8")).hexdigest()[:12]
            chunk_id = f"doc_{document_id}_p{page_num}_c{chunk_counter}_{content_hash}"

            chunks.append({
                "chunk_id": chunk_id,
                "chunkId": chunk_id,
                "document_id": document_id,
                "documentId": document_id,
                "user_id": user_id or "",
                "userId": user_id or "",
                "source": source_name,
                "originalFilename": source_name,
                "page": page_num,
                "pageNumber": page_num,
                "chunk_index": chunk_counter,
                "chunkIndex": chunk_counter,
                "text": clean_sub,
                "hash": content_hash
            })

    logger.info(f"Chunked document '{source_name}' into {len(chunks)} chunks across {len(pages)} pages")
    return chunks
