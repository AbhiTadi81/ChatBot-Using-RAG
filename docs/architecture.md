# System Architecture

```
                                  +---------------------------------------+
                                  |            CLIENT BROWSER             |
                                  |    React 18 + Tailwind + Framer       |
                                  | (Landing / Auth / ChatGPT Workspace)  |
                                  +-------------------+-------------------+
                                                      |
                                                      | HTTPS / REST & SSE
                                                      v
                                  +---------------------------------------+
                                  |           NODE.JS BACKEND             |
                                  |             (Express API)             |
                                  |                                       |
                                  | - JWT Auth & Rate Limiting            |
                                  | - Mailjet Email Service (4-digit OTP) |
                                  | - MongoDB Conversations & Documents   |
                                  | - SSE Stream Proxy & AI Client        |
                                  +---------+-------------------+---------+
                                            |                   |
                     Internal REST & SSE    |                   | Mongoose ODM
                                            v                   v
    +---------------------------------------+--+      +-------------------+
    |           PYTHON AI SERVICE              |      |     MONGODB       |
    |               (FastAPI)                  |      |                   |
    |                                          |      | - Users           |
    | - PDF Extraction & Semantic Chunking     |      | - OTPs (Hashed)   |
    | - Embedding Generation & Pinecone Index  |      | - Conversations   |
    | - Vector Retrieval & Context Builder     |      | - Messages        |
    | - Gemini / LLM Token Streaming           |      | - Documents Meta  |
    +-------------------+----------------------+      +-------------------+
                        |
                        | Vector Upsert / Query
                        v
              +-------------------+
              |     PINECONE      |
              | (Vector Database) |
              +-------------------+
```

## Service Responsibilities

### 1. Frontend (`frontend/`)
- Port: `3000` (development)
- UI Library: React with Tailwind CSS and Framer Motion
- State Management: React Context (`AuthContext`, `ChatContext`)
- Routing: React Router v6 with Protected Routes
- Highlights:
  - Landing page featuring 3D glassmorphism spheres matching reference image
  - 4-digit OTP input interface with automatic focus transfer, paste handling, and countdown timer
  - Dark-mode ChatGPT-inspired AI workspace with collapsible sidebar, Markdown syntax highlighting, token streaming, and source citation inspector

### 2. Backend Gateway (`backend/`)
- Port: `5000`
- Runtime: Node.js with Express and Mongoose
- Security: Helmet, CORS, JWT tokens, bcryptjs, express-rate-limit
- Email Delivery: Mailjet official SDK (`node-mailjet`) with responsive HTML templates
- Responsibilities:
  - User registration, verification, password recovery, session verification
  - Document metadata tracking and ownership authorization
  - Conversation management (CRUD, time-grouped history, pagination)
  - Streaming relay from FastAPI SSE to client browser

### 3. AI Microservice (`ai-service/`)
- Port: `8000`
- Framework: Python 3.13 + FastAPI + Uvicorn
- Vector Database: Pinecone (`rag-project` index)
- Embeddings & Generation: Google Gemini / Sentence Transformers with contextual citation extraction
- Endpoints: Health, Document Ingestion, Semantic Retrieval, and Token-streaming SSE chat

