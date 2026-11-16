# API Documentation

## 1. Node.js Backend Gateway Endpoints (`http://localhost:5000`)

### Authentication (`/api/auth`)
- `POST /api/auth/register`
  - Body: `{ name, email, password, confirmPassword }`
  - Response: `{ success: true, message: "Verification OTP sent to your email", email }`
- `POST /api/auth/verify-otp`
  - Body: `{ email, otp }`
  - Response: `{ success: true, message: "Email verified successfully", token, user }`
- `POST /api/auth/resend-otp`
  - Body: `{ email, purpose: "verification" | "password_reset" }`
  - Response: `{ success: true, message: "New OTP sent to email" }`
- `POST /api/auth/login`
  - Body: `{ email, password }`
  - Response: `{ success: true, token, user }`
- `POST /api/auth/forgot-password`
  - Body: `{ email }`
  - Response: `{ success: true, message: "Password reset OTP sent to email" }`
- `POST /api/auth/verify-reset-otp`
  - Body: `{ email, otp }`
  - Response: `{ success: true, resetToken: "..." }`
- `POST /api/auth/reset-password`
  - Body: `{ email, resetToken, newPassword, confirmPassword }`
  - Response: `{ success: true, message: "Password reset successfully. Please login." }`
- `GET /api/auth/me`
  - Headers: `Authorization: Bearer <token>`
  - Response: `{ success: true, user }`
- `POST /api/auth/logout`
  - Headers: `Authorization: Bearer <token>`
  - Response: `{ success: true, message: "Logged out" }`

### Conversations & Chat (`/api/chat`)
- `GET /api/chat/conversations`
  - Headers: `Authorization: Bearer <token>`
  - Response: `{ success: true, conversations: [...] }`
- `POST /api/chat/conversations`
  - Body: `{ title?: string, documentIds?: string[] }`
  - Response: `{ success: true, conversation: {...} }`
- `GET /api/chat/conversations/:id`
  - Response: `{ success: true, conversation, messages: [...] }`
- `PATCH /api/chat/conversations/:id`
  - Body: `{ title: string }`
  - Response: `{ success: true, conversation }`
- `DELETE /api/chat/conversations/:id`
  - Response: `{ success: true, message: "Conversation deleted" }`
- `POST /api/chat/stream`
  - Headers: `Authorization: Bearer <token>`, `Accept: text/event-stream`
  - Body: `{ conversationId, message, documentIds?: string[] }`
  - Stream: SSE chunks with tokens, citations, and completion event

### Documents (`/api/documents`)
- `POST /api/documents/upload`
  - Form-Data: `file` (multipart PDF)
  - Response: `{ success: true, document: {...} }`
- `GET /api/documents`
  - Response: `{ success: true, documents: [...] }`
- `DELETE /api/documents/:id`
  - Response: `{ success: true, message: "Document deleted" }`

---

## 2. FastAPI AI Service Endpoints (`http://localhost:8000`)

- `GET /health`
  - Response: `{ status: "ok", service: "ai-rag-service", pinecone: "connected" }`
- `POST /api/v1/documents/upload`
  - Form-Data: `file: UploadFile`
  - Response: Document parsing, chunk count, sample excerpt, indexing status
- `POST /api/v1/ingestion/process`
  - Body: `{ document_id, file_path, namespace?: string }`
  - Response: `{ status: "completed", chunks_indexed: int, dimension: int }`
- `POST /api/v1/chat`
  - Body: `{ query: string, conversation_history?: list, document_ids?: list }`
  - Response: `{ answer: string, citations: [...], sources_count: int }`
- `POST /api/v1/chat/stream`
  - Body: `{ query: string, conversation_history?: list, document_ids?: list }`
  - Content-Type: `text/event-stream`
  - SSE payload: `data: {"type": "token", "content": "..."}\n\n`, `data: {"type": "citations", "citations": [...]}\n\n`, `data: {"type": "done"}\n\n`

