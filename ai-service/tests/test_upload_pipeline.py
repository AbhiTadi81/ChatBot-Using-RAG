#!/usr/bin/env python3
"""
Knowora Comprehensive Upload & Ingestion Pipeline Test Suite (15 Cases).

Tests Stage 1 upload validation/GridFS/job creation, Stage 2 background worker
ingestion + error handling, MongoDB/Pinecone state invariants, and failure simulations.
"""

import io
import json
import os
import subprocess
import sys
import tempfile
import time
from pathlib import Path
from types import SimpleNamespace

import bcrypt
import fitz
import pymongo
import requests

REPO_ROOT = Path(__file__).resolve().parents[2]
AI_SERVICE_ROOT = Path(__file__).resolve().parents[1]
TEST_API_BASE_URL = os.getenv("TEST_API_BASE_URL", "http://localhost:5000/api")
MONGO_URI = os.getenv("MONGODB_URI", "mongodb://127.0.0.1:27017/beyond_rag_saas")


def _make_pdf_bytes(pages: list[str]) -> bytes:
    doc = fitz.open()
    for idx, text in enumerate(pages, start=1):
        p = doc.new_page()
        p.insert_text((50, 72), f"Page {idx}\n{text}", fontsize=11)
    raw = doc.tobytes()
    doc.close()
    return raw


def _wait_for_doc_status(doc_id: str, headers: dict, timeout_s: float = 240.0) -> tuple[str, dict, list[str]]:
    seen: list[str] = []
    deadline = time.perf_counter() + timeout_s
    last_payload: dict = {}
    while time.perf_counter() < deadline:
        r = requests.get(f"{TEST_API_BASE_URL}/documents/{doc_id}/status", headers=headers, timeout=10)
        assert r.status_code == 200, f"Status fetch failed: {r.text}"
        last_payload = r.json()["data"]
        st = last_payload["ingestionStatus"]
        if st not in seen:
            seen.append(st)
        if st in ("COMPLETED", "FAILED"):
            return st, last_payload, seen
        time.sleep(1.5)
    raise AssertionError(f"Document {doc_id} timed out polling after {timeout_s}s (seen={seen}, last={last_payload})")


def run_node_failure_simulations() -> None:
    """Cases 8 & 9: Simulate MongoDB unavailable and GridFS upload failure cleanly."""
    script = r"""
const mongoose = require('mongoose');
const docController = require('./src/controllers/documentController');
const gridFsService = require('./src/services/gridFsService');
const Conversation = require('./src/models/Conversation');
const Document = require('./src/models/Document');

const makeRes = () => {
  const res = { statusCode: 200, body: null };
  res.status = (c) => { res.statusCode = c; return res; };
  res.json = (b) => { res.body = b; return res; };
  return res;
};

(async () => {
  // Case 8: MongoDB unavailable
  const origReady = mongoose.connection.readyState;
  Object.defineProperty(mongoose.connection, 'readyState', { value: 0, configurable: true });
  const r1 = makeRes();
  await docController.uploadDocument(
    { user: { _id: new mongoose.Types.ObjectId() }, headers: {}, body: {}, file: { originalname: 'a.pdf', mimetype: 'application/pdf', size: 10, buffer: Buffer.from('%PDF-1.4\n') } },
    r1,
    (e) => { throw e; }
  );
  if (r1.statusCode !== 503) throw new Error('Expected 503 when DB unavailable, got ' + r1.statusCode);
  Object.defineProperty(mongoose.connection, 'readyState', { value: origReady, configurable: true });

  // Case 9: GridFS upload failure (zero Document record created)
  Object.defineProperty(mongoose.connection, 'readyState', { value: 1, configurable: true });
  const origFind = Conversation.findOne;
  const origUpload = gridFsService.uploadPDF;
  const origDocCreate = Document.create;
  let docCreateCalled = false;
  Conversation.findOne = async () => ({ _id: new mongoose.Types.ObjectId(), status: 'ACTIVE', documentIds: { addToSet() {} }, save: async () => {} });
  gridFsService.uploadPDF = async () => { throw new Error('Simulated GridFS bucket write failure'); };
  Document.create = async () => { docCreateCalled = true; };

  let caught = null;
  await docController.uploadDocument(
    {
      user: { _id: new mongoose.Types.ObjectId() },
      headers: {},
      body: { conversationId: new mongoose.Types.ObjectId().toString() },
      file: { originalname: 'valid.pdf', mimetype: 'application/pdf', size: 12, buffer: Buffer.from('%PDF-1.4\nabc') }
    },
    makeRes(),
    (err) => { caught = err; }
  );
  Conversation.findOne = origFind;
  gridFsService.uploadPDF = origUpload;
  Document.create = origDocCreate;
  Object.defineProperty(mongoose.connection, 'readyState', { value: origReady, configurable: true });

  if (!caught || !caught.message.includes('GridFS bucket')) throw new Error('Expected GridFS error');
  if (docCreateCalled) throw new Error('Document.create must not run when GridFS fails');
  console.log('Node Cases 8 & 9 passed cleanly.');
})();
"""
    proc = subprocess.run(
        ["node", "-e", script],
        cwd=str(REPO_ROOT / "backend"),
        capture_output=True,
        text=True,
        check=True,
    )
    print(f"   {proc.stdout.strip()}")


