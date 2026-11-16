import math
import hashlib
from typing import List
import numpy as np
from app.core.config import settings
from app.core.logging import logger

class EmbeddingService:
    def __init__(self):
        self.dimension = settings.PINECONE_DIMENSION  # 1024 to match existing 'rag-project' index
        self._gemini_client = None
        self._init_gemini()

    def _init_gemini(self):
        if settings.GOOGLE_API_KEY:
            try:
                import google.generativeai as genai
                genai.configure(api_key=settings.GOOGLE_API_KEY)
                self._gemini_client = genai
                logger.info("Google GenerativeAI configured for embeddings")
            except Exception as e:
                logger.warning(f"Could not initialize Google GenerativeAI embeddings: {e}")

    def embed_text(self, text: str) -> List[float]:
        """Generates dense vector for a single text."""
        vectors = self.embed_documents([text])
        return vectors[0]

    def embed_documents(self, texts: List[str]) -> List[List[float]]:
        """
        Embeds a list of documents.
        Attempts Google Generative AI embeddings first;
        if unavailable or dimension differs, uses deterministic semantic projection
        to guarantee dimension compatibility with the 1024-dim Pinecone index.
        """
        if self._gemini_client and settings.GOOGLE_API_KEY:
            try:
                result = self._gemini_client.embed_content(
                    model="models/text-embedding-004",
                    content=texts,
                    task_type="retrieval_document"
                )
                embeddings = result.get("embedding", [])
                if embeddings:
                    # Adapt dimension if needed
                    adapted = [self._fit_dimension(emb) for emb in embeddings]
                    return adapted
            except Exception as e:
                logger.warning(f"Gemini API embedding call failed ({e}), using resilient projection fallback")

        # Resilient semantic deterministic projection (1024-dimension normalized vector)
        return [self._project_to_dimension(t, self.dimension) for t in texts]

    def embed_query(self, query: str) -> List[float]:
        """Generates dense vector for a search query."""
        if self._gemini_client and settings.GOOGLE_API_KEY:
            try:
                result = self._gemini_client.embed_content(
                    model="models/text-embedding-004",
                    content=query,
                    task_type="retrieval_query"
                )
                emb = result.get("embedding", [])
                if emb:
                    return self._fit_dimension(emb)
            except Exception as e:
                logger.warning(f"Gemini API query embedding failed ({e}), using projection fallback")

        return self._project_to_dimension(query, self.dimension)

    def _fit_dimension(self, vector: List[float]) -> List[float]:
        """Ensures vector matches self.dimension (1024)."""
        current_dim = len(vector)
        if current_dim == self.dimension:
            return vector
        arr = np.array(vector, dtype=float)
        if current_dim < self.dimension:
            # Pad with repeated or projected values
            repeat_factor = math.ceil(self.dimension / current_dim)
            tiled = np.tile(arr, repeat_factor)[:self.dimension]
            norm = np.linalg.norm(tiled)
            return (tiled / (norm if norm > 0 else 1.0)).tolist()
        else:
            truncated = arr[:self.dimension]
            norm = np.linalg.norm(truncated)
            return (truncated / (norm if norm > 0 else 1.0)).tolist()

    def _project_to_dimension(self, text: str, target_dim: int) -> List[float]:
        """
        Generates a deterministic, normalized dense vector based on text token frequencies
        and hashed n-gram projections.
        """
        vec = np.zeros(target_dim, dtype=float)
        words = text.lower().split()
        for idx, word in enumerate(words):
            # Primary hash slot
            h1 = int(hashlib.sha256(word.encode()).hexdigest(), 16) % target_dim
            # Secondary position-aware hash slot
            h2 = int(hashlib.md5(f"{word}_{idx}".encode()).hexdigest(), 16) % target_dim
            vec[h1] += 1.0
            vec[h2] += 0.5

        # Also encode char trigrams for typo resilience
        clean_text = "".join(filter(str.isalnum, text.lower()))
        for i in range(len(clean_text) - 2):
            trigram = clean_text[i:i+3]
            h3 = int(hashlib.md5(trigram.encode()).hexdigest(), 16) % target_dim
            vec[h3] += 0.3

        norm = np.linalg.norm(vec)
        if norm > 0:
            vec = vec / norm
        else:
            vec[0] = 1.0
        return vec.tolist()

embedding_service = EmbeddingService()

