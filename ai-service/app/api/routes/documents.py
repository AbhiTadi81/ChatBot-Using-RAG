from typing import Optional
from fastapi import APIRouter, UploadFile, File, Form, HTTPException
from app.services.document_service import document_service

router = APIRouter(prefix="/documents", tags=["documents"])

@router.post("/upload")
async def upload_document(
    file: UploadFile = File(...),
    document_id: Optional[str] = Form(None),
    namespace: Optional[str] = Form(None),
    user_id: Optional[str] = Form(None)
):
    if not file.filename.lower().endswith(".pdf"):
        raise HTTPException(status_code=400, detail="Only PDF files are currently supported")

    doc_id, file_path, file_size = await document_service.save_upload(file, custom_doc_id=document_id)
    try:
        result = document_service.process_document(
            document_id=doc_id,
            filename=file.filename,
            file_path=file_path,
            namespace=namespace,
            user_id=user_id
        )
    except Exception as err:
        raise HTTPException(status_code=422, detail=str(err))

    return {
        "success": True,
        "message": f"Successfully processed and indexed '{file.filename}'",
        "data": {
            "document_id": doc_id,
            "filename": file.filename,
            "file_size": file_size,
            "page_count": result["page_count"],
            "chunks_count": result["chunks_count"],
            "indexed_count": result["indexed_count"],
            "vector_ids": result["vector_ids"],
            "namespace": namespace
        }
    }

@router.delete("/{document_id}")
async def delete_document_endpoint(
    document_id: str,
    namespace: Optional[str] = None
):
    removed = document_service.delete_document(document_id, namespace=namespace)
    return {
        "success": True,
        "message": f"Successfully deleted document '{document_id}' and {removed} chunk vectors",
        "data": {
            "document_id": document_id,
            "removed_chunks": removed
        }
    }
