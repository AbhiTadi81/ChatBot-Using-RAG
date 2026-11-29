import sys
from pathlib import Path
from types import SimpleNamespace

import pytest

sys.path.insert(0, str(Path(__file__).parent.parent))

from app.core.conversation import conversation_namespace
from app.services.retrieval_service import RetrievalService


CONVERSATION_ID = "0123456789abcdef01234567"


class FakeIndex:
    def __init__(self, matches):
        self.matches = matches
        self.query_kwargs = None

    def query(self, **kwargs):
        self.query_kwargs = kwargs
        return SimpleNamespace(matches=self.matches)


def test_conversation_namespace_requires_a_mongo_object_id():
    assert conversation_namespace(CONVERSATION_ID) == f"conversation_{CONVERSATION_ID}"
    with pytest.raises(ValueError):
        conversation_namespace("user_123")


def test_search_filters_by_namespace_conversation_and_selected_documents(monkeypatch):
    service = RetrievalService()
    service.sparse_index = None
    service.index = FakeIndex([
        SimpleNamespace(
            id="matching-chunk",
            score=0.9,
            metadata={
                "conversation_id": CONVERSATION_ID,
                "document_id": "doc-1",
                "text": "Relevant content",
                "source": "paper.pdf",
                "page": 2
            }
        ),
        SimpleNamespace(
            id="foreign-chunk",
            score=0.99,
            metadata={
                "conversation_id": "fedcba987654321001234567",
                "document_id": "doc-1",
                "text": "Must not leak",
                "source": "other.pdf",
                "page": 1
            }
        )
    ])
    monkeypatch.setattr(
        "app.services.retrieval_service.embedding_service.embed_query",
        lambda query: [0.1, 0.2]
    )
    monkeypatch.setattr(
        "app.services.hybrid_retrieval_service.reranker_service.rerank",
        lambda query, candidates, top_k=8: candidates[:top_k]
    )

    results = service.search(
        "question",
        document_ids=["doc-1"],
        namespace=conversation_namespace(CONVERSATION_ID)
    )

    assert [item["chunk_id"] for item in results] == ["matching-chunk"]
    assert service.index.query_kwargs["namespace"] == conversation_namespace(CONVERSATION_ID)
    assert service.index.query_kwargs["filter"] == {
        "$and": [
            {"conversation_id": {"$eq": CONVERSATION_ID}},
            {"document_id": {"$in": ["doc-1"]}}
        ]
    }


def test_search_returns_no_chunks_when_no_documents_are_selected(monkeypatch):
    service = RetrievalService()
    monkeypatch.setattr(
        "app.services.retrieval_service.embedding_service.embed_query",
        lambda query: pytest.fail("Embedding should not run without selected documents")
    )

    assert service.search(
        "question",
        document_ids=[],
        namespace=conversation_namespace(CONVERSATION_ID)
    ) == []
