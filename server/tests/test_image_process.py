import base64
import io

from fastapi.testclient import TestClient
from PIL import Image

import main

client = TestClient(main.app)


def _make_png_bytes(
    size: tuple[int, int] = (240, 240),
    fg_color: tuple[int, int, int, int] = (36, 58, 99, 255),
    transparent_bg: bool = True,
) -> bytes:
    bg = (0, 0, 0, 0) if transparent_bg else (255, 255, 255, 255)
    img = Image.new("RGBA", size, bg)
    x0, x1 = size[0] // 4, size[0] * 3 // 4
    y0, y1 = size[1] // 6, size[1] * 5 // 6
    for y in range(y0, y1):
        for x in range(x0, x1):
            img.putpixel((x, y), fg_color)
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    return buf.getvalue()


def _mock_rembg(monkeypatch, output_bytes: bytes | None = None) -> None:
    png_out = output_bytes if output_bytes is not None else _make_png_bytes()
    monkeypatch.setattr(main, "get_rembg_session", lambda: object())
    monkeypatch.setattr(main.rembg, "remove", lambda *_a, **_k: png_out)


def test_process_image_rejects_invalid_json():
    res = client.post(
        "/image/process",
        content="{not-valid-json",
        headers={"Content-Type": "application/json"},
    )
    assert res.status_code == 400


def test_process_image_rejects_missing_base64():
    res = client.post("/image/process", json={})
    assert res.status_code == 400


def test_process_image_rejects_invalid_base64():
    res = client.post("/image/process", json={"image_base64": "!!!not-base64!!!"})
    assert res.status_code == 400


def test_process_image_rejects_missing_multipart_file():
    res = client.post("/image/process", files={"wrong_field": ("a.png", b"123", "image/png")})
    assert res.status_code == 400


def test_process_image_rejects_empty_file():
    res = client.post("/image/process", files={"file": ("empty.png", b"", "image/png")})
    assert res.status_code == 400


def test_process_image_rejects_oversized_file():
    large_payload = b"0" * (20 * 1024 * 1024 + 10)
    res = client.post("/image/process", files={"file": ("large.png", large_payload, "image/png")})
    assert res.status_code == 400


def test_process_image_rejects_non_image():
    res = client.post("/image/process", files={"file": ("test.txt", b"Hello world non image", "text/plain")})
    assert res.status_code == 400


def test_process_image_rejects_non_clothing(monkeypatch):
    png_bytes = _make_png_bytes(transparent_bg=False)
    _mock_rembg(monkeypatch, _make_png_bytes(transparent_bg=True))
    monkeypatch.setattr(
        main,
        "classify_clothing_with_ollama",
        lambda *_a, **_k: {
            "is_clothing": False,
            "rejection_reason": "Vui lòng chọn hoặc chụp ảnh trang phục để mặc (Áo, Quần, Váy, Giày)!",
        },
    )

    b64_data = base64.b64encode(png_bytes).decode("ascii")
    res = client.post("/image/process", json={"image_base64": b64_data})
    assert res.status_code == 200
    data = res.json()
    assert data["success"] is False
    assert data["is_clothing"] is False
    assert data["rejection_reason"]


def test_process_image_fallback_heuristic_when_ollama_unavailable(monkeypatch):
    input_bytes = _make_png_bytes(transparent_bg=False)
    _mock_rembg(monkeypatch, _make_png_bytes(transparent_bg=True))
    monkeypatch.setattr(main, "classify_clothing_with_ollama", lambda *_a, **_k: None)

    b64_data = base64.b64encode(input_bytes).decode("ascii")
    res = client.post("/image/process", json={"image_base64": f"data:image/png;base64,{b64_data}"})
    assert res.status_code == 200
    data = res.json()
    assert data["success"] is True
    assert data["is_clothing"] is True
    assert data["category"] in ["Áo", "Quần", "Váy", "Đầm", "Giày"]
    assert data["image_base64"].startswith("data:image/png;base64,")
    assert "palette" in data
    assert data["color"]["hex"].startswith("#")

    decoded = base64.b64decode(data["image_base64"].split(",", 1)[1])
    out_img = Image.open(io.BytesIO(decoded))
    assert out_img.mode == "RGBA"


def test_process_image_success_json_base64(monkeypatch):
    input_bytes = _make_png_bytes(transparent_bg=False)
    _mock_rembg(monkeypatch, _make_png_bytes(transparent_bg=True))
    monkeypatch.setattr(
        main,
        "classify_clothing_with_ollama",
        lambda *_a, **_k: {
            "is_clothing": True,
            "category": "Áo",
            "name": "Áo thun xanh navy",
            "color_name": "Xanh đậm",
            "formality": 1,
            "contexts": ["Đi học", "Đi chơi"],
        },
    )

    b64_data = base64.b64encode(input_bytes).decode("ascii")
    res = client.post("/image/process", json={"image_base64": b64_data})
    assert res.status_code == 200
    data = res.json()
    assert data["success"] is True
    assert data["category"] == "Áo"
    assert data["name"] == "Áo thun xanh navy"
    assert data["color"]["closest_palette_id"] == "navy"
    assert "pattern" in data
    assert isinstance(data["extra_colors"], list)
    assert data["format"] == "png"


def test_process_image_success_multipart(monkeypatch):
    input_bytes = _make_png_bytes(transparent_bg=False)
    _mock_rembg(monkeypatch, _make_png_bytes(transparent_bg=True))
    monkeypatch.setattr(
        main,
        "classify_clothing_with_ollama",
        lambda *_a, **_k: {
            "is_clothing": True,
            "category": "Quần",
            "name": "Quần jeans xanh đậm",
            "color_name": "Xanh đậm",
            "formality": 3,
            "contexts": ["Đi học", "Đi làm"],
        },
    )

    res = client.post("/image/process", files={"file": ("pants.png", input_bytes, "image/png")})
    assert res.status_code == 200
    data = res.json()
    assert data["success"] is True
    assert data["category"] == "Quần"
    assert data["color"]["hex"].startswith("#")


def test_classify_ollama_disabled_returns_none(monkeypatch):
    monkeypatch.setattr(main, "OLLAMA_ENABLED", False)
    result = main.classify_clothing_with_ollama(_make_png_bytes(transparent_bg=False), "Đen", None)
    assert result is None
