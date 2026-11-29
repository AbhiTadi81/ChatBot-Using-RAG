import hashlib
import re
from typing import List, Dict, Any, Optional
import tiktoken
from langchain_text_splitters import RecursiveCharacterTextSplitter
from app.core.config import settings
from app.core.logging import logger

_HEADING_RE = re.compile(
    r"^(?:[Ss]ection\s+\d+[\.:]?.*|[Cc]hapter\s+\d+[\.:]?.*|\d+(?:\.\d+)*\s+[A-Z][^\n]{2,80}|[A-Z][A-Z0-9\s\-:,/]{4,80})$"
)
_MAX_METADATA_TEXT_CHARS = 8000


def _detect_heading(text: str, fallback_heading: str = "") -> str:
    """Extracts the most recent section heading visible inside a page or paragraph."""
    current = fallback_heading
    for raw_line in text.splitlines():
        line = raw_line.strip()
        if 4 <= len(line) <= 90 and not line.endswith("."):
            if _HEADING_RE.match(line):
                current = line
    return current


def _token_length(text: str) -> int:
    try:
        enc = tiktoken.get_encoding("cl100k_base")
        return len(enc.encode(text, disallowed_special=()))
    except Exception:
        return max(1, len(text.split()))


def chunk_document_pages(
    pages: List[Dict[str, Any]],
    document_id: str,
    conversation_id: str,
    source_name: str,
    user_id: Optional[str] = None,
    chunk_size: Optional[int] = None,
    chunk_overlap: Optional[int] = None
) -> List[Dict[str, Any]]:
    """
    Token-aware semantic chunker (default 600 tokens, 100 token overlap).
    Preserves sentence boundaries, tracks section headings and page numbers,
    deduplicates identical chunks within a document, and enforces Pinecone metadata limits.
    """
    target_tokens = chunk_size if chunk_size is not None else settings.CHUNK_SIZE_TOKENS
    overlap_tokens = chunk_overlap if chunk_overlap is not None else settings.CHUNK_OVERLAP_TOKENS

    splitter = RecursiveCharacterTextSplitter.from_tiktoken_encoder(
        encoding_name="cl100k_base",
        chunk_size=target_tokens,
        chunk_overlap=overlap_tokens,
        separators=["\n\n", "\n", ". ", "? ", "! ", "; ", " ", ""]
    )

    chunks: List[Dict[str, Any]] = []
    seen_hashes = set()
    chunk_counter = 0
    active_heading = ""

    for page_data in pages:
        page_num = int(page_data.get("page", 1))
        page_text = (page_data.get("text") or "").strip()
        if not page_text:
            continue

        split_texts = splitter.split_text(page_text)
        for sub_text in split_texts:
            clean_sub = sub_text.strip()
            if not clean_sub:
                continue

            active_heading = _detect_heading(clean_sub, active_heading)
            content_hash = hashlib.sha256(clean_sub.encode("utf-8")).hexdigest()[:16]
            if content_hash in seen_hashes:
                continue
            seen_hashes.add(content_hash)

            chunk_counter += 1
            chunk_id = f"doc_{document_id}_p{page_num}_c{chunk_counter}_{content_hash[:12]}"
            bounded_text = clean_sub[:_MAX_METADATA_TEXT_CHARS]

            chunks.append({
                "chunk_id": chunk_id,
                "chunkId": chunk_id,
                "document_id": document_id,
                "documentId": document_id,
                "conversation_id": conversation_id,
                "conversationId": conversation_id,
                "user_id": user_id or "",
                "userId": user_id or "",
                "source": source_name,
                "filename": source_name,
                "originalFilename": source_name,
                "page": page_num,
                "page_number": page_num,
                "pageNumber": page_num,
                "section_heading": active_heading,
                "chunk_index": chunk_counter,
                "chunkIndex": chunk_counter,
                "token_count": _token_length(bounded_text),
                "text": bounded_text,
                "chunk_text": bounded_text,
                "hash": content_hash
            })

    logger.info(
        f"Chunked '{source_name}' into {len(chunks)} unique token-bounded chunks "
        f"across {len(pages)} pages (target={target_tokens}t, overlap={overlap_tokens}t)"
    )
    return chunks
