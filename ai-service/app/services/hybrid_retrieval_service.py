import math
import re
import time
from typing import List, Dict, Any, Optional
from rank_bm25 import BM25Okapi

from app.core.config import settings
from app.core.conversation import conversation_namespace
from app.core.logging import logger
from app.services.dense_embedding_service import dense_embedding_service
from app.services.sparse_embedding_service import sparse_embedding_service
from app.services.fusion_service import reciprocal_rank_fusion
from app.services.reranker_service import reranker_service
from app.services.query_preprocessor import normalize_query

# Exported for test compatibility when mocking dense embedder at retrieval module boundary
embedding_service = dense_embedding_service

_TOKEN_SPLIT_RE = re.compile(r"[A-Za-z0-9_]+")


def _tokenize_bm25(text: str) -> List[str]:
    return [t.lower() for t in _TOKEN_SPLIT_RE.findall(text or "")]


def _meta_to_chunk(chunk_id: str, meta: Dict[str, Any], score: float) -> Dict[str, Any]:
    text = meta.get("chunk_text") or meta.get("text") or ""
    filename = meta.get("filename") or meta.get("source") or "Document"
    page = int(meta.get("page_number") or meta.get("pageNumber") or meta.get("page") or 1)
    doc_id = str(meta.get("document_id") or "")
    return {
        "chunk_id": str(meta.get("chunk_id") or chunk_id),
        "chunkId": str(meta.get("chunk_id") or chunk_id),
        "text": text,
        "chunk_text": text,
        "source": filename,
        "filename": filename,
        "page": page,
        "page_number": page,
        "pageNumber": page,
        "document_id": doc_id,
        "documentId": doc_id,
        "section_heading": meta.get("section_heading") or "",
        "score": round(float(score), 6)
    }


def _score_bm25_candidates(query: str, chunks: List[Dict[str, Any]], k: int) -> List[Dict[str, Any]]:
    if not chunks:
        return []
    tokenized_corpus = [_tokenize_bm25(c.get("text") or c.get("chunk_text") or "") for c in chunks]
    tokenized_query = _tokenize_bm25(query)
    if not tokenized_query or not any(tokenized_corpus):
        return []

    bm25 = BM25Okapi(tokenized_corpus)
    raw_scores = bm25.get_scores(tokenized_query)
    scored: List[Dict[str, Any]] = []
    for chunk, raw in zip(chunks, raw_scores):
        val = float(raw)
        if math.isfinite(val) and val > 0.0:
            item = dict(chunk)
            item["score"] = round(val, 6)
            scored.append(item)

    scored.sort(key=lambda x: float(x["score"]), reverse=True)
    return scored[:k]


