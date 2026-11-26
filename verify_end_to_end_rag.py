import os
import sys
import time
import json
import requests
import fitz  # PyMuPDF
from pymongo import MongoClient

BACKEND_URL = "http://localhost:5000/api"
AI_SERVICE_URL = "http://localhost:8000"
MONGO_URI = "mongodb://127.0.0.1:27017/beyond_rag_saas"

def create_test_pdf(filename: str):
    doc = fitz.open()
    page = doc.new_page()
    text = """KNOWORA ENTERPRISE SPECIFICATION PROTOCOL KX-842
CONFIDENTIAL INTERNAL OPERATING DOCUMENT

SECTION 1: SYSTEM IDENTIFICATION
The internal enterprise project identifier for this infrastructure deployment is KX-842.
All telemetry nodes must register with gateway proxy cluster-7.

SECTION 4: OPERATIONAL METRICS
Under section 4.1, the quantum resonance threshold is calibrated to 84.72 Gigahertz.
Any fluctuation exceeding 0.05 Gigahertz triggers immediate frequency decoupling.

SECTION 7: SAFETY AND EVACUATION
Under section 7.3, the designated emergency evacuation code is OMEGA-BRAVO-773.
All site personnel must enter this code upon hearing acoustic alarm pulse-3.

SECTION 11: DATA LIFECYCLE
Under section 11.2, the data retention period is strictly enforced at 37 calendar days.
Following the 37-day interval, all unindexed raw buffers are purged to cold tape storage.
"""
    page.insert_text((50, 72), text, fontsize=11)
    doc.save(filename)
    doc.close()
    print(f"[OK] Created test PDF '{filename}' with unique, un-pretrained grounding facts.")

