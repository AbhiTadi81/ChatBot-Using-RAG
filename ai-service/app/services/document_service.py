import uuid
from pathlib import Path
from typing import Tuple, Dict, Any, Optional
from fastapi import UploadFile

from app.core.config import settings
from app.core.conversation import conversation_namespace
from app.core.logging import logger
from app.utils.pdf_parser import parse_pdf
from app.utils.chunking import chunk_document_pages
from app.services.retrieval_service import retrieval_service

class DocumentService:
    def __init__(self):
        self.upload_dir = Path(settings.UPLOAD_DIR)

    async def save_upload(self, file: UploadFile, custom_doc_id: Optional[str] = None) -> Tuple[str, str, int]:
        """Saves incoming uploaded file to disk and returns (document_id, file_path, file_size)."""
        self.upload_dir.mkdir(parents=True, exist_ok=True)
        doc_id = custom_doc_id or str(uuid.uuid4())
        safe_filename = f"{doc_id}_{file.filename}"
        dest_path = self.upload_dir / safe_filename

        file_size = 0
        with open(dest_path, "wb") as buffer:
            while chunk := await file.read(1024 * 64):
                file_size += len(chunk)
                buffer.write(chunk)

        logger.info(f"Saved uploaded file {file.filename} ({file_size} bytes) -> {dest_path}")
        return doc_id, str(dest_path), file_size

    def process_document(
        self,
        document_id: str,
        conversation_id: str,
        filename: str,
        file_path: str,
        user_id: Optional[str] = None,
        progress_callback=None
    ) -> Dict[str, Any]:
        """
        Parses, token-chunks, generates dense+sparse embeddings, and indexes into Pinecone.
        """
        import time
        from app.core.config import settings

        if progress_callback:
            progress_callback("EXTRACTING")
        t_extract = time.perf_counter()
        logger.info(f"[WORKER] PDF extraction started: document_id={document_id} filename='{filename}'")
        try:
            pages = parse_pdf(file_path)
        except Exception as exc:
            raise ValueError(f"Corrupted or unreadable PDF '{filename}': {exc}") from exc
        if not pages:
            raise ValueError(f"No extractable text found in '{filename}'. Scanned image-only or empty PDFs cannot be indexed.")
        logger.info(
            f"[WORKER] PDF extraction completed: document_id={document_id} pages={len(pages)} "
            f"duration_ms={round((time.perf_counter() - t_extract) * 1000, 1)}"
        )

        if progress_callback:
            progress_callback("CHUNKING")
        t_chunk = time.perf_counter()
        chunks = chunk_document_pages(
            pages=pages,
            document_id=document_id,
            conversation_id=conversation_id,
            source_name=filename,
            user_id=user_id
        )
        if not chunks:
            raise ValueError(f"Document '{filename}' produced zero indexable text chunks.")
        logger.info(
            f"[WORKER] Chunking completed: document_id={document_id} chunks={len(chunks)} "
            f"duration_ms={round((time.perf_counter() - t_chunk) * 1000, 1)}"
        )

        if progress_callback:
            progress_callback("EMBEDDING")
        indexed_count = retrieval_service.index_chunks(
            chunks=chunks,
            namespace=conversation_namespace(conversation_id),
            progress_callback=progress_callback
        )

        vector_ids = [ch["chunk_id"] for ch in chunks]

        # Clean up temporary processing file now that vectors and chunks are indexed
        try:
            Path(file_path).unlink(missing_ok=True)
        except Exception as e:
            logger.warning(f"Could not remove temporary processing file {file_path}: {e}")

        return {
            "document_id": document_id,
            "filename": filename,
            "page_count": len(pages),
            "chunks_count": len(chunks),
            "indexed_count": indexed_count,
            "vector_ids": vector_ids,
            "dimension": settings.PINECONE_DENSE_DIMENSION,
            "dense_model": settings.DENSE_EMBEDDING_MODEL,
            "sparse_model": settings.SPARSE_EMBEDDING_MODEL,
            "vector_index": settings.PINECONE_INDEX_NAME,
            "sparse_index": settings.PINECONE_SPARSE_INDEX_NAME,
            "ingestion_version": settings.INGESTION_VERSION,
            "status": "ready"
        }

    def delete_document(self, document_id: str, conversation_id: str) -> None:
        """Removes vectors and cleans up physical file from upload directory."""
        retrieval_service.delete_document(
            document_id,
            namespace=conversation_namespace(conversation_id)
        )

        # Remove temporary uploaded file if exists
        for f in self.upload_dir.glob(f"{document_id}_*"):
            try:
                f.unlink(missing_ok=True)
            except Exception as e:
                logger.warning(f"Could not delete file {f}: {e}")


document_service = DocumentService()
