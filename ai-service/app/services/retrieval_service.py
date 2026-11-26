import json
from pathlib import Path
from typing import List, Dict, Any, Optional
import numpy as np
from app.core.config import settings
from app.core.logging import logger
from app.services.embedding_service import embedding_service

class RetrievalService:
    def __init__(self):
        self.pc = None
        self.index = None
        self._init_pinecone()
        self._store_file = Path(settings.UPLOAD_DIR) / "chunks_registry.json"
        self._local_chunks = self._load_local_store()

    def _init_pinecone(self):
        if settings.PINECONE_API_KEY:
            try:
                from pinecone import Pinecone
                self.pc = Pinecone(api_key=settings.PINECONE_API_KEY)
                existing = [i.name for i in self.pc.list_indexes()]
                target_index = settings.PINECONE_INDEX_NAME or "taskwell"
                if target_index in existing:
                    self.index = self.pc.Index(target_index)
                    logger.info(f"Connected to Pinecone index '{target_index}'")
                elif existing:
                    target_index = existing[0]
                    self.index = self.pc.Index(target_index)
                    logger.info(f"Connected to fallback Pinecone index '{target_index}' from {existing}")
                else:
                    logger.warning(f"No Pinecone indexes found. Existing: {existing}")
            except Exception as e:
                logger.error(f"Pinecone connection error: {e}")

    def _load_local_store(self) -> Dict[str, Dict[str, Any]]:
        if self._store_file.exists():
            try:
                with open(self._store_file, "r", encoding="utf-8") as f:
                    return json.load(f)
            except Exception as e:
                logger.error(f"Failed to read local chunks store: {e}")
        return {}

    def _save_local_store(self):
        try:
            self._store_file.parent.mkdir(parents=True, exist_ok=True)
            with open(self._store_file, "w", encoding="utf-8") as f:
                json.dump(self._local_chunks, f, ensure_ascii=False)
        except Exception as e:
            logger.error(f"Failed to persist local chunks store: {e}")

    def index_chunks(
        self,
        chunks: List[Dict[str, Any]],
        namespace: Optional[str] = None
    ) -> int:
        """
        Upserts chunks to Pinecone with real embeddings and persists in local store.
        """
        if not chunks:
            return 0

        # 1. Update local registry
        for ch in chunks:
            if namespace:
                ch["namespace"] = namespace
            self._local_chunks[ch["chunk_id"]] = ch
        self._save_local_store()

        # 2. Embed chunks with real Google Gemini embeddings (3072-dim)
        texts = [c["text"] for c in chunks]
        vectors = embedding_service.embed_documents(texts)

        # 3. Upsert to Pinecone
        if self.index:
            try:
                batch_size = 50
                for i in range(0, len(chunks), batch_size):
                    batch_chunks = chunks[i:i + batch_size]
                    batch_vectors = vectors[i:i + batch_size]

                    records = []
                    for j, ch in enumerate(batch_chunks):
                        records.append({
                            "id": ch["chunk_id"],
                            "values": batch_vectors[j],
                            "metadata": {
                                "text": ch["text"],
                                "source": ch.get("source", ""),
                                "filename": ch.get("source", ""),
                                "page": int(ch.get("page", 1)),
                                "pageNumber": int(ch.get("page", 1)),
                                "document_id": str(ch.get("document_id", "")),
                                "documentId": str(ch.get("document_id", "")),
                                "chunk_id": str(ch.get("chunk_id", "")),
                                "chunkId": str(ch.get("chunk_id", "")),
                                "namespace": namespace or ""
                            }
                        })

                    upsert_kwargs = {"vectors": records}
                    if namespace:
                        upsert_kwargs["namespace"] = namespace
                    self.index.upsert(**upsert_kwargs)
                logger.info(f"Upserted {len(chunks)} vectors to Pinecone (namespace='{namespace}')")
            except Exception as e:
                logger.error(f"Pinecone upsert failed: {e}")
                raise RuntimeError(f"Vector indexing failed: {str(e)}")

        return len(chunks)

    def search(
        self,
        query: str,
        k: int = 5,
        document_ids: Optional[List[str]] = None,
        namespace: Optional[str] = None,
        min_score: float = 0.25
    ) -> List[Dict[str, Any]]:
        """
        Retrieves top-k relevant chunks from Pinecone.
        If document_ids is specified and non-empty, restricts search to those documents.
        If document_ids is empty or None, searches all documents in the user's namespace.
        """
        query_vector = embedding_service.embed_query(query)
        results = []

        # Filter construction: only filter if specific document IDs are explicitly provided
        doc_filter = None
        if document_ids and len(document_ids) > 0:
            clean_ids = [str(d) for d in document_ids if str(d).strip()]
            if len(clean_ids) == 1:
                doc_filter = {"document_id": {"$eq": clean_ids[0]}}
            elif len(clean_ids) > 1:
                doc_filter = {"document_id": {"$in": clean_ids}}

        # 1. Query Pinecone
        if self.index:
            try:
                query_kwargs = {
                    "vector": query_vector,
                    "top_k": k * 2,
                    "include_metadata": True
                }
                if namespace:
                    query_kwargs["namespace"] = namespace
                if doc_filter:
                    query_kwargs["filter"] = doc_filter

                response = self.index.query(**query_kwargs)
                for match in response.matches:
                    score = float(match.score) if match.score is not None else 0.0
                    meta = match.metadata or {}
                    text = meta.get("text", "")
                    if text and score >= min_score:
                        results.append({
                            "chunk_id": match.id,
                            "chunkId": match.id,
                            "text": text,
                            "source": meta.get("source") or meta.get("filename") or "Document",
                            "filename": meta.get("filename") or meta.get("source") or "Document",
                            "page": int(meta.get("page") or meta.get("pageNumber") or 1),
                            "pageNumber": int(meta.get("pageNumber") or meta.get("page") or 1),
                            "document_id": meta.get("document_id") or meta.get("documentId") or "",
                            "documentId": meta.get("documentId") or meta.get("document_id") or "",
                            "score": round(score, 4)
                        })
            except Exception as e:
                logger.warning(f"Pinecone query encountered an error: {e}. Checking local cache.")

        # 2. Local fallback / supplementary search using real query embeddings if Pinecone was unreachable
        if len(results) < k and self._local_chunks:
            q_arr = np.array(query_vector, dtype=float)
            q_norm = np.linalg.norm(q_arr)
            q_unit = q_arr / (q_norm if q_norm > 0 else 1.0)

            local_candidates = []
            for c_id, ch in self._local_chunks.items():
                if namespace and ch.get("namespace") and ch.get("namespace") != namespace:
                    continue

                if document_ids and len(document_ids) > 0:
                    doc_match = (ch.get("document_id") in document_ids) or any(str(d) in str(ch.get("document_id", "")) for d in document_ids)
                    if not doc_match:
                        continue

                ch_vec = np.array(embedding_service.embed_text(ch["text"]), dtype=float)
                ch_norm = np.linalg.norm(ch_vec)
                ch_unit = ch_vec / (ch_norm if ch_norm > 0 else 1.0)
                sim = float(np.dot(q_unit, ch_unit))

                if sim >= min_score:
                    local_candidates.append({
                        "chunk_id": c_id,
                        "chunkId": c_id,
                        "text": ch["text"],
                        "source": ch.get("source", "Document"),
                        "filename": ch.get("source", "Document"),
                        "page": int(ch.get("page", 1)),
                        "pageNumber": int(ch.get("page", 1)),
                        "document_id": ch.get("document_id", ""),
                        "documentId": ch.get("document_id", ""),
                        "score": round(sim, 4)
                    })

            local_candidates.sort(key=lambda x: x["score"], reverse=True)
            existing_ids = {r["chunk_id"] for r in results}
            for lc in local_candidates:
                if lc["chunk_id"] not in existing_ids:
                    results.append(lc)
                    existing_ids.add(lc["chunk_id"])

        results.sort(key=lambda x: x["score"], reverse=True)
        return results[:k]

    def delete_document(self, document_id: str, namespace: Optional[str] = None) -> int:
        """
        Removes all chunks for document_id from Pinecone and local registry.
        """
        deleted_chunk_ids = []
        for c_id, ch in list(self._local_chunks.items()):
            if ch.get("document_id") == document_id or str(document_id) in str(ch.get("document_id", "")):
                deleted_chunk_ids.append(c_id)
                del self._local_chunks[c_id]

        if deleted_chunk_ids:
            self._save_local_store()

        if self.index and deleted_chunk_ids:
            try:
                delete_kwargs = {"ids": deleted_chunk_ids}
                if namespace:
                    delete_kwargs["namespace"] = namespace
                self.index.delete(**delete_kwargs)
                logger.info(f"Deleted {len(deleted_chunk_ids)} vectors from Pinecone for doc {document_id}")
            except Exception as e:
                logger.error(f"Pinecone delete failed: {e}")

        return len(deleted_chunk_ids)

retrieval_service = RetrievalService()
