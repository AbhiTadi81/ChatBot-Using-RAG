import threading
from typing import List, Optional
from app.core.config import settings
from app.core.logging import logger


class DenseEmbeddingService:
    """
    Singleton BGE-M3 Dense Embedding encoder (1024 dimensions, L2-normalized CLS pooling).
    Uses identical encoding for both documents and queries. Supports CPU and CUDA.
    """

    def __init__(self, model_name: Optional[str] = None, dimension: Optional[int] = None):
        self.model_name = model_name or settings.DENSE_EMBEDDING_MODEL
        self.dimension = dimension or settings.PINECONE_DENSE_DIMENSION
        self._lock = threading.Lock()
        self._tokenizer = None
        self._model = None
        self._device = None

    def _resolve_device(self) -> str:
        import torch

        pref = (settings.TORCH_DEVICE or "auto").lower().strip()
        if pref == "cuda" and torch.cuda.is_available():
            return "cuda"
        if pref == "auto" and torch.cuda.is_available():
            return "cuda"
        return "cpu"

    def _ensure_loaded(self) -> None:
        if self._model is not None and self._tokenizer is not None:
            return
        with self._lock:
            if self._model is not None and self._tokenizer is not None:
                return
            try:
                import os
                os.environ.setdefault("HF_HUB_DISABLE_XET", "1")
                import torch
                from transformers import AutoTokenizer, AutoModel

                device = self._resolve_device()
                logger.info(f"Loading dense embedding model '{self.model_name}' on device='{device}'...")
                try:
                    tokenizer = AutoTokenizer.from_pretrained(self.model_name, local_files_only=True)
                    model = AutoModel.from_pretrained(self.model_name, local_files_only=True)
                except OSError:
                    tokenizer = AutoTokenizer.from_pretrained(self.model_name)
                    model = AutoModel.from_pretrained(self.model_name)
                model.to(device)
                model.eval()
                if device == "cpu":
                    torch.set_num_threads(max(1, torch.get_num_threads()))

                self._tokenizer = tokenizer
                self._model = model
                self._device = device
                logger.info(f"Loaded dense embedding model '{self.model_name}' (dim={self.dimension})")
            except Exception as exc:
                logger.error(f"Failed to load dense embedding model '{self.model_name}': {exc}")
                raise RuntimeError(f"Dense embedding model load failure: {exc}") from exc

    def embed_documents(self, texts: List[str], batch_size: Optional[int] = None) -> List[List[float]]:
        if not texts:
            return []

        self._ensure_loaded()
        import torch
        import torch.nn.functional as F

        effective_bs = batch_size if batch_size is not None else (4 if self._device == "cpu" else 16)
        cleaned = [t.strip() if t and t.strip() else " " for t in texts]
        order = sorted(range(len(cleaned)), key=lambda idx: len(cleaned[idx]))
        ordered_vectors: List[Optional[List[float]]] = [None] * len(cleaned)
        max_len = 1024

        with torch.inference_mode():
            for i in range(0, len(order), effective_bs):
                batch_indices = order[i:i + effective_bs]
                batch = [cleaned[idx] for idx in batch_indices]
                encoded = self._tokenizer(
                    batch,
                    padding=True,
                    truncation=True,
                    max_length=max_len,
                    return_tensors="pt"
                ).to(self._device)

                outputs = self._model(**encoded)
                # BAAI/bge-m3 dense vector uses CLS token representation normalized to unit L2 norm
                cls_embeddings = outputs.last_hidden_state[:, 0]
                normalized = F.normalize(cls_embeddings, p=2, dim=-1)
                vectors = normalized.cpu().tolist()

                for orig_idx, vec in zip(batch_indices, vectors):
                    if len(vec) != self.dimension:
                        raise ValueError(
                            f"Dense embedding dimension mismatch: expected {self.dimension}, got {len(vec)}."
                        )
                    ordered_vectors[orig_idx] = vec

        return ordered_vectors  # type: ignore[return-value]

    def embed_text(self, text: str) -> List[float]:
        vectors = self.embed_documents([text])
        return vectors[0]

    def embed_query(self, query: str) -> List[float]:
        if not query or not query.strip():
            raise ValueError("Query string cannot be empty.")
        vectors = self.embed_documents([query.strip()], batch_size=1)
        return vectors[0]


dense_embedding_service = DenseEmbeddingService()
