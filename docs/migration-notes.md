# Gradio to FastAPI & Full-Stack SaaS Migration Notes

## 1. Audit Summary of Existing Repository

The repository originally contained a prototype titled `Chatbot_Using_RAG` with multiple Gradio experimental scripts:
- `gemini_geminiBot.py`: Hybrid search using Pinecone, Google Generative AI embeddings (`models/embedding-001`), SPLADE sparse encoding, and Gemini 1.5 Flash (`models/gemini-1.5-flash-latest`).
- `geminiEmbeddings.py`: LangChain `PyPDFLoader`, `RecursiveCharacterTextSplitter` (chunk_size=500, chunk_overlap=50), Pinecone serverless index creation, and batch vector upserting.
- `allmini_geminiBot.py`: Gradio app using `all-MiniLM-L6-v2` embeddings with LangChain Pinecone vectorstore.
- `allmini_mistralBot.py`: Gradio app using Together.ai (`mistralai/Mixtral-8x7B-Instruct-v0.1`) and Pinecone.
- `localBot.py`: Gradio app utilizing HuggingFace pipeline (`google/flan-t5-base`) and FAISS.
- Existing Pinecone Index: `rag-project` on AWS `us-east-1`, dimension 1024, metric `cosine`.

## 2. Architectural Evolution

The prototype has been migrated to a decoupled, production-grade 3-tier SaaS architecture:
1. **Frontend (React + Tailwind CSS + Framer Motion)**:
   - Futuristic blue-purple landing page inspired by the reference design with 3D glassmorphic spheres, refined typography ("Beyond Answers, Into Intelligence"), and smooth animations.
   - ChatGPT-inspired dark workspace UI (#10111B / #151624 / #191B2A / #6965F2) featuring live streaming token rendering, conversation history, expandable citation inspection, and drag-and-drop document upload with real-time status indicators.
   - Comprehensive authentication UI: Registration, 4-digit OTP email verification, Login, Forgot Password, and Reset Password.
2. **Backend API Gateway (Node.js + Express + MongoDB + Mongoose + Mailjet)**:
   - User identity, bcryptjs password hashing, and JWT session handling.
   - Cryptographic 4-digit OTP generation, hashing, attempt throttling, cooldown, and single-use security.
   - Mailjet transactional email delivery for account verification, password resets, and welcome emails with responsive HTML templates.
   - Conversation and message persistence in MongoDB.
   - Document metadata and authorization scoping (all chats and documents securely scoped to their owner).
   - Server-Sent Events (SSE) streaming relay between FastAPI and React without full-response buffering.
3. **AI Service (Python + FastAPI + Pinecone + Gemini RAG)**:
   - Standalone microservice exposing clean RESTful and streaming endpoints.
   - Modularized ingestion: PDF extraction via PyPDF/PyMuPDF, text normalization and regex cleaning, recursive semantic chunking with page and source tracking.
   - Vector indexing and retrieval via Pinecone with metadata filtering and citation attribution.
   - Dual-mode LLM engine: Google Gemini with Server-Sent Events token streaming, augmented with a robust resilient engine when external API quotas or keys are pending.

## 3. Preserved RAG Logic

- Recursive text splitting with chunk_size=500 and chunk_overlap=50.
- Text cleaning regex targeting figure and noise artifacts (`_noise_re = re.compile(r"^(fig|figure|table|image)\b.*$", re.IGNORECASE | re.MULTILINE)`).
- Pinecone index querying with metadata preservation (text, source document, page number, similarity score).
- Prompt template enforcing strict grounded contextual answering with source references.
- Original Gradio scripts in `Chatbot_Using_RAG/` remain preserved and unmodified.

