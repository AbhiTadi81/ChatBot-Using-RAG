from typing import List, Optional, Dict, Any
from pydantic import BaseModel, Field

class MessageSchema(BaseModel):
    role: str
    content: str

class CitationSchema(BaseModel):
    source: str
    page: int
    score: float
    snippet: str

class ChatRequest(BaseModel):
    query: str
    conversation_id: Optional[str] = None
    conversation_history: Optional[List[MessageSchema]] = []
    document_ids: Optional[List[str]] = []
    namespace: Optional[str] = None
    temperature: Optional[float] = 0.2
    top_k: Optional[int] = 5

class ChatResponse(BaseModel):
    answer: str
    citations: List[CitationSchema] = []
    sources_count: int = 0
    query: str

