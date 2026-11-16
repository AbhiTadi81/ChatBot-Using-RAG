from typing import List, Dict, Any, Tuple, AsyncGenerator
from app.services.retrieval_service import retrieval_service
from app.services.llm_service import llm_service
from app.schemas.chat import CitationSchema, ChatResponse
from app.core.logging import logger

class RAGService:
    async def answer_query(
        self,
        query: str,
        document_ids: List[str] = None,
        namespace: str = None,
        top_k: int = 5
    ) -> ChatResponse:
        """
        Executes complete RAG workflow:
        1. Retrieval of top chunks
        2. Context construction
        3. LLM generation
        4. Citation compilation
        """
        chunks = retrieval_service.search(
            query=query,
            k=top_k,
            document_ids=document_ids,
            namespace=namespace
        )

        context, citations = self._prepare_context_and_citations(chunks)
        answer = await llm_service.generate_response(query, context)

        return ChatResponse(
            answer=answer,
            citations=citations,
            sources_count=len(citations),
            query=query
        )

    async def stream_query(
        self,
        query: str,
        document_ids: List[str] = None,
        namespace: str = None,
        top_k: int = 5
    ) -> AsyncGenerator[Dict[str, Any], None]:
        """
        Streams RAG tokens and citations via event dicts.
        """
        chunks = retrieval_service.search(
            query=query,
            k=top_k,
            document_ids=document_ids,
            namespace=namespace
        )

        context, citations = self._prepare_context_and_citations(chunks)

        # 1. Stream token by token
        async for token in llm_service.stream_response(query, context):
            yield {"type": "token", "content": token}

        # 2. Yield citations event
        yield {
            "type": "citations",
            "citations": [c.model_dump() for c in citations]
        }

        # 3. Yield done event
        yield {"type": "done"}

    def _prepare_context_and_citations(
        self,
        chunks: List[Dict[str, Any]]
    ) -> Tuple[str, List[CitationSchema]]:
        """
        Matches gemini_geminiBot.py context formatting and constructs citations.
        """
        citations: List[CitationSchema] = []
        context_texts: List[str] = []

        for ch in chunks[:8]:
            text = ch["text"]
            context_texts.append(text)
            snippet = text[:200] + "..." if len(text) > 200 else text
            citations.append(CitationSchema(
                source=ch.get("source", "Document"),
                page=int(ch.get("page", 1)),
                score=float(ch.get("score", 0.0)),
                snippet=snippet
            ))

        context = "\n\n".join(context_texts)
        return context, citations

rag_service = RAGService()

