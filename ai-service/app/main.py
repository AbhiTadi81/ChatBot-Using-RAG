from fastapi import FastAPI, Depends
from app.core.config import settings, validate_runtime_config
from app.core.logging import logger
from app.core.security import verify_service_secret
from app.api.routes import health, documents, ingestion, chat

app = FastAPI(
    title=settings.PROJECT_NAME,
    description="Production-grade AI RAG Microservice powered by Pinecone and FastAPI",
    version="1.0.0"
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
    configuration_errors = validate_runtime_config()
    if configuration_errors and settings.NODE_ENV == "production":
        raise RuntimeError(
            "AI service production configuration is incomplete: "
            + "; ".join(configuration_errors)
        )
    for configuration_error in configuration_errors:
        logger.warning(configuration_error)

    logger.info("==================================================")
    logger.info("   Knowora - RAG Microservice Started           ")
    logger.info(f"   Pinecone Index: {settings.PINECONE_INDEX_NAME}")
    logger.info(f"   Port: {settings.PORT} | Host: 0.0.0.0")
    logger.info("==================================================")

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("app.main:app", host="0.0.0.0", port=settings.PORT, reload=settings.NODE_ENV != "production")

