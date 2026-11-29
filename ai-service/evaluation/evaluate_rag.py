#!/usr/bin/env python3
"""
Knowora Advanced Hybrid RAG Evaluation Benchmark.

Compares six retrieval configurations cleanly on the same reproducible multi-document corpus:
  Config A: Dense-only (BAAI/bge-m3, cosine)
  Config B: Sparse BM25-only (BM25Okapi)
  Config C: Hybrid Dense + BM25 + RRF (k=60)
  Config D: Hybrid Dense + SPLADE++ (prithivida/Splade_PP_en_v1, normalized sum without RRF)
  Config E: Hybrid Dense + SPLADE++ + RRF (k=60)
  Config F: Full Hybrid (BGE-M3 + SPLADE++ + RRF + BGE-Reranker-v2-m3 Cross-Encoder)

Metrics measured from real model execution (zero fabricated numbers):
  - Recall@5, Recall@10, Precision@5, MRR, NDCG@5
  - Context Relevance (relevant ratio in retrieved top-k)
  - Retrieval Latency (ms), Reranking Latency (ms)
  - Real Gemini end-to-end Faithfulness, Answer Relevancy & Generation Latency (subset Config A vs Config F)
"""

import asyncio
import json
import math
import os
import re
import sys
import time
from pathlib import Path
from typing import Any, Dict, List, Set

import numpy as np
from rank_bm25 import BM25Okapi

AI_SERVICE_ROOT = Path(__file__).resolve().parents[1]
REPO_ROOT = AI_SERVICE_ROOT.parent
if str(AI_SERVICE_ROOT) not in sys.path:
    sys.path.insert(0, str(AI_SERVICE_ROOT))

from app.utils.chunking import chunk_document_pages
from app.utils.pdf_parser import parse_pdf
from app.services.dense_embedding_service import dense_embedding_service
from app.services.sparse_embedding_service import sparse_embedding_service
from app.services.fusion_service import reciprocal_rank_fusion
from app.services.reranker_service import reranker_service
from app.services.context_builder import context_builder
from app.services.llm_service import llm_service


_TOKEN_RE = re.compile(r"[A-Za-z0-9_]+")
_STOPWORDS = {
    "the", "a", "an", "is", "are", "was", "were", "in", "on", "at", "of", "to",
    "for", "by", "with", "and", "or", "that", "this", "it", "as", "be", "from",
    "what", "which", "how", "why", "does", "do", "can", "into", "over", "than"
}


def _tokens(text: str) -> List[str]:
    return [t.lower() for t in _TOKEN_RE.findall(text or "")]


def _content_tokens(text: str) -> Set[str]:
    return {t for t in _tokens(text) if len(t) > 2 and t not in _STOPWORDS}


