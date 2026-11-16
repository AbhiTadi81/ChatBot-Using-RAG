from fastapi import APIRouter
from app.core.config import settings
from app.services.retrieval_service import retrieval_service

router = APIRouter()

@router.get("/health")
async def health_check():
    pinecone_ok = retrieval_service.index is not None
    gemini_configured = bool(settings.GOOGLE_API_KEY)

    return {
        "status": "healthy",
        "service": "ai-rag-service",
        "version": "1.0.0",
        "pinecone_connected": pinecone_ok,
        "pinecone_index": settings.PINECONE_INDEX_NAME,
        "dimension": settings.PINECONE_DIMENSION,
        "gemini_configured": gemini_configured
    }