def run_worker_failure_simulations() -> None:
    """Cases 11 & 12: Simulate embedding & Pinecone failures in BackgroundJobWorker without deleting GridFS PDF."""
    sys.path.insert(0, str(AI_SERVICE_ROOT))
    import app.workers.job_worker as jw
    from app.services import document_service, hybrid_retrieval_service

    class FakeResp:
        def __init__(self, payload=None, content=b""):
            self._payload = payload or {}
            self._content = content
            self.status_code = 200

        def raise_for_status(self):
            return None

        def iter_content(self, chunk_size=65536):
            yield self._content

        def json(self):
            return self._payload

        def close(self):
            return None

    worker = jw.BackgroundJobWorker()
    recorded_statuses = []
    valid_pdf = _make_pdf_bytes(["Sample ingestion failure simulation page text with extractable words."])

    orig_backend = worker._backend_request
    orig_dense = hybrid_retrieval_service.embedding_service.embed_documents
    orig_index = hybrid_retrieval_service.hybrid_retrieval_service.index

    class FailingIndex:
        def upsert(self, **kwargs):
            raise RuntimeError("Simulated Pinecone quota/connection error")

    try:
        def fake_backend(method, path, **kwargs):
            if "/file" in path:
                return FakeResp(content=valid_pdf)
            if "/ingestion" in path:
                recorded_statuses.append(kwargs.get("json", {}).get("status"))
            return FakeResp(payload={"status": "FAILED", "attempts": 1})

        worker._backend_request = fake_backend
        job = {
            "id": "job_sim_1",
            "type": "ingest_document",
            "documentId": "65f1a2b3c4d5e6f7a8b9c011",
            "conversationId": "65f1a2b3c4d5e6f7a8b9c012",
            "userId": "65f1a2b3c4d5e6f7a8b9c013",
            "filename": "sim.pdf",
            "attempts": 1,
        }

        # Case 11: Embedding API / model failure
        hybrid_retrieval_service.embedding_service.embed_documents = lambda texts: (_ for _ in ()).throw(RuntimeError("Simulated embedding failure"))
        try:
            worker._ingest_document(job)
            raise AssertionError("Expected embedding failure")
        except RuntimeError as exc:
            assert "Simulated embedding failure" in str(exc)

        # Case 12: Pinecone indexing failure
        hybrid_retrieval_service.embedding_service.embed_documents = lambda texts: [[0.1] * 1024 for _ in texts]
        hybrid_retrieval_service.hybrid_retrieval_service.index = FailingIndex()
        try:
            worker._ingest_document(job)
            raise AssertionError("Expected Pinecone failure")
        except RuntimeError as exc:
            assert "Vector indexing failed" in str(exc)
    finally:
        worker._backend_request = orig_backend
        hybrid_retrieval_service.embedding_service.embed_documents = orig_dense
        hybrid_retrieval_service.hybrid_retrieval_service.index = orig_index

    assert "EXTRACTING" in recorded_statuses and "COMPLETED" not in recorded_statuses
    print("   AI Worker Cases 11 & 12 (embedding & Pinecone failure containment) passed cleanly.")


