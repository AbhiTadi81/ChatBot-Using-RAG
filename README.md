# Knowora — Enterprise Hybrid RAG Platform

Knowora is a full-stack Retrieval-Augmented Generation (RAG) web application for uploading PDF documents and chatting with verified, grounded source citations. It combines dense semantic embeddings (`BAAI/bge-m3`), learned sparse lexical retrieval (`prithivida/Splade_PP_en_v1`), Reciprocal Rank Fusion (RRF), cross-encoder reranking (`BAAI/bge-reranker-v2-m3`), Google Gemini streaming generation, MongoDB + GridFS binary storage, Pinecone Serverless vector search, and JWT + email OTP authentication.

---

## Architecture

```text
Browser (React 18 + Vite + Tailwind CSS :3000)
        │  JWT-protected REST + Server-Sent Events (SSE)
        ▼
Node.js / Express API Gateway (:5000) ──── MongoDB + GridFS + BackgroundJob Queue
        │                                             ▲
        │  Internal REST / SSE (/api/v1/*)            │  Claim / Stage Progress / PDF Fetch (/internal/*)
        ▼                                             │
Python FastAPI AI Service (:8000) ─────── In-process BackgroundJob consumer
        │
        ├── Dense Vector Search    (BAAI/bge-m3, 1024-dim -> knowora-hybrid-dense, cosine)
        ├── Sparse Vector Search   (SPLADE++ MaskedLM    -> knowora-hybrid-sparse, dotproduct)
        ├── Fusion & Reranking     (RRF k=60 + BAAI/bge-reranker-v2-m3 Cross-Encoder)
        └── LLM Answer Synthesis   (Google Gemini streaming SSE + grounded citations)

Process-local in-memory Redis-compatible cache (user-scoped, bounded; MongoDB remains the source of truth)
```

### Core Capabilities
- **Conversation-Scoped Isolation**: Every uploaded PDF is bound to its conversation, indexed inside `conversation_<conversationId>`, and filtered by both `conversation_id` and selected `document_id`s.
- **Multi-Stage Ingestion Tracking**: Uploaded PDFs persist immediately in MongoDB GridFS (`pdfs.files` / `pdfs.chunks`), then stream through `UPLOADED` → `PROCESSING` → `EXTRACTING` → `CHUNKING` → `EMBEDDING` → `INDEXING` → `COMPLETED` (or `FAILED` with retry).
- **Conversation Lifecycle**: Clicking **End Chat** transitions active threads to read-only (`CLOSING` → `CLOSED`), preserves all chat messages and original GridFS PDFs for viewing/downloading, and queues asynchronous cleanup of Pinecone dense and sparse namespaces.

---

## Technology Stack

- **Frontend**: React 18, Vite 6, Tailwind CSS 3, React Router 6, Axios, Lucide Icons, React Markdown
- **Backend API Gateway**: Node.js 18+, Express 4, Mongoose 8, MongoDB GridFS, JWT, Bcrypt, Multer, Nodemailer / Mailjet, bounded in-memory cache
- **AI Microservice**: Python 3.10+, FastAPI with an in-process background job consumer, Uvicorn, Pydantic v2, PyTorch, Hugging Face Transformers (`BAAI/bge-m3`, `prithivida/Splade_PP_en_v1`, `BAAI/bge-reranker-v2-m3`), `tiktoken`, `langchain-text-splitters`, `rank-bm25`, PyPDF, PyMuPDF, Google GenAI SDK (`google-genai`), Pinecone SDK

---

## Folder Structure

```text
Chatbot-RAG/
├── frontend/                  # React + Vite + Tailwind web application & vercel.json
│   ├── src/                   # Pages, components, contexts, hooks, routes, services
│   ├── package.json
│   ├── vite.config.js
│   └── vercel.json
├── backend/                   # Node.js + Express gateway, MongoDB models, GridFS & Render blueprint
│   ├── src/                   # Config, controllers, middleware, models, routes, services, validators
│   ├── package.json
│   ├── render.yaml
│   ├── server.js
│   └── test_backend.js
├── ai-service/                # FastAPI Hybrid RAG service with in-process ingestion, scripts & tests
│   ├── app/                   # Routes, core config/security, schemas, RAG services, utils, job_worker
│   ├── evaluation/            # 6-configuration Hybrid RAG evaluation benchmark
│   ├── scripts/               # Idempotent Pinecone dual-index migration CLI (migrate_pinecone_index.py)
│   ├── tests/                 # Unit, isolation, RAG integration & E2E suites
│   ├── requirements.txt
│   └── runtime.txt
├── .env                       # Consolidated local development environment variables
├── .gitignore
└── README.md
```

---

## Prerequisites

- **Node.js** `>= 18.0.0` and `npm`
- **Python** `>= 3.10` and `pip`
- **MongoDB** (local MongoDB Community Server or MongoDB Atlas URI)
- **Pinecone Serverless** API key (dual indexes: 1024-dim cosine dense + dotproduct sparse)
- **Google Gemini** API key (`GOOGLE_API_KEY`)
- Mailjet / SMTP credentials for email OTP delivery

---

## Environment Setup

The backend and AI service load ignored `.env` files from their service directory or the repository root; each service directory includes a `.env.example` template. The frontend reads only `VITE_API_URL`. For local frontend development, copy `frontend/.env.development.example` to `frontend/.env.development`; production must receive `VITE_API_URL` from Vercel's environment settings.

Never commit real secrets to source control. Required keys include:

