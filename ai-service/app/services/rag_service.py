from typing import List, Dict, Any, Tuple, AsyncGenerator
from app.services.retrieval_service import retrieval_service
from app.services.llm_service import llm_service
from app.schemas.chat import CitationSchema, ChatResponse
from app.core.conversation import conversation_namespace

class RAGService:
    async def answer_query(
        self,
        query: str,
        conversation_id: str,
        document_ids: List[str] = None,
        top_k: int = 5
    ) -> ChatResponse:
        """
        Executes complete RAG workflow:
        1. Retrieval of top chunks from Pinecone
        2. Context construction
        3. Real LLM generation
        4. Citation compilation
        """
        chunks = retrieval_service.search(
            query=query,
            k=top_k,
            document_ids=document_ids,
            namespace=conversation_namespace(conversation_id)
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
        conversation_id: str,
        document_ids: List[str] = None,
        top_k: int = 5
    ) -> AsyncGenerator[Dict[str, Any], None]:
        """
        Streams RAG tokens and citations via event dicts.
        """
        chunks = retrieval_service.search(
            query=query,
            k=top_k,
            document_ids=document_ids,
            namespace=conversation_namespace(conversation_id)
        )

        context, citations = self._prepare_context_and_citations(chunks)

        # 1. Stream token by token from real LLM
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
        Constructs context blocks and structured citations from retrieved chunks.
        """
        citations: List[CitationSchema] = []
        context_blocks: List[str] = []

        for ch in chunks[:8]:
            text = ch.get("text", "").strip()
            if not text:
                continue

            source = ch.get("source") or ch.get("filename") or "Document"
            page = int(ch.get("page") or ch.get("pageNumber") or 1)
            score = round(float(ch.get("score", 0.0)), 4)
            document_id = str(ch.get("document_id") or ch.get("documentId") or "")
            chunk_id = str(ch.get("chunk_id") or ch.get("chunkId") or "")

            context_blocks.append(
                f"[Document: {source} | Page: {page} | Chunk: {chunk_id}]\n{text}"
            )

            snippet = (text[:250] + "...") if len(text) > 250 else text
            citations.append(CitationSchema(
                source=source,
                filename=source,
                page=page,
                page_number=page,
                score=score,
                snippet=snippet,
                document_id=document_id,
                chunk_id=chunk_id
            ))

        context = "\n\n---\n\n".join(context_blocks)
        return context, citations

rag_service = RAGService()
