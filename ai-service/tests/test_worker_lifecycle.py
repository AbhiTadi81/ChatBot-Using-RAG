import asyncio
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app import main
from app.core.config import settings, validate_runtime_config
from app.workers.job_worker import BackgroundJobWorker


def test_production_requires_backend_url_for_queued_ingestion(monkeypatch):
    monkeypatch.setattr(settings, "NODE_ENV", "production")
    monkeypatch.setattr(settings, "PINECONE_API_KEY", "pinecone-key")
    monkeypatch.setattr(settings, "GOOGLE_API_KEY", "google-key")
    monkeypatch.setattr(settings, "AI_SERVICE_SECRET", "shared-secret")
    monkeypatch.setattr(settings, "BACKEND_INTERNAL_URL", "")

    errors = validate_runtime_config()

    assert errors == ["BACKEND_INTERNAL_URL is required in production for queued ingestion."]


def test_fastapi_starts_and_stops_the_in_process_worker(monkeypatch):
    started = asyncio.Event()
    stopped = asyncio.Event()

    class FakeWorker:
        async def run(self, stop_event):
            started.set()
            await stop_event.wait()
            stopped.set()

    monkeypatch.setattr(settings, "NODE_ENV", "test")
    monkeypatch.setattr(settings, "PINECONE_API_KEY", "pinecone-key")
    monkeypatch.setattr(settings, "GOOGLE_API_KEY", "google-key")
    monkeypatch.setattr(settings, "AI_SERVICE_SECRET", "shared-secret")
    monkeypatch.setattr(settings, "BACKEND_INTERNAL_URL", "https://backend.example.test")
    monkeypatch.setattr(main, "BackgroundJobWorker", FakeWorker)

    async def exercise_lifecycle():
        await main.startup_event()
        await started.wait()
        worker_task = main.app.state.ingestion_worker_task
        await main.shutdown_event()

        assert stopped.is_set()
        assert worker_task.done()

    asyncio.run(exercise_lifecycle())


def test_worker_run_exits_when_shutdown_event_is_set():
    worker = object.__new__(BackgroundJobWorker)
    worker.worker_id = "test-worker"
    stop_event = asyncio.Event()
    claims = 0

    async def claim_no_job():
        nonlocal claims
        claims += 1
        stop_event.set()
        return None

    worker._claim_job = claim_no_job

    asyncio.run(worker.run(stop_event))

    assert claims == 1
