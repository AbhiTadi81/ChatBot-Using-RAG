# KNOWORA – Complete Production Deployment Guide

This document provides step-by-step instructions for deploying the **Knowora** RAG platform to production using:
- **Vercel** for the React frontend
- **Render** for the Node.js/Express backend API gateway
- **Render** for the Python/FastAPI AI RAG microservice
- **MongoDB Atlas** for persistent document metadata, GridFS binary storage, and conversation records
- **Pinecone Serverless** for vector embeddings and semantic search

---

## Architecture & Service Communication

```
                      +-----------------------------+
                      |       USER / BROWSER        |
                      +-----------------------------+
                                     |
                                     v HTTPS
                      +-----------------------------+
                      |   VERCEL FRONTEND (React)   |
                      |  https://knowora.vercel.app  |
                      +-----------------------------+
                                     |
                                     v HTTPS / CORS
                      +-----------------------------+
                      |  RENDER NODE.JS BACKEND     |
                      | https://knowora.onrender.com |
                      +-----------------------------+
                        /                         \
           Internal    /                           \ GridFS / DB
             HTTPS    /                             \
                     v                               v
+-------------------------------+      +---------------------------------+
|   RENDER PYTHON AI SERVICE    |      |         MONGODB ATLAS           |
| https://knowora-ai.onrender.com|     | mongodb+srv://...               |
+-------------------------------+      | - Users & OTPs (Bcrypt)         |
               |                       | - GridFS: pdfs.files & chunks   |
               v HTTPS                 | - Conversations & Messages      |
+-------------------------------+      +---------------------------------+
|     PINECONE SERVERLESS       |
| Index: 'rag-project' (1024-d) |
| Namespace: 'user_{userId}'    |
+-------------------------------+
```

---

## Recommended Deployment Order

To avoid misconfigured connection URLs during service initialization, deploy in this exact sequence:

1. **MongoDB Atlas**: Create cluster, database user, IP access, and obtain connection string.
2. **Pinecone Serverless**: Create or verify 1024-dimension index `rag-project`.
3. **Render Python AI Service**: Deploy first so its production URL is generated.
4. **Render Node.js Backend**: Deploy using the MongoDB Atlas URI and the Python AI Service URL.
5. **Vercel React Frontend**: Deploy using the Node.js Backend Gateway URL as `VITE_API_URL`.
6. **Post-Deployment Verification**: Run sanity checks on registration, file upload to GridFS, and RAG chat.

---

## 1. MongoDB Atlas Setup