def main() -> int:
    print("=================================================================")
    print("   KNOWORA 15-CASE UPLOAD & BACKGROUND INGESTION VERIFICATION    ")
    print("=================================================================")

    # Connect MongoDB & verify services
    assert requests.get(f"{TEST_API_BASE_URL}/health", timeout=5).status_code == 200
    assert requests.get("http://127.0.0.1:8000/health", timeout=5).status_code == 200

    mongo_client = pymongo.MongoClient(MONGO_URI)
    db = mongo_client["beyond_rag_saas"]

    # Case 14: Unauthenticated upload rejected cleanly with 401
    print("[Case 14] Unauthenticated upload rejection...")
    r_unauth = requests.post(
        f"{TEST_API_BASE_URL}/documents/upload",
        files={"file": ("small.pdf", _make_pdf_bytes(["hello"]), "application/pdf")},
        timeout=10,
    )
    assert r_unauth.status_code == 401, f"Expected 401, got {r_unauth.status_code}"
    print("   -> 401 Unauthorized returned as expected.")

    # Register & activate test user
    email = f"upload_test_{int(time.time())}@knowora.test"
    pwd = "UploadSecure2026!"
    r_reg = requests.post(
        f"{TEST_API_BASE_URL}/auth/register",
        json={"name": "Upload Tester", "email": email, "password": pwd, "confirmPassword": pwd},
        timeout=15,
    )
    assert r_reg.status_code == 201, f"Register failed: {r_reg.text}"
    otp_doc = db.otps.find_one({"email": email, "purpose": "verification"}, sort=[("createdAt", -1)])
    code = otp_doc.get("plainCode")
    if not code:
        for c in range(1000, 10000):
            if bcrypt.checkpw(str(c).encode(), otp_doc["otpHash"].encode()):
                code = str(c)
                break
    r_ver = requests.post(f"{TEST_API_BASE_URL}/auth/verify-otp", json={"email": email, "otp": code}, timeout=10)
    assert r_ver.status_code == 200
    token = r_ver.json()["data"]["token"]
    headers = {"Authorization": f"Bearer {token}"}

    # Create active conversation
    r_conv = requests.post(f"{TEST_API_BASE_URL}/chat/conversations", headers=headers, json={"title": "Upload Suite"}, timeout=10)
    assert r_conv.status_code == 201
    conv_id = r_conv.json()["data"]["_id"]

    created_doc_ids = []
    try:
        # Case 4: Invalid non-PDF & spoofed header
        print("[Case 4] Invalid file & spoofed %PDF- header...")
        r_txt = requests.post(
            f"{TEST_API_BASE_URL}/documents/upload",
            headers=headers,
            data={"conversationId": conv_id},
            files={"file": ("notes.txt", b"plain text", "text/plain")},
            timeout=10,
        )
        assert r_txt.status_code == 400
        r_spoof = requests.post(
            f"{TEST_API_BASE_URL}/documents/upload",
            headers=headers,
            data={"conversationId": conv_id},
            files={"file": ("spoof.pdf", b"NOT_A_PDF", "application/pdf")},
            timeout=10,
        )
        assert r_spoof.status_code == 400
        print("   -> Non-PDF and spoofed PDF rejected cleanly (400).")

        # Case 6: Empty PDF (0 bytes)
        print("[Case 6] Empty 0-byte PDF...")
        r_empty = requests.post(
            f"{TEST_API_BASE_URL}/documents/upload",
            headers=headers,
            data={"conversationId": conv_id},
            files={"file": ("empty.pdf", b"", "application/pdf")},
            timeout=10,
        )
        assert r_empty.status_code == 400
        print("   -> Empty 0-byte PDF rejected cleanly (400).")

        # Case 7: Oversized PDF (> 25 MB)
        print("[Case 7] Oversized >25MB PDF...")
        oversized = b"%PDF-1.4\n" + (b"0" * (26 * 1024 * 1024))
        r_big = requests.post(
            f"{TEST_API_BASE_URL}/documents/upload",
            headers=headers,
            data={"conversationId": conv_id},
            files={"file": ("too_big.pdf", oversized, "application/pdf")},
            timeout=30,
        )
        assert r_big.status_code == 400
        print("   -> Oversized PDF rejected cleanly by Multer/backend (400).")

        # Case 1 + Case 15: Small valid PDF returns HTTP 202 promptly while ingestion runs async
        print("[Cases 1 & 15] Small valid PDF immediate Stage 1 response + Stage 2 background completion...")
        small_pdf = _make_pdf_bytes([
            "Protocol Alpha-991 specifies zero-trust RAG ingestion using MongoDB GridFS and BGE-M3 dense vectors."
        ])
        t0 = time.perf_counter()
        r_up1 = requests.post(
            f"{TEST_API_BASE_URL}/documents/upload",
            headers=headers,
            data={"conversationId": conv_id},
            files={"file": ("small_valid.pdf", small_pdf, "application/pdf")},
            timeout=15,
        )
        upload_elapsed = time.perf_counter() - t0
        assert r_up1.status_code == 202, f"Expected 202, got {r_up1.status_code}: {r_up1.text}"
        up1_body = r_up1.json()
        assert up1_body["document"]["status"] == "UPLOADED"
        assert up1_body["jobId"]
        assert upload_elapsed < 5.0, f"Stage 1 upload took too long ({upload_elapsed:.2f}s)"
        doc1_id = up1_body["data"]["_id"]
        created_doc_ids.append(doc1_id)

        job1 = db.backgroundjobs.find_one({"documentId": pymongo.collection.ObjectId(doc1_id)})
        assert job1 is not None
        gfs1 = db["pdfs.files"].find_one({"_id": pymongo.collection.ObjectId(up1_body["data"]["gridFsFileId"])})
        assert gfs1 is not None

        st1, payload1, stages1 = _wait_for_doc_status(doc1_id, headers)
        assert st1 == "COMPLETED", f"Small PDF failed: {payload1}"
        print(f"   -> Small PDF uploaded in {upload_elapsed:.2f}s (202 UPLOADED), stages={stages1}, chunks={payload1['totalChunks']}")

        # Case 2 & Case 3: Larger multi-page PDF + multi-PDF upload in same conversation
        print("[Cases 2 & 3] Larger 20-page PDF + concurrent second PDF in same conversation...")
        large_pages = [
            f"Enterprise Engineering Chapter {i}: Knowora latency target is {10 + i}ms across Pinecone dual indexes."
            for i in range(1, 21)
        ]
        large_pdf = _make_pdf_bytes(large_pages)
        second_pdf = _make_pdf_bytes(["Addendum Note XZ-42: Dual index rollback preserves legacy taskwell."])

        r_up2 = requests.post(
            f"{TEST_API_BASE_URL}/documents/upload",
            headers=headers,
            data={"conversationId": conv_id},
            files={"file": ("large_20p.pdf", large_pdf, "application/pdf")},
            timeout=15,
        )
        r_up3 = requests.post(
            f"{TEST_API_BASE_URL}/documents/upload",
            headers=headers,
            data={"conversationId": conv_id},
            files={"file": ("addendum.pdf", second_pdf, "application/pdf")},
            timeout=15,
        )
        assert r_up2.status_code == 202 and r_up3.status_code == 202
        doc2_id = r_up2.json()["data"]["_id"]
        doc3_id = r_up3.json()["data"]["_id"]
        created_doc_ids.extend([doc2_id, doc3_id])

        st2, payload2, stages2 = _wait_for_doc_status(doc2_id, headers)
        st3, payload3, stages3 = _wait_for_doc_status(doc3_id, headers)
        assert st2 == "COMPLETED" and st3 == "COMPLETED"
        print(f"   -> Large 20p PDF COMPLETED ({payload2['totalPages']}p, {payload2['totalChunks']} chunks)")
        print(f"   -> Second concurrent PDF COMPLETED ({payload3['totalChunks']} chunks)")

        # Verify Hybrid RAG retrieval works across uploaded docs cleanly
        # Allow brief Pinecone serverless index visibility propagation + test explicit documentIds
        cits = []
        for _ in range(5):
            r_chat = requests.post(
                f"{TEST_API_BASE_URL}/chat",
                headers=headers,
                json={
                    "conversationId": conv_id,
                    "documentIds": [doc1_id, doc3_id],
                    "message": "What protocol does small_valid.pdf specify and what is Addendum Note XZ-42?",
                    "stream": False,
                },
                timeout=60,
            )
            assert r_chat.status_code == 200, f"Chat failed: {r_chat.text}"
            cits = r_chat.json()["data"].get("citations", [])
            if cits:
                break
            time.sleep(2)
        assert len(cits) >= 1, f"Expected >= 1 citation, got response: {r_chat.json()}"
        print(f"   -> Grounded chat answer generated with {len(cits)} citations.")

        # Case 5: Corrupted PDF (valid %PDF- header, unreadable body -> worker marks FAILED while keeping GridFS PDF)
        print("[Case 5] Corrupted PDF handling & GridFS file preservation...")
        corrupt_pdf = b"%PDF-1.4\n1 0 obj\n<<CORRUPTED_UNREADABLE_STREAM>>\n%%EOF"
        r_corrupt = requests.post(
            f"{TEST_API_BASE_URL}/documents/upload",
            headers=headers,
            data={"conversationId": conv_id},
            files={"file": ("corrupt.pdf", corrupt_pdf, "application/pdf")},
            timeout=15,
        )
        assert r_corrupt.status_code == 202
        corrupt_id = r_corrupt.json()["data"]["_id"]
        created_doc_ids.append(corrupt_id)
        corrupt_gfs_id = r_corrupt.json()["data"]["gridFsFileId"]
        st_c, payload_c, _ = _wait_for_doc_status(corrupt_id, headers)
        assert st_c == "FAILED", f"Expected FAILED for corrupted PDF, got {st_c}"
        assert payload_c.get("ingestionError")
        assert db["pdfs.files"].find_one({"_id": pymongo.collection.ObjectId(corrupt_gfs_id)}) is not None
        print(f"   -> Corrupted PDF marked FAILED with message '{payload_c['ingestionError'][:70]}' & GridFS preserved.")

        # Cases 8 & 9: MongoDB unavailable + GridFS failure
        print("[Cases 8 & 9] Backend DB & GridFS failure simulations...")
        run_node_failure_simulations()

        # Cases 11 & 12: AI worker embedding & Pinecone failure simulations
        print("[Cases 11 & 12] AI worker embedding & Pinecone failure simulations...")
        run_worker_failure_simulations()

        # Case 10: Simulate AI service failure handling during chat
        print("[Case 10] AI service unreachable resilience check (client error propagation)...")
        proc10 = subprocess.run(
            [
                "node",
                "-e",
                (
                    "const axios = require('axios'); "
                    "const c = require('./src/services/aiServiceClient'); "
                    "const orig = c.baseURL; c.baseURL = 'http://127.0.0.1:59999'; "
                    "c.chat({ query: 'hi', conversationId: '65f1a2b3c4d5e6f7a8b9c000', documentIds: ['d1'] })"
                    ".then(() => { process.exit(1); })"
                    ".catch((err) => { c.baseURL = orig; if (err.code === 'ECONNREFUSED') { console.log('   AI unreachable handled cleanly: ECONNREFUSED'); process.exit(0); } throw err; });"
                ),
            ],
            cwd=str(REPO_ROOT / "backend"),
            capture_output=True,
            text=True,
            check=True,
        )
        print(proc10.stdout.strip())

        # Case 13: End conversation -> upload rejected cleanly with 409
        print("[Case 13] Upload rejected on ended conversation...")
        r_end = requests.post(f"{TEST_API_BASE_URL}/chat/conversations/{conv_id}/end", headers=headers, timeout=10)
        assert r_end.status_code in (200, 202)
        r_closed_up = requests.post(
            f"{TEST_API_BASE_URL}/documents/upload",
            headers=headers,
            data={"conversationId": conv_id},
            files={"file": ("blocked.pdf", small_pdf, "application/pdf")},
            timeout=10,
        )
        assert r_closed_up.status_code == 409, f"Expected 409, got {r_closed_up.status_code}: {r_closed_up.text}"
        print(f"   -> Ended conversation upload rejected cleanly (409): {r_closed_up.json().get('message')}")
    finally:
        # Clean up test records & GridFS binaries & temporary conversation
        print("\nCleaning up test fixtures...")
        time.sleep(2)
        for d_id in created_doc_ids:
            doc_rec = db.documents.find_one({"_id": pymongo.collection.ObjectId(d_id)})
            if doc_rec and doc_rec.get("gridFsFileId"):
                db["pdfs.chunks"].delete_many({"files_id": doc_rec["gridFsFileId"]})
                db["pdfs.files"].delete_one({"_id": doc_rec["gridFsFileId"]})
            db.backgroundjobs.delete_many({"documentId": pymongo.collection.ObjectId(d_id)})
            db.documents.delete_one({"_id": pymongo.collection.ObjectId(d_id)})
        db.backgroundjobs.delete_many({"conversationId": pymongo.collection.ObjectId(conv_id)})
        db.messages.delete_many({"conversationId": pymongo.collection.ObjectId(conv_id)})
        db.conversations.delete_one({"_id": pymongo.collection.ObjectId(conv_id)})
        db.users.delete_many({"email": email})
        db.otps.delete_many({"email": email})

    print("\nALL 15 UPLOAD & INGESTION PIPELINE TEST CASES PASSED 100%!")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
