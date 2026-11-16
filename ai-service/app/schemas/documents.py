from typing import List, Optional, Dict, Any
from pydantic import BaseModel

class DocumentMetadata(BaseModel):
    document_id: str
    filename: str
    file_size: int
    page_count: int
    chunk_count: int
    namespace: Optional[str] = None
    status: str = "ready"

class ChunkItem(BaseModel):
    chunk_id: str
    document_id: str
    page: int
    text: str

class IngestionRequest(BaseModel):
    document_id: str
    filename: str
    file_path: str
    namespace: Optional[str] = None

class IngestionResponse(BaseModel):
    status: str
    document_id: str
    filename: str
    page_count: int
    chunks_count: int
    dimension: int

