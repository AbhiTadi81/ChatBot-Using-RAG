from typing import List
from app.core.config import settings
from app.core.logging import logger

class EmbeddingService:
    def __init__(self):
        self.dimension = settings.PINECONE_DIMENSION  # 3072
        self.model_name = settings.EMBEDDING_MODEL or "models/gemini-embedding-001"
        self._gemini_client = None
        self._init_gemini()

    def _init_gemini(self):
        if settings.GOOGLE_API_KEY:
            try:
                import google.generativeai as genai
                genai.configure(api_key=settings.GOOGLE_API_KEY)
                self._gemini_client = genai
                logger.info(f"Initialized Google GenerativeAI embeddings with model '{self.model_name}' (dimension {self.dimension})")
            except Exception as e:
                logger.error(f"Could not initialize Google GenerativeAI embeddings: {e}")
                self._gemini_client = None
        else:
            logger.error("GOOGLE_API_KEY is not set. Real embeddings cannot be generated.")

    def embed_text(self, text: str) -> List[float]:
        """Generates dense vector for a single text."""
        vectors = self.embed_documents([text])
        return vectors[0]

    def embed_documents(self, texts: List[str]) -> List[List[float]]:
        """
        Embeds a list of document chunks using Google Gemini embedding model.
        Returns a list of 3072-dimensional embedding vectors.
        """
        if not texts:
            return []

        if not self._gemini_client or not settings.GOOGLE_API_KEY:
            raise RuntimeError("Embedding service is not initialized or GOOGLE_API_KEY is missing. Real embeddings required.")

        try:
            # Batch in chunks of 50 to respect Gemini API limits
            all_embeddings = []
            batch_size = 50
            for i in range(0, len(texts), batch_size):
                batch = texts[i:i + batch_size]
                result = self._gemini_client.embed_content(
                    model=self.model_name,
                    content=batch,
                    task_type="retrieval_document"
                )
                embeddings = result.get("embedding", [])
                if not embeddings:
                    raise RuntimeError("Gemini embed_content returned empty embeddings.")
                all_embeddings.extend(embeddings)

            # Validate dimensions
            for emb in all_embeddings:
                if len(emb) != self.dimension:
                    logger.warning(f"Embedding dimension mismatch: expected {self.dimension}, got {len(emb)}")

            return all_embeddings
        except Exception as e:
            logger.error(f"Real document embedding generation failed: {e}")
            raise RuntimeError(f"Embedding generation failed: {str(e)}")

    def embed_query(self, query: str) -> List[float]:
        """
        Generates dense vector for a search query using task_type='retrieval_query'.
        """
        if not query or not query.strip():
            raise ValueError("Query string cannot be empty.")

        if not self._gemini_client or not settings.GOOGLE_API_KEY:
            raise RuntimeError("Embedding service is not initialized or GOOGLE_API_KEY is missing. Real embeddings required.")

        try:
            result = self._gemini_client.embed_content(
                model=self.model_name,
                content=query.strip(),
                task_type="retrieval_query"
            )
            embedding = result.get("embedding", [])
            if not embedding:
                raise RuntimeError("Gemini embed_content returned empty embedding for query.")

            if len(embedding) != self.dimension:
                logger.warning(f"Query embedding dimension mismatch: expected {self.dimension}, got {len(embedding)}")

            return embedding
        except Exception as e:
            logger.error(f"Real query embedding generation failed: {e}")
            raise RuntimeError(f"Query embedding generation failed: {str(e)}")

embedding_service = EmbeddingService()
