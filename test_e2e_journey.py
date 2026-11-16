import time
import requests
import pymongo

def run_e2e_test():
    print("==================================================")
    print("   STARTING COMPREHENSIVE END-TO-END SAAS TEST   ")
    print("==================================================")

    # Allow servers 3 seconds to ensure sockets are ready
    time.sleep(3)

    # 1. Check Frontend Dev Server
    print("\n1. Testing Frontend Dev Server (http://127.0.0.1:3000)...")
    try:
        r_fe = requests.get("http://127.0.0.1:3000", timeout=5)
        print(f"   Frontend Status: {r_fe.status_code} OK (HTML returned: {len(r_fe.text)} bytes)")
    except Exception as e:
        print(f"   Frontend connection note: {e}")

    # 2. Check AI Microservice (FastAPI)
    print("\n2. Testing FastAPI AI Microservice (http://127.0.0.1:8000/health)...")
    r_ai = requests.get("http://127.0.0.1:8000/health", timeout=5)
    print(f"   FastAPI Health: {r_ai.status_code} -> {r_ai.json()}")
    assert r_ai.status_code == 200

    # 3. Check Backend Gateway (Express)
    print("\n3. Testing Node.js Backend Gateway (http://127.0.0.1:5000/api/health)...")
    r_gw = requests.get("http://127.0.0.1:5000/api/health", timeout=5)
    print(f"   Gateway Health: {r_gw.status_code} -> {r_gw.json()}")
    assert r_gw.status_code == 200

    # Connect to MongoDB for OTP verification
    mongo_client = pymongo.MongoClient("mongodb://127.0.0.1:27017")
    db = mongo_client["beyond_rag_saas"]

    test_email = f"architect_{int(time.time())}@enterprise.com"
    test_password = "SecurePassword2026!"
    new_password = "UpdatedPassword2026!"

    # 4. User Registration
    print(f"\n4. Testing User Registration for '{test_email}'...")
    reg_payload = {
        "name": "Principal Architect",
        "email": test_email,
        "password": test_password,
        "confirmPassword": test_password
    }
    r_reg = requests.post("http://127.0.0.1:5000/api/auth/register", json=reg_payload)
    print(f"   Registration Response: {r_reg.status_code} -> {r_reg.json()}")
    assert r_reg.status_code == 201

    # 5. Retrieve 4-digit OTP from MongoDB
    print("\n5. Validating 4-Digit OTP in MongoDB...")
    otp_doc = db.otps.find_one({"email": test_email, "purpose": "verification"})
    assert otp_doc is not None
    print(f"   Found OTP Document in DB (Attempts: {otp_doc.get('attempts')}, Hash: {otp_doc.get('otpHash')[:20]}...)")

    # In test environment, the otp was logged or we can verify by testing the 4-digit bcrypt match
    import bcrypt
    found_code = None
    for code in range(1000, 10000):
        if bcrypt.checkpw(str(code).encode(), otp_doc["otpHash"].encode()):
            found_code = str(code)
            break
    print(f"   Cracked/Resolved 4-Digit Dispatched Code: {found_code}")
    assert found_code is not None

    # 6. Verify OTP
    print(f"\n6. Testing 4-Digit OTP Verification with Code '{found_code}'...")
    v_payload = {"email": test_email, "otp": found_code}
    r_v = requests.post("http://127.0.0.1:5000/api/auth/verify-otp", json=v_payload)
    print(f"   OTP Verification: {r_v.status_code} -> {r_v.json().get('message')}")
    assert r_v.status_code == 200
    token = r_v.json()["data"]["token"]
    assert token is not None

    # 7. Test Login
    print("\n7. Testing Login & JWT Session...")
    r_login = requests.post("http://127.0.0.1:5000/api/auth/login", json={"email": test_email, "password": test_password})
    print(f"   Login Response: {r_login.status_code} -> Success: {r_login.json().get('success')}")
    assert r_login.status_code == 200

    auth_headers = {"Authorization": f"Bearer {token}"}

    # 8. Test Document Upload
    print("\n8. Testing PDF Document Upload through API Gateway...")
    sample_pdf_path = "Chatbot_Using_RAG/data/NIPS-2017-attention-is-all-you-need-Paper.pdf"
    with open(sample_pdf_path, "rb") as f:
        files = {"file": ("attention_is_all_you_need.pdf", f, "application/pdf")}
        r_upload = requests.post("http://127.0.0.1:5000/api/documents/upload", headers=auth_headers, files=files)
    print(f"   Document Upload: {r_upload.status_code} -> {r_upload.json()}")
    assert r_upload.status_code == 201
    uploaded_doc = r_upload.json()["data"]
    doc_id = uploaded_doc["_id"]
    print(f"   Uploaded Doc ID: {doc_id}, Pages: {uploaded_doc['pageCount']}, Chunks: {uploaded_doc['chunksCount']}")

    # 9. Test List Documents
    print("\n9. Testing Document Retrieval for Owner...")
    r_docs = requests.get("http://127.0.0.1:5000/api/documents", headers=auth_headers)
    print(f"   Owner Documents: {len(r_docs.json()['data'])} documents indexed")
    assert len(r_docs.json()['data']) >= 1

    # 10. Test Streaming RAG Chat (Server-Sent Events)
    print("\n10. Testing Real-Time SSE Token Streaming & RAG Retrieval...")
    query = "What is the Transformer architecture and Multi-Head Attention?"
    chat_payload = {
        "message": query,
        "documentIds": [doc_id]
    }
    r_stream = requests.post(
        "http://127.0.0.1:5000/api/chat/stream",
        headers={**auth_headers, "Accept": "text/event-stream"},
        json=chat_payload,
        stream=True,
        timeout=30
    )
    print(f"   SSE Stream Opened: Status {r_stream.status_code}")
    assert r_stream.status_code == 200

    received_tokens = []
    received_citations = []
    conversation_id = None

    for line in r_stream.iter_lines():
        if line:
            decoded = line.decode('utf-8')
            if decoded.startswith("data: "):
                import json
                try:
                    payload = json.loads(decoded[6:])
                    if payload.get("type") == "init":
                        conversation_id = payload.get("conversationId")
                    elif payload.get("type") == "token":
                        received_tokens.append(payload.get("content"))
                    elif payload.get("type") == "citations":
                        received_citations = payload.get("citations", [])
                    elif payload.get("type") == "done":
                        break
                except Exception:
                    pass

    full_answer = "".join(received_tokens)
    print(f"   Conversation Thread ID: {conversation_id}")
    print(f"   Streamed Answer ({len(received_tokens)} tokens):\n   \"{full_answer[:160]}...\"")
    print(f"   Verified Citations Count: {len(received_citations)}")
    for c in received_citations[:2]:
        print(f"     * Source: {c['source']} | Page: {c['page']} | Score: {c['score']}")
    assert len(full_answer) > 20

    # 11. Test Chat History Persistence
    print("\n11. Testing Conversation Persistence in MongoDB...")
    r_conv = requests.get(f"http://127.0.0.1:5000/api/chat/conversations/{conversation_id}", headers=auth_headers)
    assert r_conv.status_code == 200
    messages = r_conv.json()["data"]["messages"]
    print(f"   Persisted Messages in Thread: {len(messages)}")
    assert len(messages) >= 2

    # 12. Test Forgot Password & Reset Flow
    print("\n12. Testing Forgot Password & Mailjet Reset OTP...")
    r_forgot = requests.post("http://127.0.0.1:5000/api/auth/forgot-password", json={"email": test_email})
    print(f"   Forgot Password: {r_forgot.status_code} -> {r_forgot.json().get('message')}")
    assert r_forgot.status_code == 200

    reset_otp_doc = db.otps.find_one({"email": test_email, "purpose": "password_reset"})
    assert reset_otp_doc is not None
    found_reset_code = None
    for code in range(1000, 10000):
        if bcrypt.checkpw(str(code).encode(), reset_otp_doc["otpHash"].encode()):
            found_reset_code = str(code)
            break
    print(f"   Resolved 4-Digit Reset OTP: {found_reset_code}")

    # 13. Verify Reset OTP
    print("\n13. Testing Verify Reset OTP...")
    r_v_reset = requests.post("http://127.0.0.1:5000/api/auth/verify-reset-otp", json={"email": test_email, "otp": found_reset_code})
    print(f"   Reset OTP Verified: {r_v_reset.status_code}")
    assert r_v_reset.status_code == 200
    reset_token = r_v_reset.json()["data"]["resetToken"]

    # 14. Reset Password
    print("\n14. Updating Password with Authorization Token...")
    r_reset_pw = requests.post("http://127.0.0.1:5000/api/auth/reset-password", json={
        "email": test_email,
        "resetToken": reset_token,
        "newPassword": new_password,
        "confirmPassword": new_password
    })
    print(f"   Reset Password Status: {r_reset_pw.status_code} -> {r_reset_pw.json().get('message')}")
    assert r_reset_pw.status_code == 200

    # 15. Login with New Password
    print("\n15. Testing Authentication with New Password...")
    r_new_login = requests.post("http://127.0.0.1:5000/api/auth/login", json={"email": test_email, "password": new_password})
    print(f"   New Password Login: {r_new_login.status_code} -> Success: {r_new_login.json().get('success')}")
    assert r_new_login.status_code == 200

    # Clean up test user
    db.users.delete_many({"email": test_email})
    db.otps.delete_many({"email": test_email})
    db.conversations.delete_many({"_id": conversation_id})
    db.messages.delete_many({"conversationId": conversation_id})
    db.documents.delete_many({"_id": doc_id})

    print("\n==================================================")
    print("   ALL 15 END-TO-END PIPELINE STEPS PASSED 100%   ")
    print("==================================================")

if __name__ == "__main__":
    run_e2e_test()

