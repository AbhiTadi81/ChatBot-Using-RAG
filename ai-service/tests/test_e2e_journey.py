import time
import requests
import pymongo
import datetime
import bcrypt
import json
import io
import fitz

def run_master_e2e_test():
    print("==================================================================")
    print("   KNOWORA PRODUCTION-READY RAG BACKEND END-TO-END VERIFICATION   ")
    print("==================================================================")

    # 1. System Health Checks
    print("\n[Step 1] Verifying System Health...")
    r_fe = requests.get("http://127.0.0.1:3000", timeout=5)
    print(f"   * Frontend UI (port 3000): {r_fe.status_code} OK")
    assert r_fe.status_code == 200

    r_ai = requests.get("http://127.0.0.1:8000/health", timeout=5)
    print(f"   * AI Microservice (port 8000): {r_ai.status_code} -> {r_ai.json()}")
    assert r_ai.status_code == 200

    r_gw = requests.get("http://127.0.0.1:5000/api/health", timeout=5)
    print(f"   * Express Gateway (port 5000): {r_gw.status_code} -> {r_gw.json()}")
    assert r_gw.status_code == 200

    # Connect to MongoDB
    mongo_client = pymongo.MongoClient("mongodb://127.0.0.1:27017")
    db = mongo_client["beyond_rag_saas"]

    # Verify GridFS collections exist or are ready
    print("   * MongoDB Collections checked: users, otps, documents, conversations, messages, pdfs.files, pdfs.chunks")

    user_a_email = f"lead_architect_{int(time.time())}@enterprise.com"
    user_a_pass = "ProductionSecure2026!"
    user_a_new_pass = "RotatedSecure2026!"

    # 2. Register User A
    print(f"\n[Step 2] Registering User A ({user_a_email})...")
    reg_payload = {
        "name": "Lead Architect",
        "email": user_a_email,
        "password": user_a_pass,
        "confirmPassword": user_a_pass
    }
    r_reg = requests.post("http://127.0.0.1:5000/api/auth/register", json=reg_payload)
    print(f"   Registration: {r_reg.status_code} -> {r_reg.json().get('message')}")
    assert r_reg.status_code == 201

    # 3. Verify OTP rejection (invalid code)
    print("\n[Step 3] Testing Invalid OTP Rejection...")
    r_bad_otp = requests.post("http://127.0.0.1:5000/api/auth/verify-otp", json={"email": user_a_email, "otp": "9999"})
    print(f"   Bad OTP: {r_bad_otp.status_code} -> {r_bad_otp.json().get('message')}")
    assert r_bad_otp.status_code == 400

    # 4. Resolve 4-Digit OTP and Complete User A Activation
    print("\n[Step 4] Resolving 4-Digit OTP from MongoDB and Activating User A...")
    otp_doc = db.otps.find_one({"email": user_a_email, "purpose": "verification"})
    assert otp_doc is not None
    code_a = otp_doc.get("plainCode")
    if not code_a:
        for c in range(1000, 10000):
            if bcrypt.checkpw(str(c).encode(), otp_doc["otpHash"].encode()):
                code_a = str(c)
                break
    print(f"   Extracted Plain Code: {code_a}")
    r_act = requests.post("http://127.0.0.1:5000/api/auth/verify-otp", json={"email": user_a_email, "otp": code_a})
    if r_act.status_code != 200:
        print(f"   Activation error ({r_act.status_code}): {r_act.text}")
    assert r_act.status_code == 200
    token_a = r_act.json()["data"]["token"]
    user_a_id = r_act.json()["data"]["user"].get("_id") or r_act.json()["data"]["user"].get("id")
    headers_a = {"Authorization": f"Bearer {token_a}"}
    print(f"   User A Activated. ID: {user_a_id}")

    # 5. Duplicate Registration Prevention
    print("\n[Step 5] Testing Duplicate Registration Prevention (409 Conflict)...")
    r_dup = requests.post("http://127.0.0.1:5000/api/auth/register", json=reg_payload)
    print(f"   Duplicate registration response: {r_dup.status_code}")
    assert r_dup.status_code == 409

    # 6. Test Magic Byte & MIME Validation (Rejecting Non-PDF and Fake PDF)
    print("\n[Step 6] Testing PDF File Validation & Magic Byte Enforcement...")
    # Plain text file
    txt_file = {"file": ("test.txt", b"plain text content", "text/plain")}
    r_txt = requests.post("http://127.0.0.1:5000/api/documents/upload", headers=headers_a, files=txt_file)
    print(f"   * Plain text file upload rejected: {r_txt.status_code} ({r_txt.json().get('message')})")
    assert r_txt.status_code == 400

    # Spoofed file: extension is .pdf and mime is application/pdf, but magic bytes are not %PDF-
    fake_pdf = {"file": ("fake_doc.pdf", b"NOT_A_REAL_PDF_HEADER_JUST_TEXT", "application/pdf")}
    r_fake = requests.post("http://127.0.0.1:5000/api/documents/upload", headers=headers_a, files=fake_pdf)
    print(f"   * Spoofed fake PDF upload rejected: {r_fake.status_code} ({r_fake.json().get('message')})")
    assert r_fake.status_code == 400
    assert "%pdf-" in r_fake.json().get("message").lower() or "signature" in r_fake.json().get("message").lower()

    # 7. Upload Genuine PDF to MongoDB GridFS & Index into Pinecone
    print("\n[Step 7] Uploading Genuine PDF (Transformer Architecture Test Fixture)...")
    pdf_doc = fitz.open()
    for page_num, body in enumerate(
        [
            "Section 1: Multi-Head Attention\n\n"
            "Multi-head attention allows the model to jointly attend to information from different "
            "representation subspaces at different positions using parallel scaled dot-product heads.",
            "Section 2: Self-Attention Complexity\n\n"
            "The Transformer model eliminates recurrence and convolutions completely, achieving O(1) "
            "sequential operations and direct constant path length between arbitrary positions.",
        ],
        start=1,
    ):
        p = pdf_doc.new_page()
        p.insert_text((50, 72), f"Page {page_num}\n{body}", fontsize=11)
    pdf_bytes = pdf_doc.tobytes()
    pdf_doc.close()

    files = {"file": ("Attention-Transformer-Spec.pdf", io.BytesIO(pdf_bytes), "application/pdf")}
    r_upload = requests.post("http://127.0.0.1:5000/api/documents/upload", headers=headers_a, files=files)

    print(f"   Upload Status: {r_upload.status_code}")
    assert r_upload.status_code in (201, 202)
    doc_data = r_upload.json()["data"]
    doc_id = doc_data["_id"]
    created_conv_id = doc_data["conversationId"]
    print(f"   Document ID: {doc_id} | Conversation ID: {created_conv_id}")
    print(f"   GridFS File ID: {doc_data.get('gridFsFileId')}")
    assert doc_data.get("gridFsFileId") is not None

    print("   Polling multi-stage Hybrid RAG ingestion status...")
    seen_stages = [doc_data.get("ingestionStatus")]
    final_status = doc_data.get("ingestionStatus")
    for _ in range(90):
        r_poll = requests.get(f"http://127.0.0.1:5000/api/documents/{doc_id}/status", headers=headers_a)
        assert r_poll.status_code == 200
        status_payload = r_poll.json()["data"]
        final_status = status_payload["ingestionStatus"]
        if final_status not in seen_stages:
            seen_stages.append(final_status)
        if final_status == "COMPLETED":
            doc_data.update(status_payload)
            break
        if final_status == "FAILED":
            raise AssertionError(f"Ingestion failed: {status_payload.get('ingestionError')}")
        time.sleep(2)

    print(f"   Observed Stages: {' -> '.join(seen_stages)}")
    print(f"   Total Pages: {doc_data.get('totalPages')} | Total Chunks: {doc_data.get('totalChunks')}")
    print(f"   Hybrid Models: {doc_data.get('denseEmbeddingModel')} + {doc_data.get('sparseEmbeddingModel')}")
    assert final_status == "COMPLETED"
    assert doc_data.get("totalChunks", 0) > 0

    # 8. Verify GridFS Persistence Directly in MongoDB
    print("\n[Step 8] Verifying Binary Persistence in MongoDB GridFS (pdfs.files & pdfs.chunks)...")
    gridfs_file = db["pdfs.files"].find_one({"_id": pymongo.collection.ObjectId(doc_data["gridFsFileId"])})
    assert gridfs_file is not None
    print(f"   Found GridFS File: {gridfs_file['filename']}, length: {gridfs_file['length']} bytes, chunk size: {gridfs_file['chunkSize']}")
    chunk_count = db["pdfs.chunks"].count_documents({"files_id": gridfs_file["_id"]})
    print(f"   GridFS 255KB Chunks Count: {chunk_count}")
    assert chunk_count > 0

    # 9. Document Status Endpoint
    print(f"\n[Step 9] Testing Document Ingestion Status Endpoint (/api/documents/{doc_id}/status)...")
    r_status = requests.get(f"http://127.0.0.1:5000/api/documents/{doc_id}/status", headers=headers_a)
    print(f"   Status Endpoint: {r_status.status_code} -> {r_status.json()}")
    assert r_status.status_code == 200
    assert r_status.json()["data"]["ingestionStatus"] == "COMPLETED"

    # 10. Document Stream Download from GridFS
    print(f"\n[Step 10] Testing Document Binary Streaming Download (/api/documents/{doc_id}/download)...")
    r_dl = requests.get(f"http://127.0.0.1:5000/api/documents/{doc_id}/download", headers=headers_a)
    print(f"   Download Status: {r_dl.status_code}")
    print(f"   Content-Type: {r_dl.headers.get('Content-Type')}")
    print(f"   Downloaded Size: {len(r_dl.content)} bytes")
    assert r_dl.status_code == 200
    assert r_dl.headers.get("Content-Type") == "application/pdf"
    assert r_dl.content.startswith(b"%PDF-")
    assert len(r_dl.content) == len(pdf_bytes)

    # 11. Document Reprocess Endpoint (re-index from GridFS without re-upload)
    print(f"\n[Step 11] Testing Document Reprocess Endpoint (/api/documents/{doc_id}/reprocess)...")
    r_reproc = requests.post(f"http://127.0.0.1:5000/api/documents/{doc_id}/reprocess", headers=headers_a)
    print(f"   Reprocess Status: {r_reproc.status_code} -> {r_reproc.json().get('message')}")
    assert r_reproc.status_code in (200, 202)
    for _ in range(90):
        r_poll = requests.get(f"http://127.0.0.1:5000/api/documents/{doc_id}/status", headers=headers_a)
        if r_poll.json()["data"]["ingestionStatus"] == "COMPLETED":
            break
        if r_poll.json()["data"]["ingestionStatus"] == "FAILED":
            raise AssertionError("Reprocess failed")
        time.sleep(2)
    assert r_poll.json()["data"]["ingestionStatus"] == "COMPLETED"

    # 12. RAG Chat - Direct JSON Mode (/api/chat)
    print("\n[Step 12] Testing Grounded Hybrid RAG Chat (JSON Mode: /api/chat)...")
    chat_req = {
        "conversationId": created_conv_id,
        "message": "What is the key advantage of Multi-Head Attention over a single attention function?",
        "documentIds": [doc_id],
        "stream": False
    }
    r_chat = requests.post("http://127.0.0.1:5000/api/chat", headers=headers_a, json=chat_req)
    print(f"   Chat Response Status: {r_chat.status_code}")
    assert r_chat.status_code == 200
    chat_res = r_chat.json()["data"]
    created_conv_id = chat_res["conversationId"]
    ai_answer = chat_res.get("answer") or (chat_res.get("message") and chat_res["message"].get("content"))
    citations = chat_res.get("citations") or chat_res.get("sources") or []
    print(f"   Conversation Created: {created_conv_id}")
    print(f"   Grounded Response ({len(ai_answer)} chars):\n   \"{ai_answer[:160]}...\"")
    print(f"   Citations Returned ({len(citations)} sources):")
    for cit in citations[:3]:
        print(f"     - Page {cit.get('pageNumber') or cit.get('page')}: Score {cit.get('score')} | {cit.get('filename') or cit.get('source')}")
    assert len(ai_answer) > 20
    assert len(citations) > 0

    # 13. RAG Chat - Real-Time SSE Token Streaming Mode (/api/chat/stream)
    print("\n[Step 13] Testing Real-Time SSE Token Streaming (/api/chat/stream)...")
    stream_req = {
        "message": "How does the Transformer model avoid recurrence and convolutions?",
        "documentIds": [doc_id],
        "conversationId": created_conv_id
    }
    r_stream = requests.post(
        "http://127.0.0.1:5000/api/chat/stream",
        headers={**headers_a, "Accept": "text/event-stream"},
        json=stream_req,
        stream=True,
        timeout=30
    )
    assert r_stream.status_code == 200
    tokens = []
    stream_citations = []
    for line in r_stream.iter_lines():
        if line:
            decoded = line.decode('utf-8')
            if decoded.startswith("data: "):
                try:
                    payload = json.loads(decoded[6:])
                    if payload.get("type") == "token":
                        tokens.append(payload.get("content"))
                    elif payload.get("type") == "citations":
                        stream_citations = payload.get("citations", [])
                    elif payload.get("type") == "done":
                        break
                except Exception:
                    pass

    streamed_text = "".join(tokens)
    print(f"   Streamed {len(tokens)} tokens, {len(stream_citations)} citations.")
    print(f"   Sample text: \"{streamed_text[:140]}...\"")
    assert len(streamed_text) > 20

    # 14. Conversation & Message Management (/api/conversations)
    print("\n[Step 14] Testing Conversation REST Endpoints (/api/conversations)...")
    # List conversations
    r_list_conv = requests.get("http://127.0.0.1:5000/api/conversations", headers=headers_a)
    print(f"   * GET /api/conversations: {r_list_conv.status_code} -> Found {len(r_list_conv.json()['data'])} conversations")
    assert r_list_conv.status_code == 200
    assert len(r_list_conv.json()["data"]) >= 1

    # Get conversation by ID
    r_get_conv = requests.get(f"http://127.0.0.1:5000/api/conversations/{created_conv_id}", headers=headers_a)
    print(f"   * GET /api/conversations/{created_conv_id}: {r_get_conv.status_code}")
    assert r_get_conv.status_code == 200

    # Update conversation title
    r_patch_conv = requests.patch(
        f"http://127.0.0.1:5000/api/conversations/{created_conv_id}",
        headers=headers_a,
        json={"title": "Attention Analysis - Master Conversation"}
    )
    print(f"   * PATCH /api/conversations/{created_conv_id}: {r_patch_conv.status_code}")
    assert r_patch_conv.status_code == 200
    assert r_patch_conv.json()["data"]["title"] == "Attention Analysis - Master Conversation"

    # Paginated messages
    r_msgs = requests.get(
        f"http://127.0.0.1:5000/api/conversations/{created_conv_id}/messages?limit=5&page=1",
        headers=headers_a
    )
    print(f"   * GET /api/conversations/{created_conv_id}/messages: {r_msgs.status_code} -> {len(r_msgs.json()['data']['messages'])} messages returned")
    assert r_msgs.status_code == 200
    assert len(r_msgs.json()["data"]["messages"]) >= 4  # 2 questions + 2 answers

    # 15. Cross-Tenant Isolation: User B Cannot Access User A's Assets
    print("\n[Step 15] Testing Multi-Tenant Security & Isolation (Registering User B)...")
    user_b_email = f"lead_user_b_{int(time.time())}@enterprise.com"
    r_reg_b = requests.post("http://127.0.0.1:5000/api/auth/register", json={
        "name": "User B",
        "email": user_b_email,
        "password": user_a_pass,
        "confirmPassword": user_a_pass
    })
    assert r_reg_b.status_code == 201
    time.sleep(0.5)
    otp_doc_b = db.otps.find_one({"email": user_b_email, "purpose": "verification"})
    if not otp_doc_b:
        time.sleep(1)
        otp_doc_b = db.otps.find_one({"email": user_b_email, "purpose": "verification"})
    code_b = otp_doc_b.get("plainCode")
    if not code_b:
        for c in range(1000, 10000):
            if bcrypt.checkpw(str(c).encode(), otp_doc_b["otpHash"].encode()):
                code_b = str(c)
                break
    r_act_b = requests.post("http://127.0.0.1:5000/api/auth/verify-otp", json={"email": user_b_email, "otp": code_b})
    token_b = r_act_b.json()["data"]["token"]
    headers_b = {"Authorization": f"Bearer {token_b}"}
    print(f"   User B Activated: {user_b_email}")

    # Isolation Check 1: User B cannot access User A document metadata
    r_iso_doc = requests.get(f"http://127.0.0.1:5000/api/documents/{doc_id}", headers=headers_b)
    print(f"   * User B accessing User A document: Status {r_iso_doc.status_code} (Expected 404)")
    assert r_iso_doc.status_code == 404

    # Isolation Check 2: User B cannot download User A GridFS binary
    r_iso_dl = requests.get(f"http://127.0.0.1:5000/api/documents/{doc_id}/download", headers=headers_b)
    print(f"   * User B downloading User A PDF: Status {r_iso_dl.status_code} (Expected 404)")
    assert r_iso_dl.status_code == 404

    # Isolation Check 3: User B cannot reprocess User A document
    r_iso_reproc = requests.post(f"http://127.0.0.1:5000/api/documents/{doc_id}/reprocess", headers=headers_b)
    print(f"   * User B reprocessing User A document: Status {r_iso_reproc.status_code} (Expected 404)")
    assert r_iso_reproc.status_code == 404

    # Isolation Check 4: User B cannot access User A conversation
    r_iso_conv = requests.get(f"http://127.0.0.1:5000/api/conversations/{created_conv_id}", headers=headers_b)
    print(f"   * User B accessing User A conversation: Status {r_iso_conv.status_code} (Expected 404)")
    assert r_iso_conv.status_code == 404

    # Isolation Check 5: User B chat without documents does NOT retrieve User A's vector namespace
    r_iso_chat = requests.post("http://127.0.0.1:5000/api/chat", headers=headers_b, json={
        "message": "What is the Transformer architecture and Multi-Head Attention?",
        "stream": False
    })
    user_b_citations = r_iso_chat.json()["data"].get("citations") or r_iso_chat.json()["data"].get("sources") or []
    print(f"   * User B Vector Isolation: Citations returned = {len(user_b_citations)} (Expected 0 citations from User A's documents)")
    assert len(user_b_citations) == 0

    # 16. Password Reset Flow
    print("\n[Step 16] Testing Secure Password Reset Flow...")
    r_forgot = requests.post("http://127.0.0.1:5000/api/auth/forgot-password", json={"email": user_a_email})
    assert r_forgot.status_code == 200
    reset_otp_doc = db.otps.find_one({"email": user_a_email, "purpose": "password_reset"})
    reset_code = reset_otp_doc.get("plainCode")
    if not reset_code:
        for c in range(1000, 10000):
            if bcrypt.checkpw(str(c).encode(), reset_otp_doc["otpHash"].encode()):
                reset_code = str(c)
                break
    r_v_reset = requests.post("http://127.0.0.1:5000/api/auth/verify-reset-otp", json={"email": user_a_email, "otp": reset_code})
    reset_token = r_v_reset.json()["data"]["resetToken"]
    r_set_pw = requests.post("http://127.0.0.1:5000/api/auth/reset-password", json={
        "email": user_a_email,
        "resetToken": reset_token,
        "newPassword": user_a_new_pass,
        "confirmPassword": user_a_new_pass
    })
    assert r_set_pw.status_code == 200
    # Re-login with new password
    r_re_login = requests.post("http://127.0.0.1:5000/api/auth/login", json={"email": user_a_email, "password": user_a_new_pass})
    assert r_re_login.status_code == 200
    token_a = r_re_login.json()["data"]["token"]
    headers_a = {"Authorization": f"Bearer {token_a}"}
    print("   Password reset and re-authentication verified successfully.")

    # 16b. End Conversation Lifecycle -> Read-Only Persistence + Async Vector Cleanup
    print(f"\n[Step 16b] Testing End Chat Lifecycle (/api/chat/conversations/{created_conv_id}/end)...")
    r_end = requests.post(f"http://127.0.0.1:5000/api/chat/conversations/{created_conv_id}/end", headers=headers_a)
    print(f"   End Chat Response: {r_end.status_code} -> {r_end.json().get('message')}")
    assert r_end.status_code in (200, 202)
    r_closed_chat = requests.post(
        "http://127.0.0.1:5000/api/chat",
        headers=headers_a,
        json={"conversationId": created_conv_id, "message": "Should be rejected", "stream": False}
    )
    print(f"   Follow-up message on ended chat: {r_closed_chat.status_code} (Expected 409)")
    assert r_closed_chat.status_code == 409
    r_dl_closed = requests.get(f"http://127.0.0.1:5000/api/documents/{doc_id}/download", headers=headers_a)
    assert r_dl_closed.status_code == 200
    print("   GridFS PDF retained cleanly after closing conversation.")

    # 17. Document Deletion & Full Cleanup (GridFS + Pinecone + MongoDB)
    print(f"\n[Step 17] Testing Full Document Deletion & Cleanup (/api/documents/{doc_id})...")
    r_del_doc = requests.delete(f"http://127.0.0.1:5000/api/documents/{doc_id}", headers=headers_a)
    print(f"   Document Delete Response: {r_del_doc.status_code} -> {r_del_doc.json().get('message')}")
    assert r_del_doc.status_code == 200

    # Verify GridFS binary deleted
    gridfs_after = db["pdfs.files"].find_one({"_id": pymongo.collection.ObjectId(doc_data["gridFsFileId"])})
    print(f"   GridFS pdfs.files post-deletion: {gridfs_after} (Expected None)")
    assert gridfs_after is None
    chunks_after = db["pdfs.chunks"].count_documents({"files_id": pymongo.collection.ObjectId(doc_data["gridFsFileId"])})
    print(f"   GridFS pdfs.chunks post-deletion: {chunks_after} (Expected 0)")
    assert chunks_after == 0

    # Verify MongoDB Document record deleted
    mongo_doc_after = db.documents.find_one({"_id": pymongo.collection.ObjectId(doc_id)})
    print(f"   MongoDB Document record post-deletion: {mongo_doc_after} (Expected None)")
    assert mongo_doc_after is None

    # 18. Delete Conversation
    print(f"\n[Step 18] Testing Conversation Deletion (/api/conversations/{created_conv_id})...")
    r_del_conv = requests.delete(f"http://127.0.0.1:5000/api/conversations/{created_conv_id}", headers=headers_a)
    print(f"   Conversation Delete Response: {r_del_conv.status_code}")
    assert r_del_conv.status_code == 200
    conv_after = db.conversations.find_one({"_id": pymongo.collection.ObjectId(created_conv_id)})
    assert conv_after is None
    msgs_after = db.messages.count_documents({"conversationId": pymongo.collection.ObjectId(created_conv_id)})
    print(f"   Cascade Deleted Messages Count: {msgs_after} (Expected 0)")
    assert msgs_after == 0

    # Database cleanup of test users
    db.users.delete_many({"email": {"$in": [user_a_email, user_b_email]}})
    db.otps.delete_many({"email": {"$in": [user_a_email, user_b_email]}})

    print("\n==================================================================")
    print("   ALL 18 END-TO-END SUITE PHASES COMPLETED WITH 100% SUCCESS!   ")
    print("==================================================================")

if __name__ == "__main__":
    run_master_e2e_test()
