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
            filename=request.filename,
            file_path=request.file_path,
            namespace=request.namespace
        )
        return IngestionResponse(
            status="completed",
            document_id=request.document_id,
            filename=request.filename,
            page_count=result["page_count"],
            chunks_count=result["chunks_count"],
            dimension=settings.PINECONE_DIMENSION
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Ingestion failed: {str(e)}")

