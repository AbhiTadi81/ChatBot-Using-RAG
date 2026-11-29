from typing import List, Dict, Any, Tuple
from app.schemas.chat import CitationSchema


class ContextBuilder:
    def build(
        self,
        chunks: List[Dict[str, Any]],
        max_chunks: int = 8,
        max_total_chars: int = 24000
    ) -> Tuple[str, List[CitationSchema]]:
        """
        Builds untrusted-evidence prompt context and verified CitationSchema records
        from retrieved / reranked chunks without exceeding safe prompt limits.
        """
        citations: List[CitationSchema] = []
        context_blocks: List[str] = []
        total_chars = 0

        for ch in chunks[:max_chunks]:
            text = (ch.get("text") or ch.get("chunk_text") or "").strip()
            if not text:
                continue

            if total_chars + len(text) > max_total_chars and context_blocks:
                break

            source = ch.get("filename") or ch.get("source") or "Document"
            page = int(ch.get("page_number") or ch.get("pageNumber") or ch.get("page") or 1)
            section_heading = (ch.get("section_heading") or "").strip() or None
            document_id = str(ch.get("document_id") or ch.get("documentId") or "")
            chunk_id = str(ch.get("chunk_id") or ch.get("chunkId") or "")

            rerank_score = ch.get("rerank_score")
            rrf_score = ch.get("rrf_score")
            dense_score = ch.get("dense_score")
            sparse_score = ch.get("sparse_score")
            primary_score = (
                float(rerank_score)
                if rerank_score is not None
                else float(rrf_score if rrf_score is not None else ch.get("score", 0.0))
            )

            header_parts = [f"Document: {source}", f"Page: {page}"]
            if section_heading:
                header_parts.append(f"Section: {section_heading}")
            if chunk_id:
                header_parts.append(f"Chunk: {chunk_id}")

            block = f"[{' | '.join(header_parts)}]\n{text}"
            context_blocks.append(block)
            total_chars += len(text)

            snippet = (text[:250] + "...") if len(text) > 250 else text
            citations.append(
                CitationSchema(
                    source=source,
                    filename=source,
                    page=page,
                    page_number=page,
                    score=round(primary_score, 4),
                    rerank_score=round(float(rerank_score), 4) if rerank_score is not None else None,
                    rrf_score=round(float(rrf_score), 6) if rrf_score is not None else None,
                    dense_score=round(float(dense_score), 4) if dense_score is not None else None,
                    sparse_score=round(float(sparse_score), 4) if sparse_score is not None else None,
                    retrieval_sources=list(ch.get("retrieval_sources") or []),
                    section_heading=section_heading,
                    snippet=snippet,
                    document_id=document_id,
                    chunk_id=chunk_id
                )
            )

        context = "\n\n---\n\n".join(context_blocks)
        return context, citations


context_builder = ContextBuilder()
