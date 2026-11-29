from typing import Optional
from fastapi import APIRouter, UploadFile, File, Form, HTTPException
from app.services.document_service import document_service

router = APIRouter(prefix="/documents", tags=["documents"])

@router.post("/upload")
async def upload_document(
    file: UploadFile = File(...),
    document_id: Optional[str] = Form(None),
    conversation_id: str = Form(...),
    user_id: Optional[str] = Form(None)
):
    if not file.filename.lower().endswith(".pdf"):
        raise HTTPException(status_code=400, detail="Only PDF files are currently supported")

    doc_id, file_path, file_size = await document_service.save_upload(file, custom_doc_id=document_id)
    try:
        result = document_service.process_document(
            document_id=doc_id,
            conversation_id=conversation_id,
            filename=file.filename,
            file_path=file_path,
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
            "dimension": result.get("dimension"),
            "dense_model": result.get("dense_model"),
            "sparse_model": result.get("sparse_model"),
            "vector_index": result.get("vector_index"),
            "sparse_index": result.get("sparse_index"),
            "ingestion_version": result.get("ingestion_version"),
            "conversation_id": conversation_id
        }
    }

@router.delete("/{document_id}")
async def delete_document_endpoint(
    document_id: str,
    conversation_id: str
):
    document_service.delete_document(document_id, conversation_id=conversation_id)
    return {
        "success": True,
        "message": f"Successfully deleted document '{document_id}' and its vectors",
        "data": {
            "document_id": document_id
        }
    }
