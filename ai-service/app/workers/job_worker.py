import asyncio
import logging
import os
import socket
import tempfile
import time
from pathlib import Path
from typing import Any, Dict, Optional
from urllib.parse import urljoin
from urllib.parse import urlparse

os.environ.setdefault("HF_HUB_DISABLE_XET", "1")
os.environ.setdefault("HF_HUB_DISABLE_SYMLINKS_WARNING", "1")

import requests

from app.core.config import settings
from app.core.conversation import conversation_namespace
from app.services.document_service import document_service
from app.services.retrieval_service import retrieval_service

logger = logging.getLogger("knowora.worker")
POLL_INTERVAL_SECONDS = 2
HEARTBEAT_INTERVAL_SECONDS = 60


class BackgroundJobWorker:
    def __init__(self) -> None:
        is_prod = settings.NODE_ENV == "production"
        self.backend_url = settings.BACKEND_INTERNAL_URL
        if not self.backend_url:
            raise RuntimeError(
                "BACKEND_INTERNAL_URL is required for the AI background worker."
            )
        parsed_backend_url = urlparse(self.backend_url)
        if parsed_backend_url.scheme not in ("http", "https") or not parsed_backend_url.netloc:
            raise RuntimeError("BACKEND_INTERNAL_URL must be a valid HTTP(S) URL.")
        if is_prod and (
            parsed_backend_url.scheme != "https"
            or parsed_backend_url.hostname in ("localhost", "127.0.0.1", "::1")
        ):
            raise RuntimeError(
                "BACKEND_INTERNAL_URL cannot target localhost/127.0.0.1 in production."
            )
        self.service_secret = settings.AI_SERVICE_SECRET
        self.worker_id = f"{socket.gethostname()}-{os.getpid()}"
        if not self.service_secret:
            raise RuntimeError(
                "AI_SERVICE_SECRET is required to run the worker."
            )

    def _backend_request(self, method: str, path: str, **kwargs: Any) -> requests.Response:
        response = requests.request(
            method,
            urljoin(f"{self.backend_url}/", path.lstrip("/")),
            headers={"x-service-secret": self.service_secret},
            timeout=(5, 60),
            **kwargs
        )
        response.raise_for_status()
        return response

    def _set_document_status(
        self,
        document_id: str,
        conversation_id: str,
        status: str,
        **details: Any
    ) -> None:
        self._backend_request(
            "PATCH",
            f"/internal/documents/{document_id}/ingestion",
            json={"conversationId": conversation_id, "status": status, **details}
        )

    def _ingest_document(self, job: Dict[str, Any]) -> None:
        job_id = job["id"]
        document_id = job["documentId"]
        conversation_id = job["conversationId"]
        user_id = job["userId"]
        filename = job.get("filename", "document.pdf")
        logger.info(
            "[WORKER] Job picked up: job_id=%s type=ingest_document document_id=%s conversation_id=%s filename='%s' attempt=%s",
            job_id,
            document_id,
            conversation_id,
            filename,
            job.get("attempts", 1),
        )
        self._set_document_status(document_id, conversation_id, "PROCESSING")

        response = self._backend_request(
            "GET",
            f"/internal/documents/{document_id}/file",
            params={"conversationId": conversation_id, "userId": user_id},
            stream=True
        )
        temp_path: Optional[Path] = None
        try:
            with tempfile.NamedTemporaryFile(suffix=".pdf", delete=False) as temp_file:
                temp_path = Path(temp_file.name)
                for chunk in response.iter_content(chunk_size=64 * 1024):
                    if chunk:
                        temp_file.write(chunk)
            result = document_service.process_document(
                document_id=document_id,
                conversation_id=conversation_id,
                filename=filename,
                file_path=str(temp_path),
                user_id=user_id,
                progress_callback=lambda stage: self._set_document_status(
                    document_id,
                    conversation_id,
                    stage
                )
            )
            self._set_document_status(
                document_id,
                conversation_id,
                "COMPLETED",
                pageCount=result["page_count"],
                chunkCount=result["chunks_count"],
                denseEmbeddingModel=result.get("dense_model"),
                sparseEmbeddingModel=result.get("sparse_model"),
                denseDimension=result.get("dimension"),
                vectorIndexName=result.get("vector_index"),
                sparseIndexName=result.get("sparse_index"),
                ingestionVersion=result.get("ingestion_version")
            )
            logger.info(
                "[WORKER] Document status updated to COMPLETED: document_id=%s pages=%s chunks=%s",
                document_id,
                result["page_count"],
                result["chunks_count"],
            )
        finally:
            response.close()
            if temp_path and temp_path.exists():
                temp_path.unlink()

    def _cleanup_conversation(self, job: Dict[str, Any]) -> None:
        conversation_id = job["conversationId"]
        retrieval_service.delete_conversation(conversation_namespace(conversation_id))
        self._backend_request(
            "PATCH",
            f"/internal/conversations/{conversation_id}/cleanup",
            json={"status": "CLOSED"}
        )

    async def _claim_job(self) -> Optional[Dict[str, Any]]:
        response = await asyncio.to_thread(
            self._backend_request,
            "POST",
            "/internal/jobs/claim",
            json={"workerId": self.worker_id}
        )
        job = response.json().get("job")
        return job if isinstance(job, dict) else None

    async def _heartbeat(self, job_id: str) -> None:
        while True:
            await asyncio.sleep(HEARTBEAT_INTERVAL_SECONDS)
            try:
                await asyncio.to_thread(
                    self._backend_request,
                    "PATCH",
                    f"/internal/jobs/{job_id}/heartbeat",
                    json={"workerId": self.worker_id}
                )
            except requests.RequestException:
                logger.exception("Could not renew lease for job %s", job_id)

    async def _process(self, job: Dict[str, Any]) -> None:
        if job["type"] == "ingest_document":
            await asyncio.to_thread(self._ingest_document, job)
        elif job["type"] == "cleanup_conversation":
            await asyncio.to_thread(self._cleanup_conversation, job)
        else:
            raise ValueError(f"Unknown background job type: {job.get('type')}")

    async def _run_job(self, job: Dict[str, Any]) -> None:
        job_id = job["id"]
        document_id = job.get("documentId") or ""
        t_start = time.perf_counter()
        heartbeat_task = asyncio.create_task(self._heartbeat(job_id))
        try:
            await self._process(job)
            await asyncio.to_thread(
                self._backend_request,
                "PATCH",
                f"/internal/jobs/{job_id}/complete",
                json={"workerId": self.worker_id}
            )
            logger.info(
                "[WORKER] Job completed: job_id=%s type=%s document_id=%s duration_ms=%.1f",
                job_id,
                job["type"],
                document_id,
                (time.perf_counter() - t_start) * 1000.0,
            )
        except Exception as error:
            duration_ms = round((time.perf_counter() - t_start) * 1000.0, 1)
            http_status = getattr(getattr(error, "response", None), "status_code", None)
            is_terminal = isinstance(error, ValueError) or http_status in (400, 404, 409, 422)
            logger.error(
                "[WORKER] service=ai-worker operation=%s document_id=%s job_id=%s terminal=%s duration_ms=%s error=%s",
                job["type"],
                document_id,
                job_id,
                is_terminal,
                duration_ms,
                str(error),
            )
            try:
                response = await asyncio.to_thread(
                    self._backend_request,
                    "PATCH",
                    f"/internal/jobs/{job_id}/fail",
                    json={
                        "workerId": self.worker_id,
                        "error": str(error)[:1000],
                        "terminal": is_terminal,
                    }
                )
                logger.warning(
                    "[WORKER] Job %s recorded as %s after attempt %s",
                    job_id,
                    response.json().get("status"),
                    response.json().get("attempts")
                )
            except requests.RequestException:
                logger.exception("Could not report failure for background job %s", job_id)
        finally:
            heartbeat_task.cancel()
            try:
                await heartbeat_task
            except asyncio.CancelledError:
                pass

    async def _wait_for_next_poll(self, stop_event: Optional[asyncio.Event]) -> None:
        if stop_event is None:
            await asyncio.sleep(POLL_INTERVAL_SECONDS)
            return
        try:
            await asyncio.wait_for(stop_event.wait(), timeout=POLL_INTERVAL_SECONDS)
        except asyncio.TimeoutError:
            pass

    async def run(self, stop_event: Optional[asyncio.Event] = None) -> None:
        logger.info("Polling MongoDB-backed jobs as %s", self.worker_id)
        while stop_event is None or not stop_event.is_set():
            try:
                job = await self._claim_job()
                if job:
                    await self._run_job(job)
                else:
                    await self._wait_for_next_poll(stop_event)
            except requests.RequestException:
                logger.exception("Could not connect to the backend job API; retrying shortly")
                await self._wait_for_next_poll(stop_event)


async def main() -> None:
    logging.basicConfig(level=os.getenv("LOG_LEVEL", "INFO"))
    await BackgroundJobWorker().run()


if __name__ == "__main__":
    asyncio.run(main())