class HybridRetrievalService:
    def __init__(self):
        self.pc = None
        self.index = None
        self.sparse_index = None
        self._init_pinecone()

    def _init_pinecone(self):
        if not settings.PINECONE_API_KEY:
            logger.warning("PINECONE_API_KEY is not configured; Pinecone retrieval is disabled.")
            return

        try:
            from pinecone import Pinecone

            self.pc = Pinecone(api_key=settings.PINECONE_API_KEY)
            dense_desc = self.pc.describe_index(settings.PINECONE_INDEX_NAME)
            index_dimension = int(dense_desc.dimension)
            if index_dimension != settings.PINECONE_DENSE_DIMENSION:
                raise ValueError(
                    f"Pinecone dense index '{settings.PINECONE_INDEX_NAME}' has dimension "
                    f"{index_dimension}; configured dimension is {settings.PINECONE_DENSE_DIMENSION}."
                )
            self.index = self.pc.Index(settings.PINECONE_INDEX_NAME)
            logger.info(
                f"Connected to Pinecone dense index '{settings.PINECONE_INDEX_NAME}' "
                f"(dim={index_dimension}, metric={getattr(dense_desc, 'metric', None)})"
            )

            sparse_name = settings.PINECONE_SPARSE_INDEX_NAME
            if sparse_name and sparse_name != settings.PINECONE_INDEX_NAME:
                sparse_desc = self.pc.describe_index(sparse_name)
                self.sparse_index = self.pc.Index(sparse_name)
                logger.info(
                    f"Connected to Pinecone sparse index '{sparse_name}' "
                    f"(vector_type={getattr(sparse_desc, 'vector_type', None)}, metric={getattr(sparse_desc, 'metric', None)})"
                )
        except Exception as e:
            logger.error(f"Pinecone initialization error: {e}")

    def index_chunks(
        self,
        chunks: List[Dict[str, Any]],
        namespace: Optional[str] = None,
        progress_callback=None
    ) -> int:
        """
        Generates BGE-M3 dense vectors and SPLADE++ sparse vectors, then upserts both
        to Pinecone inside the conversation-scoped namespace.
        """
        if not chunks:
            return 0
        if not namespace or not namespace.startswith("conversation_"):
            raise ValueError("Vector indexing requires a conversation-scoped namespace.")
        conversation_id = namespace.removeprefix("conversation_")
        if conversation_namespace(conversation_id) != namespace:
            raise ValueError("Invalid conversation-scoped namespace.")
        if any(str(chunk.get("conversation_id", "")) != conversation_id for chunk in chunks):
            raise ValueError("All indexed chunks must belong to the namespace conversation.")
        if not self.index:
            raise RuntimeError("Pinecone dense index is unavailable; vector indexing cannot proceed.")
        if settings.PINECONE_SPARSE_INDEX_NAME and not self.sparse_index:
            raise RuntimeError("Pinecone sparse index is unavailable; hybrid indexing cannot proceed.")

        texts = [c["text"] for c in chunks]
        t_dense = time.perf_counter()
        dense_vectors = embedding_service.embed_documents(texts)
        logger.info(
            f"[WORKER] Dense embeddings generated: vectors={len(dense_vectors)} "
            f"duration_ms={round((time.perf_counter() - t_dense) * 1000, 1)}"
        )
        t_sparse = time.perf_counter()
        sparse_vectors = sparse_embedding_service.embed_documents(texts)
        logger.info(
            f"[WORKER] Sparse embeddings generated: vectors={len(sparse_vectors)} "
            f"duration_ms={round((time.perf_counter() - t_sparse) * 1000, 1)}"
        )

        if progress_callback:
            progress_callback("INDEXING")

        try:
            batch_size = 50
            for i in range(0, len(chunks), batch_size):
                batch_chunks = chunks[i:i + batch_size]
                batch_dense = dense_vectors[i:i + batch_size]
                batch_sparse = sparse_vectors[i:i + batch_size]

                dense_records = []
                sparse_records = []
                for j, ch in enumerate(batch_chunks):
                    metadata = {
                        "user_id": str(ch.get("user_id", "")),
                        "conversation_id": str(ch.get("conversation_id", "")),
                        "document_id": str(ch.get("document_id", "")),
                        "chunk_id": str(ch.get("chunk_id", "")),
                        "filename": ch.get("filename") or ch.get("source", ""),
                        "source": ch.get("filename") or ch.get("source", ""),
                        "page": int(ch.get("page_number") or ch.get("page") or 1),
                        "page_number": int(ch.get("page_number") or ch.get("page") or 1),
                        "section_heading": str(ch.get("section_heading", ""))[:200],
                        "chunk_text": ch["text"],
                        "embedding_model": settings.DENSE_EMBEDDING_MODEL,
                        "sparse_model": settings.SPARSE_EMBEDDING_MODEL
                    }
                    dense_records.append({
                        "id": ch["chunk_id"],
                        "values": batch_dense[j],
                        "metadata": metadata
                    })
                    sparse_records.append({
                        "id": ch["chunk_id"],
                        "sparse_values": batch_sparse[j],
                        "metadata": metadata
                    })

                self.index.upsert(vectors=dense_records, namespace=namespace)
                if self.sparse_index:
                    self.sparse_index.upsert(vectors=sparse_records, namespace=namespace)

            logger.info(
                f"[WORKER] Pinecone indexing completed: pairs={len(chunks)} namespace='{namespace}'"
            )
        except Exception as e:
            logger.error(f"Pinecone upsert failed: {e}")
            raise RuntimeError(f"Vector indexing failed: {str(e)}") from e

        return len(chunks)

    def _query_pinecone_dense(
        self,
        query: str,
        namespace: str,
        conversation_id: str,
        clean_ids: set[str],
        top_k: int
    ) -> List[Dict[str, Any]]:
        if not self.index:
            raise RuntimeError("Pinecone dense index is unavailable; retrieval cannot proceed.")

        query_vector = embedding_service.embed_query(query)
        filters = [
            {"conversation_id": {"$eq": conversation_id}},
            {"document_id": {"$in": sorted(clean_ids)}}
        ]
        response = self.index.query(
            vector=query_vector,
            top_k=top_k,
            namespace=namespace,
            filter={"$and": filters},
            include_metadata=True
        )
        results: List[Dict[str, Any]] = []
        for match in response.matches:
            meta = match.metadata or {}
            if (
                str(meta.get("conversation_id", "")) != conversation_id
                or str(meta.get("document_id", "")) not in clean_ids
            ):
                continue
            chunk = _meta_to_chunk(match.id, meta, float(match.score or 0.0))
            if chunk["text"]:
                results.append(chunk)
        results.sort(key=lambda x: float(x["score"]), reverse=True)
        return results

    def _query_pinecone_sparse(
        self,
        query: str,
        namespace: str,
        conversation_id: str,
        clean_ids: set[str],
        top_k: int
    ) -> List[Dict[str, Any]]:
        if not self.sparse_index:
            return []

        sparse_query = sparse_embedding_service.embed_query(query)
        filters = [
            {"conversation_id": {"$eq": conversation_id}},
            {"document_id": {"$in": sorted(clean_ids)}}
        ]
        response = self.sparse_index.query(
            sparse_vector=sparse_query,
            top_k=top_k,
            namespace=namespace,
            filter={"$and": filters},
            include_metadata=True
        )
        results: List[Dict[str, Any]] = []
        for match in response.matches:
            meta = match.metadata or {}
            if (
                str(meta.get("conversation_id", "")) != conversation_id
                or str(meta.get("document_id", "")) not in clean_ids
            ):
                continue
            chunk = _meta_to_chunk(match.id, meta, float(match.score or 0.0))
            if chunk["text"]:
                results.append(chunk)
        results.sort(key=lambda x: float(x["score"]), reverse=True)
        return results

    def search_with_metrics(
        self,
        query: str,
        k: Optional[int] = None,
        document_ids: Optional[List[str]] = None,
        namespace: Optional[str] = None,
        mode: Optional[str] = None,
        bm25_corpus: Optional[List[Dict[str, Any]]] = None
    ) -> Dict[str, Any]:
        """
        Executes configurable Hybrid RAG retrieval inside the conversation namespace:
        modes: 'hybrid' (Dense+SPLADE+RRF+Rerank), 'hybrid_no_rerank', 'dense', 'sparse', 'bm25', 'dense_bm25'.
        """
        if not namespace or not namespace.startswith("conversation_"):
            raise ValueError("Vector retrieval requires a conversation-scoped namespace.")
        if not document_ids:
            return {"chunks": [], "metrics": {"retrieval_ms": 0.0, "rerank_ms": 0.0, "total_ms": 0.0}}

        conversation_id = namespace.removeprefix("conversation_")
        if conversation_namespace(conversation_id) != namespace:
            raise ValueError("Invalid conversation-scoped namespace.")
        clean_ids = {str(d) for d in document_ids if str(d).strip()}
        if not clean_ids:
            return {"chunks": [], "metrics": {"retrieval_ms": 0.0, "rerank_ms": 0.0, "total_ms": 0.0}}

        cleaned_query = normalize_query(query)
        if not cleaned_query:
            return {"chunks": [], "metrics": {"retrieval_ms": 0.0, "rerank_ms": 0.0, "total_ms": 0.0}}

        active_mode = (mode or settings.RETRIEVAL_MODE or "hybrid").lower().strip()
        final_k = k if k is not None else settings.RAG_RERANK_TOP_K
        dense_k = max(settings.RAG_DENSE_TOP_K, final_k)
        sparse_k = max(settings.RAG_SPARSE_TOP_K, final_k)

        t_start = time.perf_counter()
        dense_hits: List[Dict[str, Any]] = []
        sparse_hits: List[Dict[str, Any]] = []
        bm25_hits: List[Dict[str, Any]] = []

        if active_mode in ("hybrid", "hybrid_no_rerank", "dense", "dense_bm25"):
            dense_hits = self._query_pinecone_dense(
                cleaned_query, namespace, conversation_id, clean_ids, dense_k
            )

        if active_mode in ("hybrid", "hybrid_no_rerank", "sparse") and self.sparse_index is not None:
            sparse_hits = self._query_pinecone_sparse(
                cleaned_query, namespace, conversation_id, clean_ids, sparse_k
            )

        if active_mode in ("bm25", "dense_bm25"):
            corpus = bm25_corpus if bm25_corpus is not None else dense_hits
            filtered_corpus = [
                c for c in corpus if str(c.get("document_id") or "") in clean_ids
            ]
            bm25_hits = _score_bm25_candidates(cleaned_query, filtered_corpus, sparse_k)

        t_retrieval = (time.perf_counter() - t_start) * 1000.0
        t_rerank = 0.0

        if active_mode == "dense":
            final_chunks = [
                {**item, "retrieval_sources": ["dense"], "dense_score": item["score"]}
                for item in dense_hits[:final_k]
            ]
        elif active_mode == "sparse":
            final_chunks = [
                {**item, "retrieval_sources": ["sparse"], "sparse_score": item["score"]}
                for item in sparse_hits[:final_k]
            ]
        elif active_mode == "bm25":
            final_chunks = [
                {**item, "retrieval_sources": ["bm25"], "sparse_score": item["score"]}
                for item in bm25_hits[:final_k]
            ]
        elif active_mode == "dense_bm25":
            final_chunks = reciprocal_rank_fusion(
                {"dense": dense_hits, "bm25": bm25_hits},
                k=settings.RAG_RRF_K,
                max_candidates=final_k
            )
        elif active_mode == "hybrid_no_rerank":
            ranked_lists = {"dense": dense_hits}
            if sparse_hits:
                ranked_lists["sparse"] = sparse_hits
            final_chunks = reciprocal_rank_fusion(
                ranked_lists,
                k=settings.RAG_RRF_K,
                max_candidates=final_k
            )
        else:
            ranked_lists = {"dense": dense_hits}
            if sparse_hits:
                ranked_lists["sparse"] = sparse_hits
            fused_candidates = reciprocal_rank_fusion(
                ranked_lists,
                k=settings.RAG_RRF_K,
                max_candidates=settings.RAG_RERANK_CANDIDATES
            )
            if fused_candidates and (self.sparse_index is not None or active_mode == "hybrid"):
                r_start = time.perf_counter()
                final_chunks = reranker_service.rerank(
                    cleaned_query,
                    fused_candidates,
                    top_k=final_k
                )
                t_rerank = (time.perf_counter() - r_start) * 1000.0
            else:
                final_chunks = fused_candidates[:final_k]

        total_ms = (time.perf_counter() - t_start) * 1000.0
        return {
            "chunks": final_chunks,
            "metrics": {
                "mode": active_mode,
                "dense_candidates": len(dense_hits),
                "sparse_candidates": len(sparse_hits),
                "bm25_candidates": len(bm25_hits),
                "retrieval_ms": round(t_retrieval, 2),
                "rerank_ms": round(t_rerank, 2),
                "total_ms": round(total_ms, 2)
            }
        }

    def search(
        self,
        query: str,
        k: Optional[int] = None,
        document_ids: Optional[List[str]] = None,
        namespace: Optional[str] = None,
        mode: Optional[str] = None
    ) -> List[Dict[str, Any]]:
        result = self.search_with_metrics(
            query=query,
            k=k,
            document_ids=document_ids,
            namespace=namespace,
            mode=mode
        )
        return result["chunks"]

    def delete_document(self, document_id: str, namespace: Optional[str] = None) -> None:
        if not namespace or not namespace.startswith("conversation_"):
            raise ValueError("Vector deletion requires a conversation-scoped namespace.")
        conversation_id = namespace.removeprefix("conversation_")
        if conversation_namespace(conversation_id) != namespace:
            raise ValueError("Invalid conversation-scoped namespace.")
        if not self.index:
            raise RuntimeError("Pinecone is unavailable; vector deletion cannot proceed.")

        self.index.delete(namespace=namespace, filter={"document_id": {"$eq": document_id}})
        if self.sparse_index:
            self.sparse_index.delete(namespace=namespace, filter={"document_id": {"$eq": document_id}})

    def delete_conversation(self, namespace: str) -> None:
        if not namespace or not namespace.startswith("conversation_"):
            raise ValueError("Conversation cleanup requires a conversation-scoped namespace.")
        conversation_id = namespace.removeprefix("conversation_")
        if conversation_namespace(conversation_id) != namespace:
            raise ValueError("Invalid conversation-scoped namespace.")
        if not self.index:
            raise RuntimeError("Pinecone is unavailable; conversation cleanup cannot proceed.")

        for target_index in (self.index, self.sparse_index):
            if not target_index:
                continue
            try:
                target_index.delete(delete_all=True, namespace=namespace)
            except Exception as exc:
                # Deleting an empty or already-deleted namespace is idempotent
                if "not found" not in str(exc).lower() and "404" not in str(exc):
                    raise


hybrid_retrieval_service = HybridRetrievalService()