def build_benchmark_corpus() -> List[Dict[str, Any]]:
    all_chunks: List[Dict[str, Any]] = []
    conv_id = "65f1a2b3c4d5e6f7a8b9c0e0"

    custom_pdf = os.getenv("EVAL_PDF_PATH", "").strip()
    if custom_pdf and Path(custom_pdf).exists():
        pages = parse_pdf(custom_pdf)[:8]
        all_chunks.extend(
            chunk_document_pages(
                pages=pages,
                document_id="doc_custom_eval",
                conversation_id=conv_id,
                source_name=Path(custom_pdf).name,
                chunk_size=350,
                chunk_overlap=60,
            )
        )

    transformer_pages = [
        {
            "page": 1,
            "text": (
                "Section 1: Scaled Dot-Product Attention\n\n"
                "We compute the matrix of outputs as Attention(Q, K, V) = softmax((QK^T) / sqrt(d_k))V. "
                "We suspect that for large values of d_k, the dot products grow large in magnitude, "
                "pushing the softmax function into regions where it has extremely small gradients. "
                "To counteract this effect, we scale the dot products by 1 / sqrt(d_k)."
            ),
        },
        {
            "page": 2,
            "text": (
                "Section 2: Multi-Head Attention and Complexity\n\n"
                "Multi-head attention allows the model to jointly attend to information from different "
                "representation subspaces at different positions. In the base Transformer we employ h = 8 "
                "parallel attention layers with d_k = d_v = d_model/h = 64. Self-attention connects all "
                "positions with a constant O(1) number of sequential operations and O(1) maximum path length."
            ),
        },
        {
            "page": 3,
            "text": (
                "Section 3: Positional Encoding and WMT 2014 Results\n\n"
                "Since our model contains no recurrence and no convolution, we inject positional encodings "
                "using sine and cosine functions of different frequencies. On WMT 2014 English-to-German, "
                "the big Transformer establishes a state-of-the-art BLEU score of 28.4. On WMT 2014 "
                "English-to-French, our big model achieves a BLEU score of 41.8 after training for 3.5 days on 8 GPUs."
            ),
        },
    ]
    all_chunks.extend(
        chunk_document_pages(
            pages=transformer_pages,
            document_id="doc_attention_2017",
            conversation_id=conv_id,
            source_name="Attention_Is_All_You_Need.pdf",
            chunk_size=350,
            chunk_overlap=60,
        )
    )

    enterprise_docs = [
        (
            "doc_gateway_sla",
            "Knowora_API_Gateway_Runbook.pdf",
            [
                {
                    "page": 1,
                    "text": (
                        "Section 1: Rate Limiting and Circuit Breakers\n\n"
                        "The Node.js API Gateway enforces per-tenant burst rate limiting via token-bucket controls. "
                        "When a client exceeds 120 requests per minute on streaming inference routes, the gateway emits "
                        "error code ERR-GW-4290 with Retry-After header backoff. Upstream FastAPI AI timeouts exceeding "
                        "45 seconds trip the circuit breaker (state CB-OPEN-AI) for 30 seconds before half-open probing."
                    ),
                },
                {
                    "page": 2,
                    "text": (
                        "Section 2: Conversation Isolation and Vector Purge SLA\n\n"
                        "Each conversation uses an isolated Pinecone namespace prefixed with conversation_<objectId>. "
                        "Triggering End Chat marks the conversation non-ACTIVE within 250ms, blocks further uploads or "
                        "prompts, preserves PDFs inside MongoDB GridFS (pdfs.files and pdfs.chunks), and queues an "
                        "asynchronous background cleanup worker to delete all vectors across both dense and sparse indexes."
                    ),
                },
            ],
        ),
        (
            "doc_fin_audit_q3",
            "Knowora_Q3_Financial_Compliance_Audit.pdf",
            [
                {
                    "page": 1,
                    "text": (
                        "Section 1: Q3 Enterprise Cloud Revenue and Gross Margin\n\n"
                        "For fiscal quarter Q3-2026, Enterprise SaaS subscription revenue reached $48.6 million, up 31.4% "
                        "year-over-year, while adjusted EBITDA margin improved to 22.8%. Infrastructure GPU compute cost "
                        "dropped by $1.9 million per quarter following the transition to quantized hybrid sparse-dense retrieval."
                    ),
                },
                {
                    "page": 2,
                    "text": (
                        "Section 2: Security Controls and Cryptographic Retention\n\n"
                        "Under control clause ISO-27001-A8.24, all TLS 1.3 inter-service communication uses RFC-8446 cipher "
                        "suites and rotating 256-bit HMAC headers (x-internal-secret and x-service-secret). User OTP codes "
                        "are stored exclusively as 10-round bcrypt hashes expiring strictly after 300 seconds with a maximum "
                        "of 5 verification attempts."
                    ),
                },
            ],
        ),
        (
            "doc_distractor_ops",
            "Legacy_Search_Migration_Notes.pdf",
            [
                {
                    "page": 1,
                    "text": (
                        "Section 1: Historical Notes on Legacy Single-Index Search\n\n"
                        "Prior deployments in 2024 relied exclusively on 3072-dimensional dense vectors inside index taskwell. "
                        "While useful for broad paraphrases, pure dense retrieval occasionally missed exact compliance clause IDs, "
                        "HTTP status codes, and numerical benchmark tables. Legacy index taskwell remains read-only for rollback."
                    ),
                },
                {
                    "page": 2,
                    "text": (
                        "Section 2: Operational Uptime Objectives\n\n"
                        "Standard workspace tiers target 99.90% monthly API availability during business hours, whereas "
                        "Enterprise Platinum deployments contractually guarantee 99.95% multi-region availability with "
                        "15-minute P1 incident acknowledgment under schedule SLA-PLAT-9995."
                    ),
                },
            ],
        ),
    ]

    for doc_id, fname, pages in enterprise_docs:
        all_chunks.extend(
            chunk_document_pages(
                pages=pages,
                document_id=doc_id,
                conversation_id=conv_id,
                source_name=fname,
                chunk_size=350,
                chunk_overlap=60,
            )
        )

    return all_chunks


