import base64
import io

import numpy as np
from fastapi.testclient import TestClient
from PIL import Image

import main

client = TestClient(main.app)


def _make_shirt_png_bytes(size: tuple[int, int] = (200, 200), color=(36, 58, 99, 255)) -> bytes:
    img = Image.new("RGBA", size, (0, 0, 0, 0))
    for y in range(30, size[1] - 30):
        for x in range(40, size[0] - 40):
            img.putpixel((x, y), color)
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    return buf.getvalue()


def test_health():
    r = client.get("/health")
    assert r.status_code == 200
    data = r.json()
    assert data["ok"] is True
    assert data["rembg_model"] == main.REMBG_MODEL
    assert isinstance(data["ollama_enabled"], bool)


def test_keep_main_blobs_removes_small_noise_and_keeps_secondary_part():
    img = Image.new("RGBA", (200, 200), (0, 0, 0, 0))
    # Mảng chính: 50x50 = 2500 px
    for y in range(20, 70):
        for x in range(20, 70):
            img.putpixel((x, y), (20, 40, 80, 255))
    # Mảng phụ lớn (ví dụ ống quần thứ 2): 30x30 = 900 px (>= 10% mảng chính -> giữ)
    for y in range(100, 130):
        for x in range(100, 130):
            img.putpixel((x, y), (20, 40, 80, 255))
    # Mảnh vụn nhỏ: 5x5 = 25 px (< 10% mảng chính -> xóa)
    for y in range(170, 175):
        for x in range(10, 15):
            img.putpixel((x, y), (20, 40, 80, 255))

    cleaned = main.keep_main_blobs(img)
    alpha = np.array(cleaned.split()[-1])

    assert alpha[40, 40] == 255, "Mảng chính phải được giữ"
    assert alpha[115, 115] == 255, "Mảng phụ lớn (>=10%) phải được giữ"
    assert alpha[172, 12] == 0, "Mảnh vụn nhỏ (<10%) phải bị xóa"


def test_rate_limit_blocks_after_20_requests(monkeypatch):
    png_bytes = _make_shirt_png_bytes()
    b64_data = base64.b64encode(png_bytes).decode("ascii")

    monkeypatch.setattr(main, "get_rembg_session", lambda: object())
    monkeypatch.setattr(main.rembg, "remove", lambda *_a, **_k: png_bytes)
    monkeypatch.setattr(main, "classify_clothing_with_ollama", lambda *_a, **_k: None)

    headers_a = {"X-Forwarded-For": "1.2.3.4, 10.0.0.1"}
    for idx in range(20):
        res = client.post("/image/process", headers=headers_a, json={"image_base64": b64_data})
        assert res.status_code == 200, f"Request {idx + 1} lẽ ra phải pass"

    blocked = client.post("/image/process", headers=headers_a, json={"image_base64": b64_data})
    assert blocked.status_code == 429

    other_ip = client.post(
        "/image/process",
        headers={"X-Forwarded-For": "5.6.7.8"},
        json={"image_base64": b64_data},
    )
    assert other_ip.status_code == 200


def test_rate_limit_counts_separately_and_ignores_query(monkeypatch, tmp_path):
    monkeypatch.setattr(main, "TELEMETRY_LOG_PATH", str(tmp_path / "e.jsonl"))
    for _ in range(25):
        assert client.post("/telemetry/events", json={"event": "app_open"}).status_code == 200
    for _ in range(20):
        assert client.post("/image/process?limit=999999", json={}).status_code == 400
    assert client.post("/image/process?limit=999999", json={}).status_code == 429


def test_cf_header_only_trusted_when_enabled(monkeypatch):
    class Req:
        headers = {"cf-connecting-ip": "9.9.9.9", "x-forwarded-for": "1.1.1.1"}
        client = None

    monkeypatch.setattr(main, "TRUST_CF_CONNECTING_IP", False)
    assert main._client_ip(Req()) == "1.1.1.1"
    monkeypatch.setattr(main, "TRUST_CF_CONNECTING_IP", True)
    assert main._client_ip(Req()) == "9.9.9.9"