### Step 1.1: Create Cluster
1. Log in to [MongoDB Atlas](https://cloud.mongodb.com/).
2. Create a new cluster (M0 Free or dedicated tier). Choose your preferred cloud provider (AWS/GCP) and region (e.g. `us-east-1` or closest to Render).

### Step 1.2: Database User Credentials
1. Navigate to **Security** $\rightarrow$ **Database Access**.
2. Click **Add New Database User**.
3. Choose **Password** authentication.
4. Create a username (e.g. `knowora_admin`) and a strong password.
5. Assign built-in role: **Read and write to any database**.

### Step 1.3: Network Access (IP Whitelist)
1. Navigate to **Security** $\rightarrow$ **Network Access**.
2. Click **Add IP Address**.
3. Select **Allow Access from Anywhere** (`0.0.0.0/0`) since Render dynamic containers use dynamic outbound IPs.
4. Confirm changes.

### Step 1.4: Connection String
1. Go to **Databases** $\rightarrow$ Click **Connect** on your cluster.
2. Select **Drivers** (Node.js).
3. Copy the SRV URI:
   ```
   mongodb+srv://<username>:<password>@cluster0.abcde.mongodb.net/knowora_production?retryWrites=true&w=majority&appName=Cluster0
   ```
4. Replace `<username>`, `<password>`, and specify database name `knowora_production`.

---

## 2. Pinecone Serverless Setup

1. Log in to [Pinecone Console](https://app.pinecone.io/).
2. Click **Create Index**:
   - **Index Name**: `rag-project`
   - **Dimensions**: `1024` (matches `text-embedding-004` and Knowora projection)
   - **Metric**: `cosine`
   - **Cloud**: `aws`
   - **Region**: `us-east-1`
3. Retrieve your API key from **API Keys** tab.

---

## 3. Python FastAPI AI Service Deployment (Render)

### Option A: Using Render Blueprint (`render.yaml`)
If deploying with the root `render.yaml` Blueprint, Render provisions this service automatically.

### Option B: Manual Web Service Setup
1. Log in to [Render Dashboard](https://dashboard.render.com/).
2. Click **New +** $\rightarrow$ **Web Service**.
3. Connect your Git repository.
4. Configure service details:
   - **Name**: `knowora-ai-service`
   - **Region**: `Oregon (US West)` or `Ohio (US East)`
   - **Branch**: `main` (or your production branch)
   - **Root Directory**: `ai-service`
   - **Runtime**: `Python`
   - **Build Command**: `pip install --upgrade pip && pip install -r requirements.txt`
   - **Start Command**: `uvicorn app.main:app --host 0.0.0.0 --port $PORT`
   - **Health Check Path**: `/health`

5. Set **Environment Variables**:

| Variable Name | Example Value | Description |
|---|---|---|
| `NODE_ENV` | `production` | Environment mode |
| `PORT` | `8000` | (Render sets this dynamically) |
| `AI_SERVICE_SECRET` | `your_64_char_shared_secret` | Internal authentication secret |
| `PINECONE_API_KEY` | `pcsk_...` | Pinecone API key |
| `PINECONE_INDEX_NAME` | `rag-project` | Pinecone index name |
| `PINECONE_REGION` | `us-east-1` | Pinecone region |
| `GOOGLE_API_KEY` | `AIza...` | Google Gemini API key |
| `LLM_MODEL` | `gemini-1.5-flash-latest` | Model for answer synthesis |
| `EMBEDDING_MODEL` | `models/text-embedding-004` | Semantic embedding model |
| `ALLOWED_ORIGINS` | `*` | Allowed origins |

6. Click **Create Web Service**. Wait for build completion and confirm health status at:
   `https://<your-ai-service>.onrender.com/health`

---

## 4. Node.js Backend Gateway Deployment (Render)

1. In Render Dashboard, click **New +** $\rightarrow$ **Web Service**.
2. Connect your Git repository.
3. Configure service details:
   - **Name**: `knowora-backend`
   - **Region**: Same region as the AI service (e.g. `Oregon`)
   - **Branch**: `main`
   - **Root Directory**: `backend`
   - **Runtime**: `Node`
   - **Build Command**: `npm install --production`
   - **Start Command**: `node server.js`
   - **Health Check Path**: `/health`

4. Set **Environment Variables**:

| Variable Name | Example Value | Description |
|---|---|---|
| `NODE_ENV` | `production` | Enables strict validation & rate limiting |
| `PORT` | `5000` | Gateway listening port |
| `MONGODB_URI` | `mongodb+srv://<user>:<pass>@...` | MongoDB Atlas URI |
| `JWT_SECRET` | `random_64_char_hex` | 7-day token signing secret |
| `JWT_EXPIRES_IN` | `7d` | Token expiration period |
| `RESET_TOKEN_SECRET` | `random_64_char_hex` | Password reset token secret |
| `FRONTEND_URL` | `https://knowora.vercel.app` | Production frontend domain |
| `ALLOWED_ORIGINS` | `https://knowora.vercel.app` | Comma-separated CORS origins |
| `AI_SERVICE_URL` | `https://<your-ai-service>.onrender.com` | Deployed Python service URL |
| `AI_SERVICE_SECRET` | `your_64_char_shared_secret` | Must match AI service secret |
| `MAILJET_API_KEY` | `f3060826...` | Mailjet public API key |
| `MAILJET_API_SECRET` | `dd6daf2a...` | Mailjet private API secret |
| `MAILJET_SENDER_EMAIL`| `verified_sender@domain.com` | Sender address registered in Mailjet |
| `MAILJET_SENDER_NAME` | `Knowora Intelligence` | Sender display name |
| `OTP_EXPIRY_MINUTES` | `5` | Code expiration in minutes |
| `OTP_RESEND_COOLDOWN_SECONDS` | `60` | Cooldown period between code dispatches |
| `MAX_OTP_ATTEMPTS` | `5` | Maximum failed validation attempts |

5. Click **Create Web Service**. Verify health status at:
   `https://<your-backend>.onrender.com/health`

---

## 5. React Frontend Deployment (Vercel)

1. Log in to [Vercel](https://vercel.com/).
2. Click **Add New...** $\rightarrow$ **Project**.
3. Import your Git repository.
4. Configure Project Settings:
   - **Framework Preset**: `Vite`
   - **Root Directory**: Click `Edit` and select `frontend`
   - **Build Command**: `vite build` (or default `npm run build`)
   - **Output Directory**: `dist`
   - **Install Command**: `npm install`

5. Set **Environment Variables**:

| Variable Name | Value |
|---|---|
| `VITE_API_URL` | `https://<your-backend>.onrender.com/api` |

6. Click **Deploy**.
   Vercel reads `frontend/vercel.json` automatically, routing all SPA direct navigation (`/chat`, `/login`, `/register`) to `/index.html` without 404 errors.

---

## 6. Post-Deployment Verification Checklist

Once all three services are live, verify the end-to-end user workflow:

1. **User Registration & OTP Delivery**:
   - Navigate to `https://<your-frontend>.vercel.app/register`.
   - Enter name, email, and password.
   - Check recipient inbox for the 4-digit code dispatched via Mailjet.
   - Enter code and verify that session token is issued and redirected to workspace.

2. **MongoDB GridFS PDF Storage**:
   - In the chat interface, upload a multi-page PDF document.
   - Confirm upload completes.
   - Verify document status in MongoDB Atlas collection `pdfs.files` and `pdfs.chunks`.
   - Download the file from the UI to verify binary streaming from GridFS.

3. **Grounded RAG Chat with Streaming**:
   - Ask a question specific to the uploaded document content.
   - Verify that SSE token streaming renders tokens in real time.
   - Verify source citations display page numbers and relevance scores.

4. **Multi-Tenant Isolation**:
   - Register a second user account in an incognito window.
   - Verify that User B cannot view User A's uploaded documents, download User A's PDFs, or retrieve User A's vectors during chat.

---

## 7. Production Troubleshooting Guide

### Issue: Frontend returns Network Error or CORS Error
- **Cause**: `FRONTEND_URL` in Node backend does not match the exact Vercel URL.
- **Fix**: Update `FRONTEND_URL` and `ALLOWED_ORIGINS` in Render Node backend environment variables to include `https://<your-vercel-domain>.vercel.app`. Trigger a manual redeploy.

### Issue: Cold Starts on Free Render Tiers
- **Cause**: Free tier Render instances sleep after 15 minutes of inactivity. The first request takes 20-40 seconds to spin up.
- **Fix**: The Node client (`aiServiceClient.js`) includes built-in retry logic (`withRetry`) with backoff. For production enterprise workloads, upgrade services to Starter or Standard plans to keep them permanently awake.

### Issue: Page refresh on Vercel shows 404 Not Found
- **Cause**: Missing SPA rewrite configuration.
- **Fix**: Ensure `frontend/vercel.json` exists with the `rewrites` block mapping `/(.*)` to `/index.html`.

### Issue: 401 Unauthorized from AI Service
- **Cause**: `AI_SERVICE_SECRET` mismatch between Node backend and Python service.
- **Fix**: Verify both services have the exact same string value for `AI_SERVICE_SECRET`.
