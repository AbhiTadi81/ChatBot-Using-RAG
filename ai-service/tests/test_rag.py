import sys
import asyncio
import tempfile
from pathlib import Path
import fitz

# Add ai-service to path
sys.path.insert(0, str(Path(__file__).parent.parent))

from app.main import app
from app.utils.pdf_parser import parse_pdf
from app.utils.chunking import chunk_document_pages
from app.services.retrieval_service import retrieval_service
from app.services.rag_service import rag_service


def _create_sample_pdf(path: Path) -> None:
    doc = fitz.open()
    for idx, text in enumerate(
        [
            "Section 1: Transformer Architecture\n\n"
            "The Transformer relies entirely on self-attention mechanisms to draw global dependencies "
            "between input and output without recurrence or convolution.",
            "Section 2: Multi-Head Attention\n\n"
            "Multi-head attention allows the model to jointly attend to information from different "
            "representation subspaces at different positions using h=8 parallel heads with d_k=64.",
        ],
        start=1,
    ):
        page = doc.new_page()
        page.insert_text((50, 72), f"Page {idx}\n{text}", fontsize=11)
    doc.save(str(path))
    doc.close()


async def run_test():
    conversation_id = "0123456789abcdef01234567"
    namespace = f"conversation_{conversation_id}"
    print("1. Testing FastAPI app initialization...")
    assert app is not None
    print("   FastAPI app initialized successfully.")

    with tempfile.NamedTemporaryFile(suffix=".pdf", delete=False) as tmp:
        sample_pdf = Path(tmp.name)
    _create_sample_pdf(sample_pdf)

    try:
        print(f"2. Testing PDF parser with generated PDF...")
        pages = parse_pdf(str(sample_pdf))
        print(f"   Extracted {len(pages)} pages successfully.")
    finally:
        sample_pdf.unlink(missing_ok=True)

    print("3. Testing token-aware semantic chunking...")
    chunks = chunk_document_pages(
        pages[:3],
        "doc-attention",
        conversation_id,
        "Attention-Is-All-You-Need.pdf"
    )
    print(f"   Created {len(chunks)} token-bounded chunks (default target=600t, overlap=100t).")

    print("4. Testing dual-index Hybrid RAG indexing (BGE-M3 + SPLADE++)...")
    indexed_count = retrieval_service.index_chunks(chunks, namespace=namespace)
    print(f"   Indexed {indexed_count} chunks.")

    print("5. Testing Hybrid search (Dense + SPLADE++ + RRF + Cross-Encoder Rerank)...")
    query = "What is the Transformer architecture and self-attention?"
    results = retrieval_service.search(
        query,
        k=3,
        document_ids=["doc-attention"],
        namespace=namespace
    )
    print(f"   Retrieved {len(results)} chunks:")
    for r in results:
        print(
            f"   [Score {r['score']:.4f} | RRF {r.get('rrf_score')} | Sources {r.get('retrieval_sources')} | Page {r['page']}] {r['text'][:100]}..."
        )

    print("6. Testing end-to-end Hybrid RAG answering...")
    response = await rag_service.answer_query(
        query,
        conversation_id=conversation_id,
        document_ids=["doc-attention"],
        top_k=3
    )
    print(f"   Answer summary:\n{response.answer[:300]}...")
    print(f"   Citations count: {len(response.citations)}")
    for c in response.citations:
        print(f"     * Source: {c.source}, Page: {c.page}, Rerank: {c.rerank_score}, RRF: {c.rrf_score}, Match: {c.score}")

    print("7. Cleaning up temporary Pinecone namespace...")
    retrieval_service.delete_conversation(namespace=namespace)
    print("\n✅ All Hybrid RAG pipeline integration checks passed successfully!")

if __name__ == "__main__":
    asyncio.run(run_test())

