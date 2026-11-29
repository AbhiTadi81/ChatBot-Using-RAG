import time
from typing import List, Dict, Any, Tuple, AsyncGenerator, Optional
from app.services.retrieval_service import retrieval_service
from app.services.context_builder import context_builder
from app.services.llm_service import llm_service
from app.schemas.chat import CitationSchema, ChatResponse
from app.core.conversation import conversation_namespace


class RAGService:
    async def answer_query(
        self,
        query: str,
        conversation_id: str,
        document_ids: Optional[List[str]] = None,
        top_k: int = 8,
        retrieval_mode: Optional[str] = None
    ) -> ChatResponse:
        """
        Executes complete Hybrid RAG workflow:
        1. Query preprocessing + Dense (BGE-M3) & Sparse (SPLADE++) search
        2. Reciprocal Rank Fusion (RRF) + Cross-Encoder Reranking (BGE-Reranker-v2-m3)
        3. Untrusted-evidence context construction
        4. Gemini generation + full citation metadata
        """
        t_start = time.perf_counter()
        retrieval_out = retrieval_service.search_with_metrics(
            query=query,
            k=top_k,
            document_ids=document_ids,
            namespace=conversation_namespace(conversation_id),
            mode=retrieval_mode
        )
        chunks = retrieval_out["chunks"]
        metrics = dict(retrieval_out["metrics"])

        context, citations = self._prepare_context_and_citations(chunks, max_chunks=top_k)

        gen_start = time.perf_counter()
        answer = await llm_service.generate_response(query, context)
        metrics["generation_ms"] = round((time.perf_counter() - gen_start) * 1000.0, 2)
        metrics["end_to_end_ms"] = round((time.perf_counter() - t_start) * 1000.0, 2)

        return ChatResponse(
            answer=answer,
            citations=citations,
            sources_count=len(citations),
            query=query,
            retrieval_metrics=metrics
        )

    async def stream_query(
        self,
        query: str,
        conversation_id: str,
        document_ids: Optional[List[str]] = None,
        top_k: int = 8,
        retrieval_mode: Optional[str] = None
    ) -> AsyncGenerator[Dict[str, Any], None]:
        """
        Streams Hybrid RAG tokens and citations via SSE event dicts.
        """
        retrieval_out = retrieval_service.search_with_metrics(
            query=query,
            k=top_k,
            document_ids=document_ids,
            namespace=conversation_namespace(conversation_id),
            mode=retrieval_mode
        )
        chunks = retrieval_out["chunks"]
        context, citations = self._prepare_context_and_citations(chunks, max_chunks=top_k)

        async for token in llm_service.stream_response(query, context):
            yield {"type": "token", "content": token}

        yield {
            "type": "citations",
            "citations": [c.model_dump() for c in citations]
        }

        yield {"type": "done"}

    def _prepare_context_and_citations(
        self,
        chunks: List[Dict[str, Any]],
        max_chunks: int = 8
    ) -> Tuple[str, List[CitationSchema]]:
        return context_builder.build(chunks, max_chunks=max_chunks)


rag_service = RAGService()
