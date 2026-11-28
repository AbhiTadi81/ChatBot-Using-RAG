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
                from google import genai
                self._gemini_client = genai.Client(api_key=settings.GOOGLE_API_KEY)
                logger.info(f"Initialized Google GenAI embeddings with model '{self.model_name}' (dimension {self.dimension})")
            except Exception as e:
                logger.error(f"Could not initialize Google GenAI embeddings: {e}")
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
            from google.genai import types

            # Batch in chunks of 50 to respect Gemini API limits
            all_embeddings = []
            batch_size = 50
            for i in range(0, len(texts), batch_size):
                batch = texts[i:i + batch_size]
                result = self._gemini_client.models.embed_content(
                    model=self.model_name,
                    contents=batch,
                    config=types.EmbedContentConfig(task_type="RETRIEVAL_DOCUMENT")
                )
                returned_embeddings = result.embeddings or []
                if len(returned_embeddings) != len(batch):
                    raise RuntimeError("Gemini returned an unexpected number of embeddings.")
                batch_embeddings = [embedding.values for embedding in returned_embeddings]
                if any(embedding is None for embedding in batch_embeddings):
                    raise RuntimeError("Gemini embed_content returned an embedding without values.")
                all_embeddings.extend(
                    embedding for embedding in batch_embeddings if embedding is not None
                )

            for emb in all_embeddings:
                if len(emb) != self.dimension:
                    raise ValueError(
                        f"Embedding dimension mismatch: expected {self.dimension}, got {len(emb)}."
                    )

            return all_embeddings
        except Exception as e:
            logger.error(f"Document embedding generation failed: {e}")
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
            from google.genai import types

            result = self._gemini_client.models.embed_content(
                model=self.model_name,
                contents=query.strip(),
                config=types.EmbedContentConfig(task_type="RETRIEVAL_QUERY")
            )
            embeddings = result.embeddings or []
            if len(embeddings) != 1 or embeddings[0].values is None:
                raise RuntimeError("Gemini embed_content returned empty embedding for query.")
            embedding = embeddings[0].values

            if len(embedding) != self.dimension:
                raise ValueError(
                    f"Query embedding dimension mismatch: expected {self.dimension}, got {len(embedding)}."
                )

            return embedding
        except Exception as e:
            logger.error(f"Query embedding generation failed: {e}")
            raise RuntimeError(f"Query embedding generation failed: {str(e)}")

embedding_service = EmbeddingService()
