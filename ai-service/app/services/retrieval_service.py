from typing import List, Dict, Any, Optional
from app.core.config import settings
from app.core.conversation import conversation_namespace
from app.core.logging import logger
from app.services.embedding_service import embedding_service

class RetrievalService:
    def __init__(self):
        self.pc = None
        self.index = None
        self._init_pinecone()

    def _init_pinecone(self):
        if settings.PINECONE_API_KEY:
            try:
                from pinecone import Pinecone
                self.pc = Pinecone(api_key=settings.PINECONE_API_KEY)
                description = self.pc.describe_index(settings.PINECONE_INDEX_NAME)
                index_dimension = int(description.dimension)
                if index_dimension != settings.PINECONE_DIMENSION:
                    raise ValueError(
                        f"Pinecone index '{settings.PINECONE_INDEX_NAME}' has dimension "
                        f"{index_dimension}; configured embedding dimension is "
                        f"{settings.PINECONE_DIMENSION}."
                    )
                self.index = self.pc.Index(settings.PINECONE_INDEX_NAME)
                logger.info(f"Connected to Pinecone index '{settings.PINECONE_INDEX_NAME}'")
            except Exception as e:
                logger.error(f"Pinecone connection error: {e}")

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
        if not namespace or not namespace.startswith("conversation_"):
            raise ValueError("Vector indexing requires a conversation-scoped namespace.")
        conversation_id = namespace.removeprefix("conversation_")
        if conversation_namespace(conversation_id) != namespace:
            raise ValueError("Invalid conversation-scoped namespace.")
        if any(str(chunk.get("conversation_id", "")) != conversation_id for chunk in chunks):
            raise ValueError("All indexed chunks must belong to the namespace conversation.")
        if not self.index:
            raise RuntimeError("Pinecone is unavailable; vector indexing cannot proceed.")

        texts = [c["text"] for c in chunks]
        vectors = embedding_service.embed_documents(texts)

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
                            "conversation_id": str(ch.get("conversation_id", "")),
                            "chunk_id": str(ch.get("chunk_id", ""))
                        }
                    })
                self.index.upsert(vectors=records, namespace=namespace)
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
        Retrieves top-k relevant chunks from Pinecone within the conversation namespace
        restricted to the selected document_ids.
        """
        if not namespace or not namespace.startswith("conversation_"):
            raise ValueError("Vector retrieval requires a conversation-scoped namespace.")
        if not document_ids:
            return []

        conversation_id = namespace.removeprefix("conversation_")
        if conversation_namespace(conversation_id) != namespace:
            raise ValueError("Invalid conversation-scoped namespace.")
        clean_ids = {str(d) for d in document_ids if str(d).strip()}
        if not clean_ids:
            return []
        if not self.index:
            raise RuntimeError("Pinecone is unavailable; retrieval cannot proceed.")
        query_vector = embedding_service.embed_query(query)
        results = []
        filters = [
            {"conversation_id": {"$eq": conversation_id}},
            {"document_id": {"$in": sorted(clean_ids)}}
        ]

        try:
            response = self.index.query(
                vector=query_vector,
                top_k=k * 2,
                namespace=namespace,
                filter={"$and": filters},
                include_metadata=True
            )
            for match in response.matches:
                score = float(match.score) if match.score is not None else 0.0
                meta = match.metadata or {}
                if (
                    str(meta.get("conversation_id", "")) != conversation_id
                    or str(meta.get("document_id", "")) not in clean_ids
                ):
                    continue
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
                        "document_id": meta.get("document_id") or "",
                        "documentId": meta.get("document_id") or "",
                        "score": round(score, 4)
                    })
        except Exception as e:
            logger.error(f"Pinecone query failed for conversation namespace: {e}")
            raise RuntimeError("Conversation retrieval failed.") from e

        results.sort(key=lambda x: x["score"], reverse=True)
        return results[:k]

    def delete_document(self, document_id: str, namespace: Optional[str] = None) -> None:
        """
        Removes all chunks for document_id from Pinecone and local registry.
        """
        if not namespace or not namespace.startswith("conversation_"):
            raise ValueError("Vector deletion requires a conversation-scoped namespace.")
        conversation_id = namespace.removeprefix("conversation_")
        if conversation_namespace(conversation_id) != namespace:
            raise ValueError("Invalid conversation-scoped namespace.")
        if not self.index:
            raise RuntimeError("Pinecone is unavailable; vector deletion cannot proceed.")
        self.index.delete(
            namespace=namespace,
            filter={"document_id": {"$eq": document_id}}
        )

    def delete_conversation(self, namespace: str) -> None:
        if not namespace or not namespace.startswith("conversation_"):
            raise ValueError("Conversation cleanup requires a conversation-scoped namespace.")
        conversation_id = namespace.removeprefix("conversation_")
        if conversation_namespace(conversation_id) != namespace:
            raise ValueError("Invalid conversation-scoped namespace.")
        if not self.index:
            raise RuntimeError("Pinecone is unavailable; conversation cleanup cannot proceed.")
        self.index.delete(delete_all=True, namespace=namespace)

retrieval_service = RetrievalService()
