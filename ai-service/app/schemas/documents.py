from typing import Optional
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
    conversation_id: str
    filename: str
    file_path: str


class IngestionResponse(BaseModel):
    status: str
    document_id: str
    filename: str
    page_count: int
    chunks_count: int
    dimension: int
    dense_model: Optional[str] = None
    sparse_model: Optional[str] = None
    vector_index: Optional[str] = None
    sparse_index: Optional[str] = None
    ingestion_version: Optional[int] = None
