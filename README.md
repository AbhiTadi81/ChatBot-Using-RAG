# Knowora — Enterprise Conversational RAG SaaS Platform

> **"Beyond Answers, Into Intelligence."**  
> *Smart Retrieval. Smarter Conversations.*

An enterprise-ready, three-tier conversational knowledge platform migrated from a legacy single-file Gradio script into a scalable production architecture with real-time SSE token streaming, verifiable source citations, 4-digit OTP email authentication via Mailjet, persistent MongoDB chat threads, and a Pinecone vector retrieval engine.

The frontend is built according to the **Google Stitch** master design specification — featuring a minimal Blue & White SaaS aesthetic (`#EEF7FC` brand-ice background, `#2D32FA` brand-blue primary accents, `#C8F7A6` lime highlight pill, DM Serif Display / Plus Jakarta Sans typography, and clean white cards).

---

## 🏛️ System Architecture

```mermaid
flowchart LR
    subgraph Client ["Client Layer (Port 3000)"]
        UI["React 18 + Tailwind CSS<br/>Vite + Framer Motion"]
        Hero["Interactive Simulation"]
        Chat["ChatGPT-Style Workspace"]
    end

    subgraph Gateway ["API Gateway (Port 5000)"]
        Node["Node.js + Express"]
        Auth["JWT Auth & Bcrypt"]
        OTP["4-Digit OTP Engine"]
        Mail["Mailjet Transactional Delivery"]
        Mongo["MongoDB Mongoose<br/>Users, Threads, Documents"]
    end

    subgraph AIService ["AI Microservice (Port 8000)"]
        FastAPI["FastAPI Python Microservice"]
        Parser["PyPDF Text Extractor"]
        Chunker["Semantic Text Chunking"]
        Embedder["Embedding Engine (1024-dim)"]
        Retriever["Pinecone Vector Index<br/>(rag-project)"]
        LLM["Google Gemini / LLM Generation"]
        Streamer["SSE Token Streamer"]
    end

    UI -->|REST & SSE Stream| Gateway
    Gateway -->|Forward Ingestion & Stream| FastAPI
    Gateway -->|Persist Users & History| Mongo
    Gateway -->|Transactional Emails| Mail
    FastAPI -->|Upsert & Top-K Query| Retriever
```

---

## 🚀 Key Features

1. **Exact Google Stitch Landing Page**
   - High-fidelity reproduction of the master design reference (`#EEF7FC` ice canvas, `#2D32FA` brand-blue, `#C8F7A6` lime highlight pill).
   - Interactive hero query simulation featuring typewriter effects, an animated multi-color Gemini aurora shimmer bar (`.gemini-gradient-bar`), word-by-word streaming generation, and verified citation badges.
   - Fully responsive SaaS sections: Performance Metrics (`<45ms` TTFT, `99.4%` factual citation fidelity, `10M+` token scale), Architecture & Features breakdown, Interactive Enterprise Demo, and Footer.

2. **Full SaaS Shell & Workspaces**
   - **Dashboard**: Real-time KPIs (indexed documents, active threads, citations retrieved, average latency), recent conversations, and quick upload actions.
   - **Chat Workspace**: Minimal, distraction-free ChatGPT-inspired conversational interface with real-time Server-Sent Events (SSE) streaming and interactive citation drawer.
   - **Document Management**: Drag-and-drop PDF ingestion with multi-stage processing indicators (Uploading &rarr; Parsing &rarr; Chunking &rarr; Embedding &rarr; Indexing).
   - **Knowledge Base**: Namespace inspector, chunk density metrics, and corpus analytics.
   - **Chat History**: Searchable, date-grouped conversation threads.
   - **Analytics**: Retrieval latency histograms, source attribution metrics, and query volume tracking.
   - **Settings**: Profile management, verified email badges, and connected services indicators.

3. **Secure 4-Digit OTP Authentication & Password Recovery**
   - Complete transactional authentication: Registration, 4-digit numeric OTP email dispatch via Mailjet, OTP verification with automatic welcome email dispatch, login with JWT bearer sessions, forgot-password flow with 4-digit reset OTP, and password reset.
   - Cryptographically hashed OTP storage in MongoDB with rate limiting, resend cooldown, attempt tracking, and auto-expiration.

