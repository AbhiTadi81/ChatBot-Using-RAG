import threading
import time
from typing import List, Dict, Any, Optional
from app.core.config import settings
from app.core.logging import logger


class RerankerService:
    """
    Cross-Encoder Reranker powered by `BAAI/bge-reranker-v2-m3` (`XLMRobertaForSequenceClassification`).
    Supports local CPU/CUDA batched inference with singleton caching and timeout checks,
    plus optional Pinecone Hosted Rerank inference (`RERANKER_PROVIDER=pinecone`) for constrained hosts.
    """

    def __init__(
        self,
        model_name: Optional[str] = None,
        provider: Optional[str] = None,
        batch_size: int = 8,
        timeout_seconds: Optional[float] = None
    ):
        self.model_name = model_name or settings.RERANKER_MODEL
        self.provider = (provider or settings.RERANKER_PROVIDER or "local").lower().strip()
        self.batch_size = batch_size
        self.timeout_seconds = (
            timeout_seconds if timeout_seconds is not None else settings.RAG_RERANK_TIMEOUT_SECONDS
        )
        self._lock = threading.Lock()
        self._tokenizer = None
        self._model = None
        self._device = None
        self._pinecone_client = None

    def _resolve_device(self) -> str:
        import torch

        pref = (settings.TORCH_DEVICE or "auto").lower().strip()
        if pref == "cuda" and torch.cuda.is_available():
            return "cuda"
        if pref == "auto" and torch.cuda.is_available():
            return "cuda"
        return "cpu"

    def _ensure_local_loaded(self) -> None:
        if self._model is not None and self._tokenizer is not None:
            return
        with self._lock:
            if self._model is not None and self._tokenizer is not None:
                return
            try:
                import os
                os.environ.setdefault("HF_HUB_DISABLE_XET", "1")
                from transformers import AutoTokenizer, AutoModelForSequenceClassification

                device = self._resolve_device()
                logger.info(f"Loading cross-encoder reranker '{self.model_name}' on device='{device}'...")
                try:
                    tokenizer = AutoTokenizer.from_pretrained(self.model_name, local_files_only=True)
                    model = AutoModelForSequenceClassification.from_pretrained(self.model_name, local_files_only=True)
                except OSError:
                    tokenizer = AutoTokenizer.from_pretrained(self.model_name)
                    model = AutoModelForSequenceClassification.from_pretrained(self.model_name)
                model.to(device)
                model.eval()

                self._tokenizer = tokenizer
                self._model = model
                self._device = device
                logger.info(f"Loaded cross-encoder reranker '{self.model_name}'")
            except Exception as exc:
                logger.error(f"Failed to load reranker model '{self.model_name}': {exc}")
                raise RuntimeError(f"Cross-encoder model load failure: {exc}") from exc

    def _score_local(self, query: str, passages: List[str]) -> List[float]:
        self._ensure_local_loaded()
        import torch

        scores: List[float] = []
        deadline = time.perf_counter() + float(self.timeout_seconds)

        with torch.inference_mode():
            for i in range(0, len(passages), self.batch_size):
                if time.perf_counter() > deadline:
                    raise TimeoutError(
                        f"Cross-encoder reranking exceeded timeout ({self.timeout_seconds}s)."
                    )
                batch_passages = passages[i:i + self.batch_size]
                pairs = [[query, p] for p in batch_passages]
                inputs = self._tokenizer(
                    pairs,
                    padding=True,
                    truncation=True,
                    max_length=1024,
                    return_tensors="pt"
                ).to(self._device)

                logits = self._model(**inputs, return_dict=True).logits.view(-1).float()
                probs = torch.sigmoid(logits).cpu().tolist()
                scores.extend(float(s) for s in probs)

        return scores

    def _score_pinecone(self, query: str, candidates: List[Dict[str, Any]]) -> Dict[int, float]:
        from pinecone import Pinecone

        if self._pinecone_client is None:
            self._pinecone_client = Pinecone(api_key=settings.PINECONE_API_KEY)

        model_id = self.model_name.split("/")[-1]
        docs = [{"id": str(i), "text": (c.get("text") or "")[:4000]} for i, c in enumerate(candidates)]
        res = self._pinecone_client.inference.rerank(
            model=model_id,
            query=query,
            documents=docs,
            top_n=len(docs),
            return_documents=False
        )
        return {int(item.index): float(item.score) for item in (res.data or [])}

    def rerank(
        self,
        query: str,
        candidates: List[Dict[str, Any]],
        top_k: Optional[int] = None,
        min_score: Optional[float] = None
    ) -> List[Dict[str, Any]]:
        """
        Scores (query, candidate_text) pairs with cross-encoder relevance, sorts descending,
        applies optional score threshold, and preserves all citation provenance fields.
        """
        if not candidates:
            return []

        final_k = top_k if top_k is not None else settings.RAG_RERANK_TOP_K
        threshold = min_score if min_score is not None else settings.RAG_RERANK_MIN_SCORE

        passages = [(c.get("text") or c.get("chunk_text") or "").strip() for c in candidates]
        if self.provider == "pinecone" and settings.PINECONE_API_KEY:
            score_map = self._score_pinecone(query, candidates)
            scores = [score_map.get(idx, 0.0) for idx in range(len(candidates))]
        else:
            scores = self._score_local(query, passages)

        reranked: List[Dict[str, Any]] = []
        for idx, (cand, r_score) in enumerate(zip(candidates, scores), start=1):
            rounded_score = round(float(r_score), 6)
            if rounded_score < threshold:
                continue
            item = dict(cand)
            item["rerank_score"] = rounded_score
            item["pre_rerank_rank"] = idx
            item["score"] = rounded_score
            reranked.append(item)

        reranked.sort(
            key=lambda x: (
                -float(x["rerank_score"]),
                -float(x.get("rrf_score") or 0.0),
                str(x.get("chunk_id") or "")
            )
        )
        return reranked[:final_k] if final_k and final_k > 0 else reranked


reranker_service = RerankerService()
