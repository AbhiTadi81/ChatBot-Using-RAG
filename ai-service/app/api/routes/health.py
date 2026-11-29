from fastapi import APIRouter
from app.core.config import settings
from app.services.retrieval_service import retrieval_service

router = APIRouter()

@router.get("/health")
async def health_check():
    pinecone_dense_ok = retrieval_service.index is not None
    pinecone_sparse_ok = retrieval_service.sparse_index is not None
    gemini_configured = bool(settings.GOOGLE_API_KEY)

    return {
        "status": "healthy",
        "service": "ai-rag-service",
        "version": "2.0.0",
        "pinecone_connected": pinecone_dense_ok,
        "pinecone_dense_connected": pinecone_dense_ok,
        "pinecone_sparse_connected": pinecone_sparse_ok,
        "pinecone_index": settings.PINECONE_INDEX_NAME,
        "pinecone_sparse_index": settings.PINECONE_SPARSE_INDEX_NAME,
        "dimension": settings.PINECONE_DENSE_DIMENSION,
        "dense_embedding_model": settings.DENSE_EMBEDDING_MODEL,
        "sparse_embedding_model": settings.SPARSE_EMBEDDING_MODEL,
        "reranker_model": settings.RERANKER_MODEL,
        "reranker_provider": settings.RERANKER_PROVIDER,
        "retrieval_mode": settings.RETRIEVAL_MODE,
        "gemini_configured": gemini_configured
    }

