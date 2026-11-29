from fastapi import FastAPI, Depends
from fastapi.middleware.cors import CORSMiddleware
from app.core.config import settings
from app.core.logging import logger
from app.core.security import verify_service_secret
from app.api.routes import health, documents, ingestion, chat

app = FastAPI(
    title=settings.PROJECT_NAME,
    description="Production-grade AI RAG Microservice powered by Pinecone and FastAPI",
    version="1.0.0"
)

# Configure CORS (never combine wildcard origin '*' with allow_credentials=True)
origins = [o.strip().rstrip("/") for o in settings.ALLOWED_ORIGINS.split(",") if o.strip()]
if not origins:
    origins = ["*"]

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=origins != ["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

# 1. Public Health Check Endpoint (Unauthenticated for Render/monitoring)
app.include_router(health.router)

# 2. Protected Internal Endpoints (Authenticated via x-service-secret)
app.include_router(
    documents.router,
    prefix=settings.API_V1_STR,
    dependencies=[Depends(verify_service_secret)]
)
app.include_router(
    ingestion.router,
    prefix=settings.API_V1_STR,
    dependencies=[Depends(verify_service_secret)]
)
app.include_router(
    chat.router,
    prefix=settings.API_V1_STR,
    dependencies=[Depends(verify_service_secret)]
)

@app.on_event("startup")
async def startup_event():
    logger.info("==================================================")
    logger.info("   Knowora - RAG Microservice Started           ")
    logger.info(f"   Pinecone Index: {settings.PINECONE_INDEX_NAME}")
    logger.info(f"   Port: {settings.PORT} | Host: 0.0.0.0")
    logger.info("==================================================")

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("app.main:app", host="0.0.0.0", port=settings.PORT, reload=settings.NODE_ENV != "production")

