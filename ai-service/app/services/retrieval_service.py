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
                if settings.PINECONE_INDEX_NAME in existing:
                    self.index = self.pc.Index(settings.PINECONE_INDEX_NAME)
                    logger.info(f"Connected to Pinecone index '{settings.PINECONE_INDEX_NAME}'")
                else:
                    logger.warning(f"Pinecone index '{settings.PINECONE_INDEX_NAME}' not found in {existing}")
            except Exception as e:
                logger.warning(f"Pinecone connection error: {e}")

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
        Upserts chunks to Pinecone and persists in the local chunk registry.
        """
        if not chunks:
            return 0

        # 1. Update local registry with namespace tracking
        for ch in chunks:
            if namespace:
                ch["namespace"] = namespace
            self._local_chunks[ch["chunk_id"]] = ch
        self._save_local_store()

        # 2. Embed chunks
        texts = [c["text"] for c in chunks]
        vectors = embedding_service.embed_documents(texts)

        # 3. Upsert to Pinecone if index is ready
        if self.index:
            try:
                batch_size = 32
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
                                "page": int(ch.get("page", 1)),
                                "document_id": ch.get("document_id", ""),
                                "namespace": namespace or ""
                            }
                        })
                    
                    upsert_kwargs = {"vectors": records}
                    if namespace:
                        upsert_kwargs["namespace"] = namespace
                    self.index.upsert(**upsert_kwargs)
                logger.info(f"Upserted {len(chunks)} vectors to Pinecone")
            except Exception as e:
                logger.error(f"Pinecone upsert failed: {e}")

        return len(chunks)

    def search(
        self,
        query: str,
        k: int = 5,
        document_ids: Optional[List[str]] = None,
        namespace: Optional[str] = None,
        min_score: float = 0.2
    ) -> List[Dict[str, Any]]:
        """
        Retrieves top-k relevant chunks for the query with strict user/document isolation.
        """
        # If document_ids is explicitly provided as empty list, no documents are selected
        if document_ids is not None and len(document_ids) == 0:
            return []

        query_vector = embedding_service.embed_query(query)
        results = []

        # 1. Query Pinecone with strict namespace and document_id filtering
        if self.index:
            try:
                query_kwargs = {
                    "vector": query_vector,
                    "top_k": k * 2,
                    "include_metadata": True
                }
                if namespace:
                    query_kwargs["namespace"] = namespace
                
                # Apply metadata filter for document_ids if provided
                if document_ids:
                    if len(document_ids) == 1:
                        query_kwargs["filter"] = {"document_id": {"$eq": document_ids[0]}}
                    else:
                        query_kwargs["filter"] = {"document_id": {"$in": document_ids}}

                response = self.index.query(**query_kwargs)
                for match in response.matches:
                    score = float(match.score) if match.score is not None else 0.0
                    meta = match.metadata or {}
                    text = meta.get("text", "")
                    if text and score >= min_score:
                        results.append({
                            "chunk_id": match.id,
                            "text": text,
                            "source": meta.get("source", "Unknown Document"),
                            "page": int(meta.get("page", 1)),
                            "document_id": meta.get("document_id", ""),
                            "score": round(score, 4)
                        })
            except Exception as e:
                logger.warning(f"Pinecone query encountered an error: {e}. Checking local cache.")

        # 2. Local fallback / supplementary search with strict ownership checks
        if len(results) < k and self._local_chunks:
            q_arr = np.array(query_vector, dtype=float)
            q_norm = np.linalg.norm(q_arr)
            q_unit = q_arr / (q_norm if q_norm > 0 else 1.0)

            local_candidates = []
            for c_id, ch in self._local_chunks.items():
                # Enforce strict namespace isolation if namespace is specified
                if namespace:
                    if ch.get("namespace") != namespace:
                        continue

                # Enforce strict document_id filtering if document_ids are provided
                if document_ids:
                    doc_match = (ch.get("document_id") in document_ids) or any(str(d) in str(ch.get("document_id", "")) for d in document_ids)
                    if not doc_match:
                        continue

                # Calculate local semantic similarity
                ch_vec = np.array(embedding_service.embed_text(ch["text"]), dtype=float)
                ch_norm = np.linalg.norm(ch_vec)
                ch_unit = ch_vec / (ch_norm if ch_norm > 0 else 1.0)
                sim = float(np.dot(q_unit, ch_unit))

                # Boost exact keyword matches
                q_words = set(query.lower().split())
                c_words = set(ch["text"].lower().split())
                overlap = len(q_words.intersection(c_words))
                if overlap > 0:
                    sim = min(1.0, sim + (overlap * 0.1))

                if sim >= min_score:
                    local_candidates.append({
                        "chunk_id": c_id,
                        "text": ch["text"],
                        "source": ch.get("source", "Document"),
                        "page": int(ch.get("page", 1)),
                        "document_id": ch.get("document_id", ""),
                        "score": round(sim, 4)
                    })

            local_candidates.sort(key=lambda x: x["score"], reverse=True)
            # Merge without duplicates
            existing_ids = {r["chunk_id"] for r in results}
            for lc in local_candidates:
                if lc["chunk_id"] not in existing_ids:
                    results.append(lc)
                    existing_ids.add(lc["chunk_id"])

        results.sort(key=lambda x: x["score"], reverse=True)
        return results[:k]

    def delete_document(self, document_id: str, namespace: Optional[str] = None) -> int:
        """
        Removes all chunks for document_id from the local registry and Pinecone.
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