4. **Production RAG & Vector Retrieval Engine**
   - Pinecone index integration (`rag-project`, 1024 dimensions, cosine metric).
   - Multi-page PDF text extraction via `PyPDF`.
   - Chunking with configurable overlap and metadata attribution (filename, page numbers, chunk IDs).
   - Resilient hybrid retrieval with Pinecone vector search, user namespace isolation (`user_{id}`), score thresholding, and local fallback caching.
   - Real-time token streaming (`text/event-stream`) returning both token deltas and provenance citations.

---

## 📂 Project Structure

```
Second/
├── frontend/                     # React 18 + Vite + Tailwind CSS Frontend
│   ├── src/
│   │   ├── api/                 # Axios client with JWT interceptor & SSE streamer
│   │   ├── components/          # Reusable UI components
│   │   │   ├── auth/            # 4-Digit OTP input boxes
│   │   │   ├── chatbot/         # Chat composer & Stitch prompt bar
│   │   │   ├── common/          # Badges, modals, spinners
│   │   │   ├── layout/          # Navbar, sidebar, footer
│   │   │   ├── messages/        # Message bubbles & CitationDrawer
│   │   │   └── upload/          # PDF Drag-and-drop upload modal
│   │   ├── context/             # AuthContext with persistent JWT state
│   │   ├── layouts/             # AppLayout (SaaS Shell) & AuthLayout
│   │   ├── pages/               # LandingPage (Stitch), Dashboard, Chat, etc.
│   │   └── styles/              # globals.css with Stitch color tokens & animations
│   ├── index.html               # DM Serif Display + Plus Jakarta Sans fonts
│   ├── package.json             # Vite, React, Tailwind, Framer Motion, Lucide
│   └── tailwind.config.js       # Stitch palette (brand-ice, brand-blue, brand-lime)
│
├── backend/                      # Node.js + Express.js API Gateway
│   ├── src/
│   │   ├── config/              # MongoDB connection, Mailjet client, env vars
│   │   ├── controllers/         # Auth, Chat, Document, and User controllers
│   │   ├── middleware/          # JWT auth, rate limiters, error handling
│   │   ├── models/              # User, OTP, Conversation, Message, Document
│   │   ├── routes/              # Express API route declarations
│   │   ├── services/            # Mailjet mailService, otpService, aiServiceClient
│   │   ├── utils/               # JWT token utils & standard response helpers
│   │   ├── validators/          # Input schema validation
│   │   └── app.js               # Express app configuration & middleware
│   ├── .env                     # Server environment variables
│   ├── package.json             # Express, Mongoose, Mailjet, Axios, Bcryptjs
│   └── server.js                # Server entry point (Port 5000)
│
├── ai-service/                   # Python 3.13 FastAPI RAG Microservice
│   ├── app/
│   │   ├── api/routes/          # /health, /documents, /chat endpoints
│   │   ├── core/                # Settings & structured logging
│   │   ├── schemas/             # Pydantic request & response models
│   │   ├── services/            # Embedding, Pinecone retrieval, LLM, RAG
│   │   ├── utils/               # PyPDF parser, semantic chunker, text cleaner
│   │   └── main.py              # FastAPI app & CORS configuration (Port 8000)
│   ├── tests/                   # Microservice test suite
│   ├── requirements.txt         # FastAPI, Uvicorn, Pinecone, PyPDF, etc.
│   └── .env                     # AI service configuration
│
├── Chatbot_Using_RAG/            # Preserved legacy original Gradio project
├── uploads/                      # Local document storage directory
├── test_e2e_journey.py           # Automated 15-step end-to-end integration test
└── README.md                     # System documentation
```

---

## 🛠️ Getting Started

### Prerequisites

- **Node.js** v18+ & `npm`
- **Python** 3.10+ & `pip`
- **MongoDB** running locally on `mongodb://127.0.0.1:27017` (or MongoDB Atlas connection string)
- **Pinecone** account & index (`rag-project`, dim=1024, cosine)

---

### Step 1: Start the FastAPI AI Microservice

```bash
cd ai-service
pip install -r requirements.txt
python -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```
*Health endpoint: `http://127.0.0.1:8000/health`*  
*Swagger Docs: `http://127.0.0.1:8000/docs`*

