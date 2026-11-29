import os
from pathlib import Path
from typing import Optional
from pydantic import ConfigDict, model_validator
from pydantic_settings import BaseSettings
from dotenv import load_dotenv

# Prevent hf-xet download deadlocks on Windows/restricted networks and noisy cache warnings
os.environ.setdefault("HF_HUB_DISABLE_XET", "1")
os.environ.setdefault("HF_HUB_DISABLE_SYMLINKS_WARNING", "1")

# Search for service-specific .env first, then repository root .env cleanly
for env_path in [
    Path(__file__).resolve().parents[2] / ".env",
    Path(__file__).resolve().parents[3] / ".env",
]:
    if env_path.exists():
        load_dotenv(dotenv_path=env_path)


class Settings(BaseSettings):
    model_config = ConfigDict(case_sensitive=True)

    PROJECT_NAME: str = "Knowora - Hybrid RAG Service"
    API_V1_STR: str = "/api/v1"
    AI_SERVICE_PORT: Optional[int] = None
    PORT: int = 8000

    @model_validator(mode="after")
    def _resolve_service_port(self):
        if self.AI_SERVICE_PORT and not os.getenv("RENDER"):
            self.PORT = int(self.AI_SERVICE_PORT)
        return self
    NODE_ENV: str = os.getenv("NODE_ENV", "development")
    ALLOWED_ORIGINS: str = os.getenv("ALLOWED_ORIGINS", "*")

    # Pinecone Vector Database (Dual Serverless Hybrid Setup + Legacy Preservation)
    PINECONE_API_KEY: str = os.getenv("PINECONE_API_KEY", "")
    PINECONE_REGION: str = os.getenv("PINECONE_REGION", "us-east-1")
    PINECONE_INDEX_NAME: str = os.getenv("PINECONE_INDEX_NAME", "knowora-hybrid-dense")
    PINECONE_SPARSE_INDEX_NAME: str = os.getenv("PINECONE_SPARSE_INDEX_NAME", "knowora-hybrid-sparse")
    PINECONE_DENSE_DIMENSION: int = int(
        os.getenv("PINECONE_DENSE_DIMENSION", os.getenv("PINECONE_DIMENSION", "1024"))
    )
    PINECONE_DIMENSION: int = PINECONE_DENSE_DIMENSION
    PINECONE_METRIC: str = os.getenv("PINECONE_METRIC", "cosine")

    # Hybrid RAG Models
    DENSE_EMBEDDING_MODEL: str = os.getenv("DENSE_EMBEDDING_MODEL", "BAAI/bge-m3")
    SPARSE_EMBEDDING_MODEL: str = os.getenv("SPARSE_EMBEDDING_MODEL", "prithivida/Splade_PP_en_v1")
    RERANKER_MODEL: str = os.getenv("RERANKER_MODEL", "BAAI/bge-reranker-v2-m3")
    RERANKER_PROVIDER: str = os.getenv("RERANKER_PROVIDER", "local")  # 'local' | 'pinecone'
    EMBEDDING_MODEL: str = DENSE_EMBEDDING_MODEL

    # Runtime Compute & Chunking Configuration
    TORCH_DEVICE: str = os.getenv("TORCH_DEVICE", "auto")  # 'auto' | 'cpu' | 'cuda'
    CHUNK_SIZE_TOKENS: int = int(os.getenv("CHUNK_SIZE_TOKENS", "600"))
    CHUNK_OVERLAP_TOKENS: int = int(os.getenv("CHUNK_OVERLAP_TOKENS", "100"))

    # Hybrid Retrieval & Reranking Tuning
    RETRIEVAL_MODE: str = os.getenv("RETRIEVAL_MODE", "hybrid")
    RAG_DENSE_TOP_K: int = int(os.getenv("RAG_DENSE_TOP_K", "30"))
    RAG_SPARSE_TOP_K: int = int(os.getenv("RAG_SPARSE_TOP_K", "30"))
    RAG_RRF_K: int = int(os.getenv("RAG_RRF_K", "60"))
    RAG_RERANK_CANDIDATES: int = int(os.getenv("RAG_RERANK_CANDIDATES", "25"))
    RAG_RERANK_TOP_K: int = int(os.getenv("RAG_RERANK_TOP_K", "8"))
    RAG_RERANK_MIN_SCORE: float = float(os.getenv("RAG_RERANK_MIN_SCORE", "0.0"))
    RAG_RERANK_TIMEOUT_SECONDS: float = float(os.getenv("RAG_RERANK_TIMEOUT_SECONDS", "20.0"))
    INGESTION_VERSION: int = int(os.getenv("INGESTION_VERSION", "2"))

    # LLM Generation (Google Gemini)
    GOOGLE_API_KEY: str = os.getenv("GOOGLE_API_KEY", "")
    LLM_MODEL: str = os.getenv("LLM_MODEL", "models/gemini-3.5-flash-lite")

    # Security
    AI_SERVICE_SECRET: str = os.getenv("AI_SERVICE_SECRET", "")

    # Temporary parsing directory
    UPLOAD_DIR: str = os.getenv("UPLOAD_DIR", "uploads")


def validate_runtime_config() -> list[str]:
    errors: list[str] = []
    if not settings.PINECONE_API_KEY:
        errors.append("PINECONE_API_KEY is missing.")
    if not settings.GOOGLE_API_KEY:
        errors.append("GOOGLE_API_KEY is missing.")
    if settings.NODE_ENV == "production" and not settings.AI_SERVICE_SECRET:
        errors.append("AI_SERVICE_SECRET is required in production.")
    return errors


settings = Settings()
