from fastapi import Header, HTTPException, status
from app.core.config import settings
from app.core.logging import logger

async def verify_service_secret(
    x_service_secret: str = Header(None, alias="x-service-secret")
):
    """
    Enforces internal service authentication between the Node.js API Gateway
    and the FastAPI AI Microservice.
    """
    expected_secret = settings.AI_SERVICE_SECRET
    if not expected_secret:
        logger.error("AI_SERVICE_SECRET is not configured; internal requests are disabled.")
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Internal service authentication is not configured."
        )

    if not x_service_secret or x_service_secret != expected_secret:
        logger.warning("Unauthorized internal service request rejected: Missing or invalid x-service-secret header")
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Unauthorized: Invalid internal service secret header"
        )
    return True