---

### Step 2: Start the Node.js Backend Gateway

```bash
cd backend
npm install
node server.js
```
*API Gateway URL: `http://localhost:5000`*  
*Health endpoint: `http://localhost:5000/api/health`*

---

### Step 3: Start the React Frontend Dev Server

```bash
cd frontend
npm install
npm run dev
```
*Frontend URL: `http://localhost:3000`*

---

## 🧪 Comprehensive End-to-End Verification

The complete 15-step user journey can be executed at any time via the automated test suite:

```bash
python test_e2e_journey.py
```

### Verified User Journey Steps:
1. **Frontend Server Health Check**: Verified React app served at `http://127.0.0.1:3000`.
2. **FastAPI AI Microservice Health**: Verified Pinecone connection (`rag-project`, 1024-dim).
3. **Node.js Gateway Health**: Verified MongoDB connection and route availability.
4. **User Registration**: Dispatched 4-digit verification code via Mailjet.
5. **MongoDB OTP Integrity**: Validated hashed OTP storage and security attributes.
6. **4-Digit OTP Verification**: Confirmed email verification & triggered welcome email.
7. **JWT Session Authentication**: Verified token generation and protected route access.
8. **PDF Document Upload**: Uploaded 11-page paper (`NIPS-2017-attention-is-all-you-need-Paper.pdf`), chunked into 77 segments, and indexed vectors into Pinecone user namespace.
9. **Document Ownership Query**: Verified document listing and metadata attribution.
10. **SSE Token Streaming & RAG Retrieval**: Verified real-time chunk streaming with 5 citations attribution (`Page 1`, `Page 2`, scores `>0.39`).
11. **Chat History Persistence**: Verified conversation thread and messages stored in MongoDB.
12. **Forgot Password Flow**: Triggered 4-digit password reset OTP email.
13. **Reset OTP Verification**: Confirmed reset token authorization.
14. **Password Update**: Successfully reset account password.
15. **New Password Authentication**: Verified seamless login with updated credentials.

---

## 🔐 Environment Configurations

### `backend/.env`
```env
PORT=5000
NODE_ENV=development
MONGODB_URI=mongodb://127.0.0.1:27017/beyond_rag_saas
JWT_SECRET=beyond_ai_production_jwt_secret_key_2026_super_secure
JWT_EXPIRES_IN=7d
RESET_TOKEN_EXPIRES_IN=15m
AI_SERVICE_URL=http://localhost:8000
AI_SERVICE_SECRET=beyond_ai_internal_microservice_secret_2026
MAILJET_API_KEY=your_mailjet_public_key
MAILJET_SECRET_KEY=your_mailjet_private_key
MAILJET_FROM_EMAIL=support@beyondintelligence.ai
MAILJET_FROM_NAME="Knowora Support"
FRONTEND_URL=http://localhost:3000
```

### `ai-service/.env`
```env
PORT=8000
HOST=127.0.0.1
ENVIRONMENT=development
PINECONE_API_KEY=your_pinecone_api_key
PINECONE_INDEX_NAME=rag-project
GOOGLE_API_KEY=your_google_gemini_api_key
SERVICE_SECRET=beyond_ai_internal_microservice_secret_2026
UPLOAD_DIR=../uploads
```

---

## 🎨 Design System Specifications (Google Stitch)

| Component | Token / Style | Specification |
| :--- | :--- | :--- |
| **Canvas Background** | `bg-brand-ice` | `#EEF7FC` (Ultra-subtle ice blue) |
| **Primary Actions** | `bg-brand-blue` | `#2D32FA` (Vibrant electric royal blue) |
| **Accent Highlight** | `highlight-pill` | `#C8F7A6` (Electric lime pill badge) |
| **Border System** | `border-brand-iceBorder` | `#D8ECF8` (Delicate structural lines) |
| **Display Typography** | `font-display` | `DM Serif Display` / `Playfair Display` |
| **Body Typography** | `font-sans` | `Plus Jakarta Sans`, sans-serif |
| **Aurora Shimmer** | `.gemini-gradient-bar` | 5-stop animated linear gradient |
| **Card Elevators** | `shadow-soft-card` | Subtle diffused shadow with border ring |

---

## 📄 License
MIT License. Built for enterprise production deployments.