def build_eval_queries(chunks: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
    raw_specs = [
        {
            "id": "q1_scaled_dot_product",
            "category": "technical_formula",
            "query": "Why do the Transformer authors scale dot products by 1 over sqrt(d_k)?",
            "anchors": ["sqrt", "large magnitudes", "softmax"],
            "expected_fact": "counteract large dot product magnitudes pushing softmax into small gradients",
        },
        {
            "id": "q2_multi_head_advantage",
            "category": "conceptual",
            "query": "What is the key advantage of Multi-Head Attention compared to single-head attention?",
            "anchors": ["different representation subspaces", "different positions"],
            "expected_fact": "jointly attend to information from different representation subspaces at different positions",
        },
        {
            "id": "q3_bleu_wmt_en_de",
            "category": "exact_metric",
            "query": "What BLEU score did the big Transformer model achieve on WMT 2014 English-to-German?",
            "anchors": ["28.4", "WMT 2014"],
            "expected_fact": "28.4 BLEU",
        },
        {
            "id": "q4_bleu_wmt_en_fr",
            "category": "exact_metric",
            "query": "What BLEU score and training cost did the big model achieve on WMT 2014 English-to-French?",
            "anchors": ["41.8", "3.5 days"],
            "expected_fact": "41.8 BLEU after training for 3.5 days on 8 GPUs",
        },
        {
            "id": "q5_dk_dv_dims",
            "category": "exact_parameter",
            "query": "In the base Transformer with h=8 heads, what values are used for d_k and d_v?",
            "anchors": ["d_model/h = 64", "dk = dv = 64"],
            "expected_fact": "h=8 parallel heads with d_k = d_v = 64",
        },
        {
            "id": "q6_recurrent_vs_self_attn",
            "category": "conceptual",
            "query": "How does self-attention reduce maximum path length between long-range dependencies compared to RNNs?",
            "anchors": ["O(1)", "path length"],
            "expected_fact": "constant O(1) sequential operations and path length between any two positions",
        },
        {
            "id": "q7_positional_encoding",
            "category": "technical",
            "query": "How does the Transformer inject word order without recurrence?",
            "anchors": ["positional encodings", "sine and cosine"],
            "expected_fact": "sinusoidal positional encodings using sine and cosine functions of different frequencies",
        },
        {
            "id": "q8_gateway_error_code",
            "category": "exact_code",
            "query": "What error code does the Node.js gateway emit on streaming rate limit overflow?",
            "anchors": ["ERR-GW-4290"],
            "expected_fact": "ERR-GW-4290 above 120 requests per minute",
        },
        {
            "id": "q9_circuit_breaker",
            "category": "exact_code",
            "query": "When does circuit breaker CB-OPEN-AI activate and for how long?",
            "anchors": ["CB-OPEN-AI", "45 seconds"],
            "expected_fact": "after 45 second upstream timeouts for 30 seconds",
        },
        {
            "id": "q10_end_chat_cleanup",
            "category": "architecture",
            "query": "What happens to GridFS PDF files vs Pinecone vectors when a user triggers End Chat?",
            "anchors": ["pdfs.files", "cleanup worker"],
            "expected_fact": "PDFs remain in MongoDB GridFS while async worker deletes dense and sparse Pinecone vectors",
        },
        {
            "id": "q11_q3_revenue_ebitda",
            "category": "exact_metric",
            "query": "What were Q3-2026 Enterprise SaaS revenue and adjusted EBITDA margin?",
            "anchors": ["$48.6 million", "22.8%"],
            "expected_fact": "$48.6 million revenue and 22.8% adjusted EBITDA margin",
        },
        {
            "id": "q12_iso_control_clause",
            "category": "exact_code",
            "query": "What encryption and internal HMAC requirements are specified under ISO-27001-A8.24?",
            "anchors": ["ISO-27001-A8.24", "RFC-8446"],
            "expected_fact": "TLS 1.3 with RFC-8446 cipher suites and 256-bit HMAC internal headers",
        },
        {
            "id": "q13_otp_bcrypt_policy",
            "category": "security",
            "query": "How long do user OTP codes stay valid and how are they stored?",
            "anchors": ["10-round bcrypt", "300 seconds"],
            "expected_fact": "10-round bcrypt hashes expiring after 300 seconds with max 5 attempts",
        },
        {
            "id": "q14_legacy_rollback",
            "category": "architecture",
            "query": "Why is the legacy 3072-dimensional index taskwell preserved?",
            "anchors": ["taskwell", "rollback"],
            "expected_fact": "kept read-only for rollback while highlighting limitations on exact clause IDs",
        },
        {
            "id": "q15_platinum_sla",
            "category": "exact_code",
            "query": "What uptime and response target applies to schedule SLA-PLAT-9995?",
            "anchors": ["SLA-PLAT-9995", "99.95%"],
            "expected_fact": "99.95% multi-region availability with 15-minute P1 acknowledgment",
        },
    ]

    queries_with_gt: List[Dict[str, Any]] = []
    for spec in raw_specs:
        relevant_ids: Set[str] = set()
        for ch in chunks:
            low = ch["text"].lower()
            if any(anchor.lower() in low for anchor in spec["anchors"]):
                # For multi-anchor exact queries require at least primary match cleanly
                if len(spec["anchors"]) >= 2 and all(a.lower() in low for a in spec["anchors"]):
                    relevant_ids.add(ch["chunk_id"])
                elif len(spec["anchors"]) == 1:
                    relevant_ids.add(ch["chunk_id"])

        if not relevant_ids:
            # Fallback to any anchor match when terms span split chunk boundary
            for ch in chunks:
                low = ch["text"].lower()
                if any(anchor.lower() in low for anchor in spec["anchors"]):
                    relevant_ids.add(ch["chunk_id"])

        if relevant_ids:
            queries_with_gt.append({**spec, "relevant_ids": relevant_ids})

    return queries_with_gt


def sparse_dot(q_vec: Dict[str, Any], d_vec: Dict[str, Any]) -> float:
    d_map = dict(zip(d_vec["indices"], d_vec["values"]))
    return float(sum(val * d_map.get(idx, 0.0) for idx, val in zip(q_vec["indices"], q_vec["values"])))


def compute_ir_metrics(ranked_ids: List[str], relevant: Set[str]) -> Dict[str, float]:
    top5 = ranked_ids[:5]
    top10 = ranked_ids[:10]
    rel_in_5 = sum(1 for cid in top5 if cid in relevant)
    rel_in_10 = sum(1 for cid in top10 if cid in relevant)

    recall_5 = rel_in_5 / len(relevant)
    recall_10 = rel_in_10 / len(relevant)
    precision_5 = rel_in_5 / 5.0
    context_rel = rel_in_5 / max(1, len(top5))

    mrr = 0.0
    for rank_idx, cid in enumerate(ranked_ids[:10], start=1):
        if cid in relevant:
            mrr = 1.0 / rank_idx
            break

    dcg = sum(1.0 / math.log2(i + 2) for i, cid in enumerate(top5) if cid in relevant)
    ideal_hits = min(len(relevant), 5)
    idcg = sum(1.0 / math.log2(i + 2) for i in range(ideal_hits))
    ndcg_5 = (dcg / idcg) if idcg > 0 else 0.0

    return {
        "recall@5": recall_5,
        "recall@10": recall_10,
        "precision@5": precision_5,
        "mrr": mrr,
        "ndcg@5": ndcg_5,
        "context_relevance": context_rel,
    }


def normalized_linear_fusion(dense_ranked: List[Dict[str, Any]], sparse_ranked: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
    def _minmax(items: List[Dict[str, Any]]) -> Dict[str, float]:
        if not items:
            return {}
        vals = [float(x["score"]) for x in items]
        lo, hi = min(vals), max(vals)
        span = (hi - lo) if (hi - lo) > 1e-9 else 1.0
        return {x["chunk_id"]: (float(x["score"]) - lo) / span for x in items}

    d_norm = _minmax(dense_ranked)
    s_norm = _minmax(sparse_ranked)
    by_id: Dict[str, Dict[str, Any]] = {}
    for item in dense_ranked + sparse_ranked:
        by_id.setdefault(item["chunk_id"], dict(item))

    combined = []
    for cid, base in by_id.items():
        score = 0.5 * d_norm.get(cid, 0.0) + 0.5 * s_norm.get(cid, 0.0)
        entry = dict(base)
        entry["score"] = round(score, 6)
        combined.append(entry)
    combined.sort(key=lambda x: x["score"], reverse=True)
    return combined


async def evaluate_generation(queries: List[Dict[str, Any]], chunk_map: Dict[str, Dict[str, Any]], results_by_cfg: Dict[str, Dict[str, List[str]]]) -> Dict[str, Any]:
    subset = [q for q in queries if q["id"] in {
        "q1_scaled_dot_product",
        "q3_bleu_wmt_en_de",
        "q8_gateway_error_code",
        "q12_iso_control_clause",
        "q15_platinum_sla",
    }]
    gen_summary: Dict[str, Any] = {}
    for cfg_name in ("A_Dense_BGE_M3", "F_Hybrid_RRF_Rerank"):
        faith_scores: List[float] = []
        rel_scores: List[float] = []
        latencies: List[float] = []
        for q in subset:
            top_ids = results_by_cfg[cfg_name][q["id"]][:5]
            top_chunks = [chunk_map[cid] for cid in top_ids if cid in chunk_map]
            context, _ = context_builder.build(top_chunks, max_chunks=5)

            t0 = time.perf_counter()
            answer = await llm_service.generate_response(q["query"], context)
            latencies.append((time.perf_counter() - t0) * 1000.0)

            ans_tokens = _content_tokens(answer)
            ctx_tokens = _content_tokens(context)
            exp_tokens = _content_tokens(q["expected_fact"])

            faith = (len(ans_tokens & ctx_tokens) / max(1, len(ans_tokens))) if ans_tokens else 0.0
            rel = (len(ans_tokens & exp_tokens) / max(1, len(exp_tokens))) if exp_tokens else 0.0
            faith_scores.append(faith)
            rel_scores.append(rel)

        gen_summary[cfg_name] = {
            "queries_evaluated": len(subset),
            "avg_faithfulness_token_grounding": round(float(np.mean(faith_scores)), 4),
            "avg_answer_relevancy_fact_recall": round(float(np.mean(rel_scores)), 4),
            "avg_generation_ms": round(float(np.mean(latencies)), 2),
        }
    return gen_summary


def main() -> int:
    print("Building reproducible multi-document evaluation corpus...")
    chunks = build_benchmark_corpus()
    queries = build_eval_queries(chunks)
    chunk_map = {c["chunk_id"]: c for c in chunks}
    print(f"Corpus ready: {len(chunks)} chunks | {len(queries)} labeled queries")

    print("\nLoading real models and indexing corpus vectors...")
    t_idx = time.perf_counter()
    doc_texts = [c["text"] for c in chunks]
    dense_vecs = np.asarray(dense_embedding_service.embed_documents(doc_texts), dtype=np.float32)
    sparse_vecs = sparse_embedding_service.embed_documents(doc_texts)
    bm25 = BM25Okapi([_tokens(t) for t in doc_texts])
    print(f"Corpus indexed (BGE-M3 + SPLADE++ + BM25) in {(time.perf_counter() - t_idx):.2f}s")

    # Warm reranker once before timing per-query rerank latency
    _ = reranker_service.rerank("warmup", chunks[:2], top_k=2)

    configs = [
        "A_Dense_BGE_M3",
        "B_Sparse_BM25",
        "C_Hybrid_Dense_BM25_RRF",
        "D_Hybrid_Dense_SPLADE_Sum",
        "E_Hybrid_Dense_SPLADE_RRF",
        "F_Hybrid_RRF_Rerank",
    ]
    metric_acc: Dict[str, List[Dict[str, float]]] = {c: [] for c in configs}
    ret_latencies: Dict[str, List[float]] = {c: [] for c in configs}
    rerank_latencies: Dict[str, List[float]] = {c: [] for c in configs}
    top_ids_by_cfg: Dict[str, Dict[str, List[str]]] = {c: {} for c in configs}

    for q in queries:
        q_text = q["query"]

        # Dense BGE-M3
        t0 = time.perf_counter()
        q_dense = np.asarray(dense_embedding_service.embed_query(q_text), dtype=np.float32)
        d_scores = dense_vecs @ q_dense
        dense_ranked = sorted(
            [{**chunks[i], "score": float(d_scores[i])} for i in range(len(chunks))],
            key=lambda x: x["score"],
            reverse=True,
        )[:30]
        dense_ms = (time.perf_counter() - t0) * 1000.0

        # BM25
        t1 = time.perf_counter()
        b_scores = bm25.get_scores(_tokens(q_text))
        bm25_ranked = sorted(
            [{**chunks[i], "score": float(b_scores[i])} for i in range(len(chunks)) if b_scores[i] > 0],
            key=lambda x: x["score"],
            reverse=True,
        )[:30]
        bm25_ms = (time.perf_counter() - t1) * 1000.0

        # SPLADE++
        t2 = time.perf_counter()
        q_sparse = sparse_embedding_service.embed_query(q_text)
        splade_ranked = sorted(
            [{**chunks[i], "score": sparse_dot(q_sparse, sparse_vecs[i])} for i in range(len(chunks))],
            key=lambda x: x["score"],
            reverse=True,
        )[:30]
        splade_ms = (time.perf_counter() - t2) * 1000.0

        # C: Dense + BM25 + RRF
        t3 = time.perf_counter()
        c_fused = reciprocal_rank_fusion({"dense": dense_ranked, "bm25": bm25_ranked}, k=60, max_candidates=25)
        c_ms = dense_ms + bm25_ms + (time.perf_counter() - t3) * 1000.0

        # D: Dense + SPLADE Sum
        t4 = time.perf_counter()
        d_fused = normalized_linear_fusion(dense_ranked, splade_ranked)
        d_ms = dense_ms + splade_ms + (time.perf_counter() - t4) * 1000.0

        # E: Dense + SPLADE + RRF
        t5 = time.perf_counter()
        e_fused = reciprocal_rank_fusion({"dense": dense_ranked, "sparse": splade_ranked}, k=60, max_candidates=25)
        e_ms = dense_ms + splade_ms + (time.perf_counter() - t5) * 1000.0

        # F: Dense + SPLADE + RRF + Cross-Encoder Rerank
        t6 = time.perf_counter()
        f_reranked = reranker_service.rerank(q_text, e_fused, top_k=10)
        f_rerank_ms = (time.perf_counter() - t6) * 1000.0

        outputs = {
            "A_Dense_BGE_M3": (dense_ranked, dense_ms, 0.0),
            "B_Sparse_BM25": (bm25_ranked, bm25_ms, 0.0),
            "C_Hybrid_Dense_BM25_RRF": (c_fused, c_ms, 0.0),
            "D_Hybrid_Dense_SPLADE_Sum": (d_fused, d_ms, 0.0),
            "E_Hybrid_Dense_SPLADE_RRF": (e_fused, e_ms, 0.0),
            "F_Hybrid_RRF_Rerank": (f_reranked, e_ms, f_rerank_ms),
        }

        for cfg, (ranked_list, r_ms, rr_ms) in outputs.items():
            ids = [x["chunk_id"] for x in ranked_list]
            top_ids_by_cfg[cfg][q["id"]] = ids
            metric_acc[cfg].append(compute_ir_metrics(ids, q["relevant_ids"]))
            ret_latencies[cfg].append(r_ms)
            rerank_latencies[cfg].append(rr_ms)

    summary: Dict[str, Any] = {
        "corpus_chunks": len(chunks),
        "queries_evaluated": len(queries),
        "retrieval_configs": {},
    }

    print("\n=== REAL MEASURED HYBRID RAG BENCHMARK RESULTS ===")
    header = f"{'Config':<28} | {'R@5':>6} | {'R@10':>6} | {'P@5':>6} | {'MRR':>6} | {'NDCG@5':>6} | {'Ret(ms)':>8} | {'Rerank(ms)':>10}"
    print(header)
    print("-" * len(header))

    for cfg in configs:
        rows = metric_acc[cfg]
        agg = {
            "recall@5": round(float(np.mean([r["recall@5"] for r in rows])), 4),
            "recall@10": round(float(np.mean([r["recall@10"] for r in rows])), 4),
            "precision@5": round(float(np.mean([r["precision@5"] for r in rows])), 4),
            "mrr": round(float(np.mean([r["mrr"] for r in rows])), 4),
            "ndcg@5": round(float(np.mean([r["ndcg@5"] for r in rows])), 4),
            "context_relevance": round(float(np.mean([r["context_relevance"] for r in rows])), 4),
            "retrieval_ms": round(float(np.mean(ret_latencies[cfg])), 2),
            "rerank_ms": round(float(np.mean(rerank_latencies[cfg])), 2),
        }
        summary["retrieval_configs"][cfg] = agg
        print(
            f"{cfg:<28} | {agg['recall@5']:>6.4f} | {agg['recall@10']:>6.4f} | "
            f"{agg['precision@5']:>6.4f} | {agg['mrr']:>6.4f} | {agg['ndcg@5']:>6.4f} | "
            f"{agg['retrieval_ms']:>8.2f} | {agg['rerank_ms']:>10.2f}"
        )

    if os.getenv("SKIP_LLM_EVAL", "").lower() != "true":
        print("\nEvaluating real Gemini generation grounding (Config A vs Config F)...")
        gen_metrics = asyncio.run(evaluate_generation(queries, chunk_map, top_ids_by_cfg))
        summary["generation_comparison"] = gen_metrics
        for k, v in gen_metrics.items():
            print(f"  {k}: {v}")

    out_path = Path(__file__).resolve().parent / "benchmark_results.json"
    out_path.write_text(json.dumps(summary, indent=2), encoding="utf-8")
    print(f"\nSaved full real benchmark report to: {out_path}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
