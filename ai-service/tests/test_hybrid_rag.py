import sys
from pathlib import Path
import types
import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.utils.chunking import chunk_document_pages, _token_length
from app.services.query_preprocessor import normalize_query
from app.services.fusion_service import reciprocal_rank_fusion
from app.services.reranker_service import RerankerService
from app.services.context_builder import context_builder
from app.services.hybrid_retrieval_service import HybridRetrievalService


def test_query_preprocessor_normalization():
    raw = "  What\u200b is  the\u00a0ﬁnancial   impact\n\tof\tRRF?  "
    cleaned = normalize_query(raw)
    assert "\u200b" not in cleaned
    assert "financial" in cleaned
    assert cleaned == "What is the financial impact of RRF?"


def test_token_chunking_bounds_overlap_and_deduplication():
    para_a = "Transformer self-attention computes scaled dot-product attention across queries, keys, and values. " * 25
    para_b = "Reciprocal rank fusion combines ranked retrieval lists using inverse rank offsets cleanly. " * 25
    duplicate_para = "Identical footer disclaimer text that appears verbatim twice."

    pages = [
        {"page": 1, "text": f"Section 1: Attention Architecture\n\n{para_a}\n\n{duplicate_para}"},
        {"page": 2, "text": f"Section 2: Hybrid Retrieval\n\n{duplicate_para}\n\n{para_b}"},
    ]
    chunks = chunk_document_pages(
        pages=pages,
        document_id="doc_test_1",
        conversation_id="65f1a2b3c4d5e6f7a8b9c0d1",
        source_name="architecture_spec.pdf",
        user_id="user_1",
        chunk_size=180,
        chunk_overlap=30,
    )

    assert len(chunks) >= 4
    seen_hashes = set()
    for ch in chunks:
        assert _token_length(ch["text"]) <= 200
        assert ch["conversation_id"] == "65f1a2b3c4d5e6f7a8b9c0d1"
        assert ch["document_id"] == "doc_test_1"
        assert ch["hash"] not in seen_hashes
        seen_hashes.add(ch["hash"])

    assert any(ch["section_heading"] == "Section 1: Attention Architecture" for ch in chunks)
    assert any(ch["section_heading"] == "Section 2: Hybrid Retrieval" for ch in chunks)


def test_reciprocal_rank_fusion_math_and_source_tracking():
    dense_list = [
        {"chunk_id": "c1", "text": "alpha", "score": 0.91, "page": 1, "document_id": "d1", "filename": "a.pdf"},
        {"chunk_id": "c2", "text": "beta", "score": 0.85, "page": 2, "document_id": "d1", "filename": "a.pdf"},
    ]
    sparse_list = [
        {"chunk_id": "c2", "text": "beta", "score": 14.2, "page": 2, "document_id": "d1", "filename": "a.pdf"},
        {"chunk_id": "c3", "text": "gamma", "score": 11.7, "page": 3, "document_id": "d1", "filename": "a.pdf"},
    ]

    fused = reciprocal_rank_fusion({"dense": dense_list, "sparse": sparse_list}, k=60, max_candidates=10)
    assert len(fused) == 3
    # c2 appears rank 2 in dense (1/62) and rank 1 in sparse (1/61) -> top fused score
    assert fused[0]["chunk_id"] == "c2"
    expected_c2_rrf = round((1.0 / 62.0) + (1.0 / 61.0), 6)
    assert fused[0]["rrf_score"] == expected_c2_rrf
    assert set(fused[0]["retrieval_sources"]) == {"dense", "sparse"}
    assert fused[0]["dense_score"] == 0.85
    assert fused[0]["sparse_score"] == 14.2


def test_reranker_service_orders_and_preserves_top_k(monkeypatch):
    reranker = RerankerService(provider="local", batch_size=2, timeout_seconds=5.0)
    candidates = [
        {"chunk_id": "c1", "text": "low relevance", "score": 0.9, "rrf_score": 0.03},
        {"chunk_id": "c2", "text": "exact answer passage", "score": 0.4, "rrf_score": 0.015},
        {"chunk_id": "c3", "text": "medium relevance", "score": 0.7, "rrf_score": 0.02},
    ]
    monkeypatch.setattr(reranker, "_score_local", lambda q, passages: [0.12, 0.96, 0.54])

    ranked = reranker.rerank("what is exact answer?", candidates, top_k=2)
    assert [r["chunk_id"] for r in ranked] == ["c2", "c3"]
    assert ranked[0]["rerank_score"] == 0.96
    assert ranked[0]["score"] == 0.96
    assert reranker.rerank("empty", [], top_k=5) == []


def test_context_builder_emits_hybrid_citations_and_respects_budget():
    chunks = [
        {
            "chunk_id": "c1",
            "document_id": "doc_1",
            "filename": "report.pdf",
            "page": 4,
            "section_heading": "Section 3: Revenue",
            "text": "Q3 operating revenue rose 24% YoY to $412M.",
            "rerank_score": 0.94,
            "rrf_score": 0.0325,
            "dense_score": 0.89,
            "sparse_score": 16.4,
            "retrieval_sources": ["dense", "sparse"],
        },
        {
            "chunk_id": "c2",
            "document_id": "doc_1",
            "filename": "report.pdf",
            "page": 5,
            "text": "X" * 30000,
            "rerank_score": 0.50,
        },
    ]

    context, citations = context_builder.build(chunks, max_chunks=5, max_total_chars=5000)
    assert len(citations) == 1
    assert citations[0].section_heading == "Section 3: Revenue"
    assert citations[0].rerank_score == 0.94
    assert citations[0].retrieval_sources == ["dense", "sparse"]
    assert "Document: report.pdf | Page: 4 | Section: Section 3: Revenue" in context


