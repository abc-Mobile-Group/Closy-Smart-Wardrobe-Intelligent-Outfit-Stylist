import pytest
from fastapi.testclient import TestClient

import main

client = TestClient(main.app, headers={"X-Telemetry-Key": "test-key"})


@pytest.fixture(autouse=True)
def _summary_key(monkeypatch):
    monkeypatch.setattr(main, "TELEMETRY_SUMMARY_KEY", "test-key")


def test_summary_requires_key(monkeypatch):
    anon = TestClient(main.app)
    assert anon.get("/telemetry/summary").status_code == 401
    assert anon.get("/telemetry/summary", headers={"X-Telemetry-Key": "sai"}).status_code == 401
    monkeypatch.setattr(main, "TELEMETRY_SUMMARY_KEY", "")
    assert client.get("/telemetry/summary").status_code == 401


def test_telemetry_empty_summary(monkeypatch, tmp_path):
    monkeypatch.setattr(main, "TELEMETRY_LOG_PATH", str(tmp_path / "missing.jsonl"))
    res = client.get("/telemetry/summary")
    assert res.status_code == 200
    data = res.json()
    assert data["total_events"] == 0
    assert data["unique_sessions"] == 0
    assert data["image_process"]["total"] == 0


def test_telemetry_rejects_invalid_event(monkeypatch, tmp_path):
    monkeypatch.setattr(main, "TELEMETRY_LOG_PATH", str(tmp_path / "events.jsonl"))
    assert client.post("/telemetry/events", json={}).status_code == 400
    assert client.post("/telemetry/events", json={"event": "bad event!"}).status_code == 400
    assert (
        client.post(
            "/telemetry/events",
            content="{broken",
            headers={"Content-Type": "application/json"},
        ).status_code
        == 400
    )


def test_telemetry_records_sanitizes_and_summarizes(monkeypatch, tmp_path):
    log_file = tmp_path / "events.jsonl"
    monkeypatch.setattr(main, "TELEMETRY_LOG_PATH", str(log_file))

    events = [
        {"event": "app_open", "session_id": "s1", "platform": "android"},
        {
            "event": "item_add_started",
            "session_id": "s1",
            "platform": "android",
            "meta": {
                "safe": "ok",
                "img": "data:image/png;base64,AAAA",
                "huge": "x" * 250,
            },
        },
        {"event": "image_process_success", "session_id": "s1", "platform": "android", "duration_ms": 2800},
        {"event": "image_process_success", "session_id": "s2", "platform": "android", "duration_ms": 4200},
        {"event": "image_process_fallback", "session_id": "s2", "platform": "web", "duration_ms": 3400},
        {"event": "item_add_completed", "session_id": "s1", "platform": "android"},
        {"event": "outfit_suggested", "session_id": "s2", "platform": "android"},
        {
            "event": "crash_boundary",
            "session_id": "s2",
            "platform": "android",
            "error": {"name": "TypeError", "message": "Boom"},
        },
    ]

    for ev in events:
        r = client.post("/telemetry/events", json=ev)
        assert r.status_code == 200 and r.json() == {"ok": True}

    raw_text = log_file.read_text(encoding="utf-8")
    assert "data:image/png;base64" not in raw_text
    assert "x" * 250 not in raw_text

    summary = client.get("/telemetry/summary").json()
    assert summary["total_events"] == 8
    assert summary["unique_sessions"] == 2
    assert summary["by_platform"] == {"android": 7, "web": 1}
    assert summary["add_item_funnel"] == {
        "started": 1,
        "completed": 1,
        "completion_rate_pct": 100.0,
    }
    assert summary["image_process"]["total"] == 3
    assert summary["image_process"]["success"] == 2
    assert summary["image_process"]["fallback"] == 1
    assert summary["image_process"]["success_rate_pct"] == 66.7
    assert summary["image_process"]["p50_ms"] == 3400.0
    assert summary["image_process"]["p95_ms"] == 4200.0
    assert summary["reliability"]["crash_count"] == 1
    assert summary["reliability"]["total_errors"] == 1
    assert summary["reliability"]["recent_errors"][0]["error"]["name"] == "TypeError"