- **Frontend**: `VITE_API_URL` (required; use the local example only for development)
- **Backend**: `PORT`, `NODE_ENV`, `MONGODB_URI`, `JWT_SECRET`, `JWT_EXPIRES_IN`, `RESET_TOKEN_SECRET`, `FRONTEND_URL`, `AI_SERVICE_URL`, `AI_SERVICE_SECRET`, Mailjet/SMTP vars. Response caching is in-process; no Redis URL or separate service is needed.
- **AI Service**: `PORT`, `NODE_ENV`, `PINECONE_API_KEY`, `PINECONE_INDEX_NAME` (`knowora-hybrid-dense`), `PINECONE_SPARSE_INDEX_NAME` (`knowora-hybrid-sparse`), `PINECONE_DENSE_DIMENSION` (`1024`), `DENSE_EMBEDDING_MODEL` (`BAAI/bge-m3`), `SPARSE_EMBEDDING_MODEL` (`prithivida/Splade_PP_en_v1`), `RERANKER_MODEL` (`BAAI/bge-reranker-v2-m3`), `RERANKER_PROVIDER` (`local` or `pinecone`), `GOOGLE_API_KEY`, `LLM_MODEL`, `AI_SERVICE_SECRET`, `BACKEND_INTERNAL_URL`

---

## Installation & Running Locally

Ensure MongoDB is running locally (or `MONGODB_URI` points to MongoDB Atlas), then start the three application processes:

### 1. AI Service (FastAPI + in-process job consumer)
```powershell
cd ai-service
python -m pip install -r requirements.txt
python -m uvicorn app.main:app --host 0.0.0.0 --port 8000
```

Set `BACKEND_INTERNAL_URL` to the backend base URL (no `/api`) and `AI_SERVICE_SECRET` to the same secret used by the backend. The AI service starts its queue consumer when both are configured.

### 2. Node.js Backend Gateway
```powershell
cd backend
npm install
npm start
```

### 3. React Frontend
```powershell
cd frontend
npm install
npm run dev
```

Application endpoints when running locally:
- Frontend UI: `http://localhost:3000`
- Backend Health: `http://localhost:5000/api/health`
- AI Service Health & Docs: `http://localhost:8000/health` and `http://localhost:8000/docs`

The backend health endpoints (`/`, `/health`, and `/api/health`) report `healthy` only after MongoDB is connected. The AI health endpoint reports `unhealthy` until its vector indexes and LLM configuration are available. AI API routes are service-to-service and are not CORS-enabled for browser access.

---

## Production Deployment Overview

1. **MongoDB Atlas**: Provision a cluster, configure database user + IP allowlist, and set `MONGODB_URI`.
2. **Pinecone Serverless**: Create `knowora-hybrid-dense` (`1024` dimensions, `cosine`) and `knowora-hybrid-sparse` (`dotproduct`, sparse vector type) in `us-east-1`.
3. **Render (Backend and AI Service)**:
   - Configure the two services described in `backend/render.yaml` (`knowora-backend` and `knowora-ai-service`). Copy `backend/render.yaml` to repo root if deploying directly as a Render Blueprint, or configure the two services manually via Render Dashboard.
   - Set `BACKEND_INTERNAL_URL` on the AI service to the backend HTTPS base URL without `/api`; use the same `AI_SERVICE_SECRET` on both services.
   - The AI web service also runs the queued ingestion consumer. Running `BAAI/bge-m3`, `SPLADE++`, and the local `BAAI/bge-reranker-v2-m3` in one process requires >= 4 GB RAM (`pro`); a lower-memory configuration can use `RERANKER_PROVIDER=pinecone`.
4. **Vercel (Frontend)**: Deploy with Root Directory set to `frontend`, Build Command `npm run build`, Output Directory `dist`, SPA rewrites from `frontend/vercel.json`, and `VITE_API_URL` set to the HTTPS backend URL ending in `/api`. In Render, set `FRONTEND_URL` to the exact deployed Vercel origin and include any explicitly approved custom/preview origins in `ALLOWED_ORIGINS`. Never use a wildcard origin.

The backend's Redis-compatible cache is in-process, bounded to 1,000 entries and approximately 16 MiB of serialized keys and values, with a 256 KiB per-entry limit and LRU eviction. Existing read-cache TTLs remain 10–15 seconds (30 seconds by default); full conversation histories are not cached. Cache statistics are available through the cache service and logged on graceful shutdown. Cache data is local to one process, is lost on restart, and is never the permanent source of truth; MongoDB remains authoritative. No `REDIS_URL` or external Redis service is required.

---

## Testing Instructions

### Frontend Production Build
```powershell
cd frontend
npm test
npm run build
```

### Backend Deployment Checks
```powershell
cd backend
npm run test:cache
npm run test:deployment
```

### AI Service Focused Tests
```powershell
python -m pytest -q ai-service/tests/test_health.py ai-service/tests/test_hybrid_rag.py ai-service/tests/test_conversation_isolation.py
```

### Backend Integration Tests
```powershell
cd backend
npm test
```

### AI Service Unit & Isolation Tests
```powershell
$env:PYTHONPATH = "ai-service"
python -m pytest ai-service/tests/test_hybrid_rag.py ai-service/tests/test_conversation_isolation.py -v
```

### Live End-to-End & Migration Verification
- Live E2E suite (requires MongoDB, AI Service with its in-process consumer, Backend, and Frontend running):
  ```powershell
  python ai-service/tests/test_e2e_journey.py
  ```
- Reindex active GridFS documents into Pinecone dual indexes (preserves legacy `taskwell` for rollback):
  ```powershell
  python ai-service/scripts/migrate_pinecone_index.py --dry-run
  ```
- 6-Configuration Hybrid RAG Benchmark:
  ```powershell
  python ai-service/evaluation/evaluate_rag.py
  ```