def test_hybrid_retrieval_modes_upserts_and_idempotent_cleanup(monkeypatch):
    import app.services.hybrid_retrieval_service as hrs

    monkeypatch.setattr(hrs.HybridRetrievalService, "_init_pinecone", lambda self: None)
    service = HybridRetrievalService()

    conv_id = "65f1a2b3c4d5e6f7a8b9c0d2"
    ns = f"conversation_{conv_id}"

    class FakeVectorIndex:
        def __init__(self, dense=True):
            self.dense = dense
            self.upserts = []
            self.deletes = []

        def upsert(self, vectors, namespace):
            self.upserts.append((namespace, vectors))

        def query(self, **kwargs):
            m1 = types.SimpleNamespace(
                id="c1",
                score=0.92 if self.dense else 12.1,
                metadata={
                    "conversation_id": conv_id,
                    "document_id": "doc_a",
                    "chunk_id": "c1",
                    "filename": "guide.pdf",
                    "page": 1,
                    "section_heading": "1. Intro",
                    "chunk_text": "Hybrid retrieval blends dense BGE-M3 and SPLADE++ sparse vectors.",
                },
            )
            m2 = types.SimpleNamespace(
                id="c2",
                score=0.81 if self.dense else 15.8,
                metadata={
                    "conversation_id": conv_id,
                    "document_id": "doc_a",
                    "chunk_id": "c2",
                    "filename": "guide.pdf",
                    "page": 2,
                    "section_heading": "2. RRF",
                    "chunk_text": "Reciprocal Rank Fusion (RRF) uses constant k=60 across rankers.",
                },
            )
            return types.SimpleNamespace(matches=[m1, m2] if self.dense else [m2, m1])

        def delete(self, **kwargs):
            self.deletes.append(kwargs)
            if kwargs.get("delete_all") and len(self.deletes) > 1:
                raise RuntimeError("404 Namespace not found")

    fake_dense = FakeVectorIndex(dense=True)
    fake_sparse = FakeVectorIndex(dense=False)
    service.index = fake_dense
    service.sparse_index = fake_sparse

    monkeypatch.setattr(hrs.embedding_service, "embed_documents", lambda texts: [[0.1] * 1024 for _ in texts])
    monkeypatch.setattr(hrs.embedding_service, "embed_query", lambda q: [0.1] * 1024)
    monkeypatch.setattr(
        hrs.sparse_embedding_service,
        "embed_documents",
        lambda texts: [{"indices": [10, 42], "values": [1.5, 0.8]} for _ in texts],
    )
    monkeypatch.setattr(
        hrs.sparse_embedding_service,
        "embed_query",
        lambda q: {"indices": [10, 42], "values": [1.5, 0.8]},
    )
    monkeypatch.setattr(
        hrs.reranker_service,
        "rerank",
        lambda q, cands, top_k=8: [{**c, "rerank_score": 0.99 - i * 0.1, "score": 0.99 - i * 0.1} for i, c in enumerate(cands[:top_k])],
    )

    chunks = [
        {
            "chunk_id": "c1",
            "document_id": "doc_a",
            "conversation_id": conv_id,
            "user_id": "u1",
            "filename": "guide.pdf",
            "page": 1,
            "text": "Hybrid retrieval blends dense BGE-M3 and SPLADE++ sparse vectors.",
        }
    ]
    count = service.index_chunks(chunks, namespace=ns)
    assert count == 1
    assert len(fake_dense.upserts[0][1][0]["values"]) == 1024
    assert fake_sparse.upserts[0][1][0]["sparse_values"]["indices"] == [10, 42]

    for mode in ("dense", "sparse", "hybrid_no_rerank", "hybrid", "dense_bm25"):
        res = service.search_with_metrics("RRF SPLADE", k=2, document_ids=["doc_a"], namespace=ns, mode=mode)
        assert len(res["chunks"]) >= 1
        assert res["metrics"]["mode"] == mode

    service.delete_document("doc_a", namespace=ns)
    service.delete_conversation(namespace=ns)
    service.delete_conversation(namespace=ns)  # idempotent 404 check
    assert len(fake_dense.deletes) == 3
    assert len(fake_sparse.deletes) == 3


@pytest.mark.asyncio
async def test_llm_service_async_google_genai_generation():
    from app.services.llm_service import LLMService

    class FakeAsyncModels:
        async def generate_content(self, *, model, contents):
            assert model == "test-model"
            assert contents
            return types.SimpleNamespace(text="generated answer")

        async def generate_content_stream(self, *, model, contents):
            assert model == "test-model"
            assert contents

            async def _gen():
                for text in ("generated ", "answer"):
                    yield types.SimpleNamespace(text=text)

            return _gen()

    service = LLMService.__new__(LLMService)
    service._model_name = "test-model"
    service._gemini_model = types.SimpleNamespace(
        aio=types.SimpleNamespace(models=FakeAsyncModels())
    )

    assert await service.generate_response("question", "context") == "generated answer"
    tokens = [token async for token in service.stream_response("question", "context")]
    assert "".join(tokens) == "generated answer"
