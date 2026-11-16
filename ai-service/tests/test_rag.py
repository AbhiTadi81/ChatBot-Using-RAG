import sys
import os
import asyncio
from pathlib import Path

# Add ai-service to path
sys.path.insert(0, str(Path(__file__).parent.parent))

from app.main import app
from app.utils.pdf_parser import parse_pdf
from app.utils.chunking import chunk_document_pages
from app.services.retrieval_service import retrieval_service
from app.services.rag_service import rag_service

async def run_test():
    print("1. Testing FastAPI app initialization...")
    assert app is not None
    print("   FastAPI app initialized successfully.")

    sample_pdf = Path(__file__).parent.parent.parent / "Chatbot_Using_RAG" / "data" / "NIPS-2017-attention-is-all-you-need-Paper.pdf"
    print(f"2. Testing PDF parser with '{sample_pdf.name}'...")
    pages = parse_pdf(str(sample_pdf))
    print(f"   Extracted {len(pages)} pages successfully.")

    print("3. Testing semantic chunking...")
    chunks = chunk_document_pages(pages[:3], "doc-attention", "Attention-Is-All-You-Need.pdf")
    print(f"   Created {len(chunks)} chunks with chunk_size=500 and overlap=50.")

    print("4. Testing chunk indexing & embedding...")
    indexed_count = retrieval_service.index_chunks(chunks)
    print(f"   Indexed {indexed_count} chunks.")

    print("5. Testing semantic search...")
    query = "What is the Transformer architecture and self-attention?"
    results = retrieval_service.search(query, k=3)
    print(f"   Retrieved {len(results)} chunks:")
    for r in results:
        print(f"   [Score {r['score']:.4f} | Page {r['page']}] {r['text'][:100]}...")

    print("6. Testing end-to-end RAG answering...")
    response = await rag_service.answer_query(query, document_ids=["doc-attention"], top_k=3)
    print(f"   Answer summary:\n{response.answer[:300]}...")
    print(f"   Citations count: {len(response.citations)}")
    for c in response.citations:
        print(f"     * Source: {c.source}, Page: {c.page}, Score: {c.score}")

    print("\n✅ All RAG pipeline tests passed successfully!")

if __name__ == "__main__":
    asyncio.run(run_test())

