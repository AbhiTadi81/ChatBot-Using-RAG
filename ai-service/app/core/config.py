import os
from pathlib import Path
from pydantic import ConfigDict
from pydantic_settings import BaseSettings
from dotenv import load_dotenv

# Search for .env in current directory, ai-service root, or workspace root
for env_path in [
    Path(".env"),
    Path("../.env"),
    Path(__file__).resolve().parents[2] / ".env",
]:
    if env_path.exists():
        load_dotenv(dotenv_path=env_path)

class Settings(BaseSettings):
    model_config = ConfigDict(case_sensitive=True)

    PROJECT_NAME: str = "Knowora - RAG Service"
    API_V1_STR: str = "/api/v1"
    PORT: int = int(os.getenv("PORT", "8000"))
    NODE_ENV: str = os.getenv("NODE_ENV", "development")
    ALLOWED_ORIGINS: str = os.getenv("ALLOWED_ORIGINS", "*")
    
    # Pinecone Vector Database
    PINECONE_API_KEY: str = os.getenv("PINECONE_API_KEY", "")
    PINECONE_INDEX_NAME: str = os.getenv("PINECONE_INDEX_NAME", "rag-project")
    PINECONE_DIMENSION: int = int(os.getenv("PINECONE_DIMENSION", "3072"))
    
    # LLM & Embeddings (Google Gemini)
    GOOGLE_API_KEY: str = os.getenv("GOOGLE_API_KEY", "")
    LLM_MODEL: str = os.getenv("LLM_MODEL", "models/gemini-3.8-flash")
    EMBEDDING_MODEL: str = os.getenv("EMBEDDING_MODEL", "models/gemini-embedding-001")
    
    # Security
    AI_SERVICE_SECRET: str = os.getenv("AI_SERVICE_SECRET", "")
    
    # Temporary parsing directory
    UPLOAD_DIR: str = os.getenv("UPLOAD_DIR", "uploads")

settings = Settings()
os.makedirs(settings.UPLOAD_DIR, exist_ok=True)

