import threading
from typing import List, Dict, Optional
from app.core.config import settings
from app.core.logging import logger


class SparseEmbeddingService:
    """
    Singleton SPLADE++ MaskedLM Sparse Encoder (`prithivida/Splade_PP_en_v1`, Apache-2.0).
    Produces learned sparse vectors `{indices: List[int], values: List[float]}` compatible
    with Pinecone Serverless sparse indexes (`metric=dotproduct`).
    """

    def __init__(self, model_name: Optional[str] = None, max_terms: int = 256):
        self.model_name = model_name or settings.SPARSE_EMBEDDING_MODEL
        self.max_terms = max_terms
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
                from transformers import AutoTokenizer, AutoModelForMaskedLM

                device = self._resolve_device()
                logger.info(f"Loading SPLADE sparse model '{self.model_name}' on device='{device}'...")
                try:
                    tokenizer = AutoTokenizer.from_pretrained(self.model_name, local_files_only=True)
                    model = AutoModelForMaskedLM.from_pretrained(self.model_name, local_files_only=True)
                except OSError:
                    tokenizer = AutoTokenizer.from_pretrained(self.model_name)
                    model = AutoModelForMaskedLM.from_pretrained(self.model_name)
                model.to(device)
                model.eval()

                self._tokenizer = tokenizer
                self._model = model
                self._device = device
                logger.info(f"Loaded SPLADE sparse model '{self.model_name}'")
            except Exception as exc:
                logger.error(f"Failed to load SPLADE model '{self.model_name}': {exc}")
                raise RuntimeError(f"SPLADE sparse model load failure: {exc}") from exc

    def _encode_batch(self, texts: List[str]) -> List[Dict[str, List]]:
        self._ensure_loaded()
        import torch

        results: List[Dict[str, List]] = []
        cleaned = [t.strip() if t and t.strip() else " " for t in texts]

        with torch.inference_mode():
            encoded = self._tokenizer(
                cleaned,
                padding=True,
                truncation=True,
                max_length=512,
                return_tensors="pt"
            ).to(self._device)

            outputs = self._model(**encoded)
            logits = outputs.logits
            attention_mask = encoded["attention_mask"].unsqueeze(-1)
            relu_log = torch.log1p(torch.relu(logits)) * attention_mask
            sparse_reps, _ = torch.max(relu_log, dim=1)

            for row in sparse_reps.cpu():
                nonzero_indices = torch.nonzero(row > 0.0, as_tuple=False).squeeze(-1)
                if nonzero_indices.numel() == 0:
                    # Guarantee valid non-empty Pinecone sparse vector edge case if text was whitespace
                    results.append({"indices": [0], "values": [1e-4]})
                    continue

                weights = row[nonzero_indices]
                if self.max_terms and nonzero_indices.numel() > self.max_terms:
                    top_vals, top_pos = torch.topk(weights, k=self.max_terms)
                    sel_indices = nonzero_indices[top_pos]
                    sel_weights = top_vals
                else:
                    sel_indices = nonzero_indices
                    sel_weights = weights

                pairs = sorted(
                    zip(sel_indices.tolist(), [round(float(v), 6) for v in sel_weights.tolist()]),
                    key=lambda x: x[0]
                )
                results.append({
                    "indices": [idx for idx, _ in pairs],
                    "values": [val for _, val in pairs]
                })

        return results

    def embed_documents(self, texts: List[str], batch_size: Optional[int] = None) -> List[Dict[str, List]]:
        if not texts:
            return []

        self._ensure_loaded()
        effective_bs = batch_size if batch_size is not None else (4 if self._device == "cpu" else 16)
        cleaned = [t.strip() if t and t.strip() else " " for t in texts]
        order = sorted(range(len(cleaned)), key=lambda idx: len(cleaned[idx]))
        ordered_sparse: List[Optional[Dict[str, List]]] = [None] * len(cleaned)

        for i in range(0, len(order), effective_bs):
            batch_indices = order[i:i + effective_bs]
            batch = [cleaned[idx] for idx in batch_indices]
            encoded_batch = self._encode_batch(batch)
            for orig_idx, vec in zip(batch_indices, encoded_batch):
                ordered_sparse[orig_idx] = vec

        return ordered_sparse  # type: ignore[return-value]

    def embed_query(self, query: str) -> Dict[str, List]:
        if not query or not query.strip():
            raise ValueError("Query string cannot be empty.")
        return self._encode_batch([query.strip()])[0]


sparse_embedding_service = SparseEmbeddingService()
