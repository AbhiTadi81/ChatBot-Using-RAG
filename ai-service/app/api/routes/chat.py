import json
from fastapi import APIRouter, HTTPException
from fastapi.responses import StreamingResponse
from app.schemas.chat import ChatRequest, ChatResponse
from app.services.rag_service import rag_service
from app.core.logging import logger

router = APIRouter(tags=["chat"])

@router.post("/chat", response_model=ChatResponse)
async def chat_endpoint(request: ChatRequest):
    try:
        response = await rag_service.answer_query(
            query=request.query,
            conversation_id=request.conversation_id,
            document_ids=request.document_ids,
            top_k=request.top_k or 8,
            retrieval_mode=request.retrieval_mode
        )
        return response
    except Exception as e:
        logger.error(f"Error in chat endpoint: {e}")
        raise HTTPException(status_code=500, detail=str(e))

@router.post("/chat/stream")
async def chat_stream_endpoint(request: ChatRequest):
    """
    Server-Sent Events (SSE) streaming endpoint for real-time AI generation.
    Emits data formatted as JSON lines:
      data: {"type": "token", "content": "..."}
      data: {"type": "citations", "citations": [...]}
      data: {"type": "done"}
    """
    async def event_generator():
        try:
            async for event in rag_service.stream_query(
                query=request.query,
                conversation_id=request.conversation_id,
                document_ids=request.document_ids,
                top_k=request.top_k or 8,
                retrieval_mode=request.retrieval_mode
            ):
                payload = json.dumps(event)
                yield f"data: {payload}\n\n"
        except Exception as e:
            logger.error(f"Error during stream generation: {e}")
            err_payload = json.dumps({"type": "error", "message": str(e)})
            yield f"data: {err_payload}\n\n"

    return StreamingResponse(
        event_generator(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "Connection": "keep-alive",
            "X-Accel-Buffering": "no"
        }
    )

