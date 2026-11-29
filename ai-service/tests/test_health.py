import asyncio
import sys
from pathlib import Path
from types import SimpleNamespace

from fastapi import Response

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.api.routes import health


def test_health_is_unhealthy_until_required_services_are_ready(monkeypatch):
    monkeypatch.setattr(health.retrieval_service, "index", None)
    monkeypatch.setattr(health.retrieval_service, "sparse_index", None)
    monkeypatch.setattr(health.settings, "AI_SERVICE_SECRET", "")
    monkeypatch.setattr(health, "llm_service", SimpleNamespace(is_ready=False))
    response = Response()

    payload = asyncio.run(health.health_check(response))

    assert response.status_code == 503
    assert payload["status"] == "unhealthy"
    assert payload["service_secret_configured"] is False


def test_health_is_healthy_when_required_services_are_ready(monkeypatch):
    monkeypatch.setattr(health.retrieval_service, "index", object())
    monkeypatch.setattr(health.retrieval_service, "sparse_index", object())
    monkeypatch.setattr(health.settings, "AI_SERVICE_SECRET", "configured")
    monkeypatch.setattr(health, "llm_service", SimpleNamespace(is_ready=True))
    response = Response()

    payload = asyncio.run(health.health_check(response))

    assert response.status_code == 200
    assert payload["status"] == "healthy"
