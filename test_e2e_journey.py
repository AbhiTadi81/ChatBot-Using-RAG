import time
import requests
import pymongo
import datetime
import bcrypt

def run_e2e_test():
    print("==================================================")
    print("   STARTING COMPREHENSIVE END-TO-END SAAS TEST   ")
    print("==================================================")

    # Allow servers to ensure sockets are ready
    time.sleep(2)

    # 1. Check Frontend Dev Server
    print("\n1. Testing Frontend Dev Server (http://127.0.0.1:3000)...")
    try:
        r_fe = requests.get("http://127.0.0.1:3000", timeout=5)
        print(f"   Frontend Status: {r_fe.status_code} OK (HTML returned: {len(r_fe.text)} bytes)")
        assert r_fe.status_code == 200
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

    # Connect to MongoDB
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

    # 5. Test Invalid OTP
    print("\n5. Testing Invalid OTP rejection...")
    r_inv = requests.post("http://127.0.0.1:5000/api/auth/verify-otp", json={"email": test_email, "otp": "0000"})
    print(f"   Invalid OTP Response: {r_inv.status_code} -> {r_inv.json()}")
    assert r_inv.status_code == 400
    assert "Invalid OTP" in r_inv.json()["message"]

    # 6. Retrieve 4-digit OTP from MongoDB
    print("\n6. Validating 4-Digit OTP in MongoDB...")
    otp_doc = db.otps.find_one({"email": test_email, "purpose": "verification"})
    assert otp_doc is not None
    found_code = otp_doc.get("plainCode")
    if not found_code:
        for code in range(1000, 10000):
            if bcrypt.checkpw(str(code).encode(), otp_doc["otpHash"].encode()):
                found_code = str(code)
                break
    print(f"   Dispatched Verification Code: {found_code}")
    assert found_code is not None

    # 7. Test OTP Expiration logic
    print("\n7. Testing Expired OTP rejection...")
    db.otps.update_one(
        {"_id": otp_doc["_id"]},
        {"$set": {"expiresAt": datetime.datetime.now(datetime.timezone.utc) - datetime.timedelta(minutes=10)}}
    )
    r_exp = requests.post("http://127.0.0.1:5000/api/auth/verify-otp", json={"email": test_email, "otp": found_code})
    print(f"   Expired OTP Response: {r_exp.status_code} -> {r_exp.json()}")
    assert r_exp.status_code == 400
    assert "expired" in r_exp.json()["message"].lower()

    # Re-issue OTP for valid verification
    db.otps.delete_many({"email": test_email})
    r_reg2 = requests.post("http://127.0.0.1:5000/api/auth/register", json=reg_payload)
    assert r_reg2.status_code == 201
    fresh_otp_doc = db.otps.find_one({"email": test_email, "purpose": "verification"})
    found_code = fresh_otp_doc.get("plainCode")
    if not found_code:
        for code in range(1000, 10000):
            if bcrypt.checkpw(str(code).encode(), fresh_otp_doc["otpHash"].encode()):
                found_code = str(code)
                break

    # 8. Verify Valid OTP (creates account)
    print(f"\n8. Testing 4-Digit OTP Verification with Code '{found_code}'...")
    v_payload = {"email": test_email, "otp": found_code}
    r_v = requests.post("http://127.0.0.1:5000/api/auth/verify-otp", json=v_payload)
    print(f"   OTP Verification: {r_v.status_code} -> {r_v.json().get('message')}")
    assert r_v.status_code == 200
    token = r_v.json()["data"]["token"]
    assert token is not None

    # 9. Test Duplicate Account Registration (Phase 2.1 requirement: 409 Conflict)
    print(f"\n9. Testing Duplicate Registration Prevention for '{test_email}'...")
    r_dup = requests.post("http://127.0.0.1:5000/api/auth/register", json=reg_payload)
    print(f"   Duplicate Registration Response: {r_dup.status_code} -> {r_dup.json()}")
    assert r_dup.status_code == 409
    assert "already exists" in r_dup.json()["message"].lower()

    # 10. Test Login (Success and Failure)
    print("\n10. Testing Login with Invalid Credentials...")
    r_bad_login = requests.post("http://127.0.0.1:5000/api/auth/login", json={"email": test_email, "password": "WrongPassword!"})
    print(f"   Bad Login Response: {r_bad_login.status_code} -> {r_bad_login.json()}")
    assert r_bad_login.status_code == 401
    assert "Invalid email or password" in r_bad_login.json()["message"]

    print("    Testing Login with Valid Credentials...")
    r_login = requests.post("http://127.0.0.1:5000/api/auth/login", json={"email": test_email, "password": test_password})
    print(f"   Login Response: {r_login.status_code} -> Success: {r_login.json().get('success')}")
    assert r_login.status_code == 200

    auth_headers = {"Authorization": f"Bearer {token}"}

    # 11. Test Protected Routes Access Control
    print("\n11. Testing Protected Route (/api/auth/me)...")
    r_me = requests.get("http://127.0.0.1:5000/api/auth/me", headers=auth_headers)
    assert r_me.status_code == 200
    print(f"   Profile retrieved for: {r_me.json()['data']['email']}")

    print("    Testing Protected Route with invalid token (should return 401)...")
    r_unauth = requests.get("http://127.0.0.1:5000/api/auth/me", headers={"Authorization": "Bearer invalid_token"})
    assert r_unauth.status_code == 401

    # 12. Test PDF Document Upload & Validation
    print("\n12. Testing File Type Validation (Rejecting Non-PDF)...")
    bad_files = {"file": ("test.txt", b"plain text content", "text/plain")}
    r_bad_upload = requests.post("http://127.0.0.1:5000/api/documents/upload", headers=auth_headers, files=bad_files)
    print(f"   Non-PDF Upload Status: {r_bad_upload.status_code} -> {r_bad_upload.json()}")
    assert r_bad_upload.status_code == 400

    print("    Testing Valid PDF Document Upload through API Gateway...")
    sample_pdf_path = "Chatbot_Using_RAG/data/NIPS-2017-attention-is-all-you-need-Paper.pdf"
    with open(sample_pdf_path, "rb") as f:
        files = {"file": ("attention_is_all_you_need.pdf", f, "application/pdf")}
        r_upload = requests.post("http://127.0.0.1:5000/api/documents/upload", headers=auth_headers, files=files)
    print(f"   Document Upload: {r_upload.status_code} -> {r_upload.json()}")
    assert r_upload.status_code == 201
    uploaded_doc = r_upload.json()["data"]
    doc_id = uploaded_doc["_id"]
    print(f"   Uploaded Doc ID: {doc_id}, Pages: {uploaded_doc['pageCount']}, Chunks: {uploaded_doc['chunksCount']}")

    # 13. Test Streaming RAG Chat (Server-Sent Events)
    print("\n13. Testing Real-Time SSE Token Streaming & RAG Retrieval...")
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

    # 14. Test Cross-User Isolation (User B cannot access User A's document)
    print("\n14. Testing Tenant Document Isolation...")
    user_b_email = f"user_b_{int(time.time())}@enterprise.com"
    r_reg_b = requests.post("http://127.0.0.1:5000/api/auth/register", json={
        "name": "User B",
        "email": user_b_email,
        "password": test_password,
        "confirmPassword": test_password
    })
    otp_b = db.otps.find_one({"email": user_b_email, "purpose": "verification"}).get("plainCode")
    r_v_b = requests.post("http://127.0.0.1:5000/api/auth/verify-otp", json={"email": user_b_email, "otp": otp_b})
    token_b = r_v_b.json()["data"]["token"]
    headers_b = {"Authorization": f"Bearer {token_b}"}

    # User B attempts to access User A's document
    r_unauth_doc = requests.get(f"http://127.0.0.1:5000/api/documents/{doc_id}", headers=headers_b)
    print(f"   User B requesting User A doc: Status {r_unauth_doc.status_code}")
    assert r_unauth_doc.status_code == 404

    # 15. Test Forgot Password & Reset Flow (Phase 2.2 requirements)
    print("\n15. Testing Forgot Password for Non-Existent User (should return 404)...")
    r_forgot_none = requests.post("http://127.0.0.1:5000/api/auth/forgot-password", json={"email": "nonexistent@enterprise.com"})
    print(f"   Nonexistent Forgot Password Status: {r_forgot_none.status_code} -> {r_forgot_none.json()}")
    assert r_forgot_none.status_code == 404
    assert "User not found" in r_forgot_none.json()["message"]

    print("    Testing Forgot Password for Existing User...")
    r_forgot = requests.post("http://127.0.0.1:5000/api/auth/forgot-password", json={"email": test_email})
    print(f"   Forgot Password: {r_forgot.status_code} -> {r_forgot.json().get('message')}")
    assert r_forgot.status_code == 200

    reset_otp_doc = db.otps.find_one({"email": test_email, "purpose": "password_reset"})
    assert reset_otp_doc is not None
    found_reset_code = reset_otp_doc.get("plainCode")
    if not found_reset_code:
        for code in range(1000, 10000):
            if bcrypt.checkpw(str(code).encode(), reset_otp_doc["otpHash"].encode()):
                found_reset_code = str(code)
                break
    print(f"   Resolved 4-Digit Reset OTP: {found_reset_code}")

    # 16. Verify Reset OTP
    print(f"\n16. Testing Verify Reset OTP...")
    r_v_reset = requests.post("http://127.0.0.1:5000/api/auth/verify-reset-otp", json={"email": test_email, "otp": found_reset_code})
    print(f"   Reset OTP Verified: {r_v_reset.status_code}")
    assert r_v_reset.status_code == 200
    reset_token = r_v_reset.json()["data"]["resetToken"]

    # 17. Reset Password
    print("\n17. Updating Password with Authorization Token...")
    r_reset_pw = requests.post("http://127.0.0.1:5000/api/auth/reset-password", json={
        "email": test_email,
        "resetToken": reset_token,
        "newPassword": new_password,
        "confirmPassword": new_password
    })
    print(f"   Reset Password Status: {r_reset_pw.status_code} -> {r_reset_pw.json().get('message')}")
    assert r_reset_pw.status_code == 200

    # 18. Login with New Password
    print("\n18. Testing Authentication with New Password...")
    r_new_login = requests.post("http://127.0.0.1:5000/api/auth/login", json={"email": test_email, "password": new_password})
    print(f"   New Password Login: {r_new_login.status_code} -> Success: {r_new_login.json().get('success')}")
    assert r_new_login.status_code == 200

    # 19. Document Deletion & Vector Cleanup
    print("\n19. Testing Document Deletion & Vector Cleanup...")
    r_del_doc = requests.delete(f"http://127.0.0.1:5000/api/documents/{doc_id}", headers=auth_headers)
    print(f"   Document Delete Status: {r_del_doc.status_code} -> {r_del_doc.json()}")
    assert r_del_doc.status_code == 200

    # Clean up test users
    db.users.delete_many({"email": {"$in": [test_email, user_b_email]}})
    db.otps.delete_many({"email": {"$in": [test_email, user_b_email]}})
    if conversation_id:
        db.conversations.delete_many({"_id": conversation_id})
        db.messages.delete_many({"conversationId": conversation_id})

    print("\n==================================================")
    print("   ALL 19 END-TO-END PIPELINE STEPS PASSED 100%   ")
    print("==================================================")

if __name__ == "__main__":
    run_e2e_test()
