from typing import List, Dict, Any
from app.core.config import settings


def reciprocal_rank_fusion(
    ranked_lists: Dict[str, List[Dict[str, Any]]],
    k: int = None,
    max_candidates: int = None
) -> List[Dict[str, Any]]:
    """
    Combines multiple ranked retrieval result lists using Reciprocal Rank Fusion (RRF):
        RRF_score(d) = sum_{i} 1 / (k + rank_i(d))
    where rank_i(d) is 1-based rank of chunk d in list i.

    Deduplicates candidates by stable `chunk_id` while preserving source ranks,
    per-retriever similarity scores, and complete document citation metadata.
    """
    rrf_k = k if k is not None else settings.RAG_RRF_K
    limit = max_candidates if max_candidates is not None else settings.RAG_RERANK_CANDIDATES

    if not ranked_lists:
        return []

    fused: Dict[str, Dict[str, Any]] = {}

    for source_name, candidates in ranked_lists.items():
        if not candidates:
            continue

        # Sort each list deterministically by retriever score descending before assigning ranks
        ordered = sorted(
            candidates,
            key=lambda item: float(item.get("score", 0.0)),
            reverse=True
        )

        for rank_idx, item in enumerate(ordered, start=1):
            chunk_id = str(item.get("chunk_id") or item.get("chunkId") or "").strip()
            if not chunk_id:
                continue

            rrf_contribution = 1.0 / (rrf_k + rank_idx)
            raw_score = round(float(item.get("score", 0.0)), 6)

            if chunk_id not in fused:
                entry = dict(item)
                entry["chunk_id"] = chunk_id
                entry["chunkId"] = chunk_id
                entry["rrf_score"] = rrf_contribution
                entry["retrieval_sources"] = [source_name]
                entry["ranks"] = {source_name: rank_idx}
                entry["source_scores"] = {source_name: raw_score}
                entry["dense_score"] = raw_score if source_name == "dense" else None
                entry["sparse_score"] = raw_score if source_name in ("sparse", "bm25") else None
                fused[chunk_id] = entry
            else:
                entry = fused[chunk_id]
                entry["rrf_score"] += rrf_contribution
                if source_name not in entry["retrieval_sources"]:
                    entry["retrieval_sources"].append(source_name)
                entry["ranks"][source_name] = rank_idx
                entry["source_scores"][source_name] = raw_score
                if source_name == "dense":
                    entry["dense_score"] = raw_score
                elif source_name in ("sparse", "bm25"):
                    entry["sparse_score"] = raw_score
                # Fill any metadata missing from an earlier list (e.g. if sparse payload differed)
                if not entry.get("text") and item.get("text"):
                    entry["text"] = item["text"]

    merged = list(fused.values())
    for item in merged:
        item["rrf_score"] = round(float(item["rrf_score"]), 6)
        item["score"] = item["rrf_score"]

    # Tie-break deterministically by RRF score desc, then best individual rank asc, then chunk_id
    merged.sort(
        key=lambda item: (
            -float(item["rrf_score"]),
            min(item["ranks"].values()) if item.get("ranks") else 10**6,
            item["chunk_id"]
        )
    )

    return merged[:limit] if limit and limit > 0 else merged
