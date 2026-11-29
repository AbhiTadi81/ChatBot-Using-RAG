from fastapi import APIRouter, HTTPException
from app.schemas.documents import IngestionRequest, IngestionResponse
from app.services.document_service import document_service
from app.core.config import settings

router = APIRouter(prefix="/ingestion", tags=["ingestion"])

@router.post("/process", response_model=IngestionResponse)
async def process_ingestion(request: IngestionRequest):
    try:
        result = document_service.process_document(
            document_id=request.document_id,
            conversation_id=request.conversation_id,
            filename=request.filename,
            file_path=request.file_path
        )
        return IngestionResponse(
            status="completed",
            document_id=request.document_id,
            filename=request.filename,
            page_count=result["page_count"],
            chunks_count=result["chunks_count"],
            dimension=result.get("dimension", settings.PINECONE_DENSE_DIMENSION),
            dense_model=result.get("dense_model"),
            sparse_model=result.get("sparse_model"),
            vector_index=result.get("vector_index"),
            sparse_index=result.get("sparse_index"),
            ingestion_version=result.get("ingestion_version")
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Ingestion failed: {str(e)}")