def run_verification():
    print("==================================================")
    print("   KNOWORA REAL END-TO-END RAG VERIFICATION TEST   ")
    print("==================================================")

    mongo_client = MongoClient(MONGO_URI)
    db = mongo_client["beyond_rag_saas"]

    # 1. Register & Verify User
    email = f"rag_tester_{int(time.time())}@knowora.internal"
    password = "TestPassword@12345"
    name = "RAG Verification Engineer"

    print(f"\n[Phase 1] Registering user: {email}")
    reg_res = requests.post(f"{BACKEND_URL}/auth/register", json={
        "name": name,
        "email": email,
        "password": password
    })
    
    assert reg_res.status_code == 201, f"Registration failed: {reg_res.text}"
    print(f"[OK] Registration initiated. Querying OTP from MongoDB...")

    otp_doc = db["otps"].find_one({"email": email, "purpose": "verification"}, sort=[("createdAt", -1)])
    assert otp_doc is not None, "OTP not found in database!"
    otp_code = otp_doc.get("plainCode")
    print(f"[OK] Found OTP in database: {otp_code}. Verifying account...")

    verify_res = requests.post(f"{BACKEND_URL}/auth/verify-otp", json={
        "email": email,
        "otp": otp_code
    })

    assert verify_res.status_code == 200, f"OTP verification failed: {verify_res.text}"
    token = verify_res.json()["data"]["token"]
    user_id = verify_res.json()["data"]["user"]["_id"]
    print(f"[OK] Account verified & authenticated! User ID: {user_id}")
    print(f"[OK] JWT Token received (7-day enterprise session)")

    headers = {"Authorization": f"Bearer {token}"}

    # 2. Generate Test PDF
    pdf_filename = "knowora_grounding_protocol_kx842.pdf"
    create_test_pdf(pdf_filename)

    doc_id = None
    try:
        # 3. Upload PDF via Node.js Backend Gateway
        print("\n[Phase 2] Uploading PDF to /api/documents/upload ...")
        with open(pdf_filename, "rb") as f:
            upload_res = requests.post(
                f"{BACKEND_URL}/documents/upload",
                headers=headers,
                files={"file": (pdf_filename, f, "application/pdf")}
            )

        print(f"Upload Status Code: {upload_res.status_code}")
        upload_data = upload_res.json()
        print("Upload Response:", json.dumps(upload_data, indent=2))

        assert upload_res.status_code == 201, f"Expected 201, got {upload_res.status_code}"
        assert upload_data["success"] is True, "Expected success: True"
        
        doc_payload = upload_data.get("data", {})
        doc_id = doc_payload.get("_id") or doc_payload.get("documentId")
        ingestion_status = doc_payload.get("ingestionStatus")
        total_chunks = doc_payload.get("totalChunks")
        total_pages = doc_payload.get("totalPages")

        print(f"[OK] Document created in MongoDB with ID: {doc_id}")
        print(f"[OK] Ingestion Status: {ingestion_status}")
        print(f"[OK] Pages: {total_pages}, Chunks: {total_chunks}")

        assert ingestion_status == "COMPLETED", f"Expected COMPLETED, got {ingestion_status}"
        assert total_chunks > 0, "Expected chunks > 0"

        # 4. Verify MongoDB GridFS binary storage
        print("\n[Phase 3] Verifying MongoDB GridFS binary storage...")
        grid_file = db["pdfs.files"].find_one({"metadata.documentId": str(doc_id)})
        assert grid_file is not None, "PDF binary file not found in GridFS!"
        print(f"[OK] Verified GridFS file exists: ID {grid_file['_id']}, length: {grid_file['length']} bytes")

        # 5. Query Question 1: Specific Grounded Facts
        print("\n[Phase 4] Querying Question 1 (Grounded in PDF)...")
        q1 = "What is the quantum resonance threshold and what is the emergency evacuation code according to the document?"
        print(f"Question: {q1}")

        chat_res1 = requests.post(
            f"{BACKEND_URL}/chat",
            headers=headers,
            json={
                "message": q1,
                "conversationId": "new",
                "documentIds": [str(doc_id)]
            }
        )

        print(f"Chat Status Code: {chat_res1.status_code}")
        chat_data1 = chat_res1.json()
        print("Chat Response JSON:", json.dumps(chat_data1, indent=2))

        assert chat_res1.status_code == 200, f"Expected 200, got {chat_res1.status_code}"
        answer1 = chat_data1["data"]["answer"]
        citations1 = chat_data1["data"]["citations"]
        conv_id = chat_data1["data"]["conversationId"]

        print(f"\n[Generated Answer 1]:\n{answer1}")
        print(f"\n[Citations Count]: {len(citations1)}")
        for i, c in enumerate(citations1):
            print(f"  Citation {i+1}: doc={c.get('filename')} page={c.get('pageNumber')} score={c.get('score')} chunk={c.get('chunkId')}")

        # Assert grounding facts are present in LLM answer
        assert "84.72" in answer1, f"Expected '84.72' in answer, got: {answer1}"
        assert "OMEGA-BRAVO-773" in answer1, f"Expected 'OMEGA-BRAVO-773' in answer, got: {answer1}"
        assert len(citations1) > 0, "Expected at least 1 citation"
        assert citations1[0]["filename"] == pdf_filename, f"Expected filename '{pdf_filename}', got {citations1[0]['filename']}"
        print("[PASS] Question 1 verified: Real LLM accurately retrieved and extracted ground-truth facts!")

        # 6. Query Question 2: Out of Scope Question (Must NOT hallucinate)
        print("\n[Phase 5] Querying Question 2 (Out of Scope / Non-existent info)...")
        q2 = "What is the capital city of planet Neptune and who is the current governor?"
        chat_res2 = requests.post(
            f"{BACKEND_URL}/chat",
            headers=headers,
            json={
                "message": q2,
                "conversationId": conv_id,
                "documentIds": [str(doc_id)]
            }
        )

        chat_data2 = chat_res2.json()
        answer2 = chat_data2["data"]["answer"]
        print(f"\n[Generated Answer 2]:\n{answer2}")

        # Assert LLM refuses to fabricate facts outside provided documents
        negative_indicators = ["could not find", "not found", "cannot find", "not mentioned", "no information", "does not contain"]
        assert any(ind in answer2.lower() for ind in negative_indicators), f"Expected refusal to hallucinate, got: {answer2}"
        print("[PASS] Question 2 verified: LLM strictly refrained from fabricating ungrounded information!")

        # 7. Query Question 3: Real-Time SSE Token Streaming
        print("\n[Phase 6] Querying Question 3 via SSE Stream (/api/chat/stream)...")
        q3 = "What is the data retention period under section 11.2?"
        stream_res = requests.post(
            f"{BACKEND_URL}/chat/stream",
            headers=headers,
            json={
                "message": q3,
                "conversationId": conv_id,
                "documentIds": [str(doc_id)]
            },
            stream=True
        )

        streamed_tokens = []
        streamed_citations = []
        for line in stream_res.iter_lines():
            line_str = line.decode("utf-8") if isinstance(line, bytes) else line
            if line_str.startswith("data: "):
                payload_str = line_str[6:].strip()
                if payload_str:
                    try:
                        event = json.loads(payload_str)
                        if event.get("type") == "token":
                            streamed_tokens.append(event.get("content", ""))
                        elif event.get("type") == "citations":
                            streamed_citations = event.get("citations", [])
                    except Exception:
                        pass

        full_streamed_answer = "".join(streamed_tokens)
        print(f"[Full Streamed Answer 3]:\n{full_streamed_answer}")
        print(f"[Streamed Citations]: {len(streamed_citations)}")

        assert "37" in full_streamed_answer, f"Expected '37' in streamed answer, got: {full_streamed_answer}"
        assert len(streamed_citations) > 0, "Expected streamed citations"
        print("[PASS] Question 3 verified: Real-time token streaming works with full citations!")

        # 8. Check MongoDB persistence for messages
        print("\n[Phase 7] Verifying MongoDB conversation & message records...")
        from bson import ObjectId
        messages = list(db["messages"].find({"conversationId": ObjectId(conv_id)}))
        print(f"[OK] Found {len(messages)} persisted messages in MongoDB for conversation {conv_id}")
        assert len(messages) >= 4, f"Expected at least 4 messages (2 user + 2 assistant), got {len(messages)}"
        for msg in messages:
            print(f"  Role: {msg['role']} | Sources count: {len(msg.get('sources', []))} | Content: {msg['content'][:60]}...")
            if msg['role'] == 'assistant' and msg.get('sources'):
                assert msg['sources'][0]['filename'] == pdf_filename

        print("\n==================================================")
        print("   ALL RAG VERIFICATION TESTS PASSED PERFECTLY!   ")
        print("==================================================")

    finally:
        # Cleanup
        if doc_id:
            print(f"\n[Cleanup] Deleting test document {doc_id}...")
            del_res = requests.delete(f"{BACKEND_URL}/documents/{doc_id}", headers=headers)
            print(f"Delete response: {del_res.status_code}")
        if os.path.exists(pdf_filename):
            os.remove(pdf_filename)
            print(f"[Cleanup] Removed local file {pdf_filename}")

if __name__ == "__main__":
    run_verification()
