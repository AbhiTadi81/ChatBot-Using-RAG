from typing import Any, Optional
from pydantic import BaseModel

class StandardResponse(BaseModel):
    success: bool
    message: str
    data: Optional[Any] = None

class HealthResponse(BaseModel):
    status: str
    service: str
    version: str
    pinecone_connected: bool
    pinecone_index: str
    gemini_configured: bool

