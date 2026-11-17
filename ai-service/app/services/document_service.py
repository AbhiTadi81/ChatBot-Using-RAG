import os
import shutil
import uuid
from pathlib import Path
from typing import Tuple, Dict, Any, Optional
from fastapi import UploadFile

from app.core.config import settings
from app.core.logging import logger
from app.utils.pdf_parser import parse_pdf
from app.utils.chunking import chunk_document_pages
from app.services.retrieval_service import retrieval_service

class DocumentService:
    def __init__(self):
        self.upload_dir = Path(settings.UPLOAD_DIR)
        self.upload_dir.mkdir(parents=True, exist_ok=True)

    async def save_upload(self, file: UploadFile, custom_doc_id: Optional[str] = None) -> Tuple[str, str, int]:
        """Saves incoming uploaded file to disk and returns (document_id, file_path, file_size)."""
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
        filename: str,
        file_path: str,
        namespace: Optional[str] = None
    ) -> Dict[str, Any]:
        """
        Parses, chunks, and indexes the document into Pinecone and the local registry.
        """
        pages = parse_pdf(file_path)
        chunks = chunk_document_pages(
            pages=pages,
            document_id=document_id,
            source_name=filename
        )

        indexed_count = retrieval_service.index_chunks(
            chunks=chunks,
            namespace=namespace
        )

        return {
            "document_id": document_id,
            "filename": filename,
            "page_count": len(pages),
            "chunks_count": len(chunks),
            "indexed_count": indexed_count,
            "status": "ready"
        }

    def delete_document(self, document_id: str, namespace: Optional[str] = None) -> int:
        """Removes vectors and cleans up physical file from upload directory."""
        # Clean vectors
        removed = retrieval_service.delete_document(document_id, namespace=namespace)

        # Remove uploaded file if exists
        for f in self.upload_dir.glob(f"{document_id}_*"):
            try:
                f.unlink(missing_ok=True)
            except Exception as e:
                logger.warning(f"Could not delete file {f}: {e}")

        return removed

document_service = DocumentService()
