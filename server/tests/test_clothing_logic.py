import io
import json

import requests
from PIL import Image

import main


def _sample_img() -> tuple[bytes, Image.Image]:
    img = Image.new("RGBA", (200, 200), (36, 58, 99, 255))
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    return buf.getvalue(), img


def test_gemini_disabled_without_api_key(monkeypatch):
    monkeypatch.setattr(main, "GEMINI_API_KEY", "")
    raw, img = _sample_img()
    assert main.classify_clothing_with_gemini(raw, "Xanh đậm", img) is None


def test_gemini_parses_clothing_json(monkeypatch):
    captured = {}

    class FakeResp:
        status_code = 200
        text = ""

        def json(self):
            payload = {
                "is_clothing": True,
                "category": "Quần",
                "name": "Quần jeans xanh đậm",
                "color_name": "Xanh đậm",
                "formality": 2,
                "contexts": ["Đi học", "Đi chơi", "Invalid"],
            }
            return {"candidates": [{"content": {"parts": [{"text": json.dumps(payload)}]}}]}

    def fake_post(url, headers=None, json=None, timeout=None):
        captured["url"] = url
        captured["headers"] = headers
        captured["json"] = json
        captured["timeout"] = timeout
        return FakeResp()

    monkeypatch.setattr(main, "GEMINI_API_KEY", "test-key-123")
    monkeypatch.setattr(main.requests, "post", fake_post)
    raw, img = _sample_img()
    res = main.classify_clothing_with_gemini(raw, "Xanh đậm", img)

    assert res is not None
    assert res["is_clothing"] is True
    assert res["category"] == "Quần"
    assert res["name"] == "Quần jeans xanh đậm"
    assert res["color_name"] == "Xanh đậm"
    assert res["formality"] == 2
    assert res["contexts"] == ["Đi học", "Đi chơi"]
    assert "test-key-123" not in captured["url"], "Không được truyền API key qua URL"
    assert captured["headers"]["x-goog-api-key"] == "test-key-123"
    assert captured["json"]["generationConfig"]["thinkingConfig"] == {"thinkingLevel": "minimal"}


def test_gemini_retries_without_thinking_config_on_400(monkeypatch):
    calls = []

    class FakeResp:
        def __init__(self, code, payload=None):
            self.status_code = code
            self.text = ""
            self._payload = payload or {}

        def json(self):
            return self._payload

    def fake_post(_url, headers=None, json=None, timeout=None):
        calls.append(json)
        if len(calls) == 1:
            return FakeResp(400)
        payload = {
            "is_clothing": True,
            "category": "Áo",
            "name": "Áo sơ mi trắng",
            "color_name": "Trắng",
            "formality": 4,
            "contexts": ["Đi làm"],
        }
        return FakeResp(200, {"candidates": [{"content": {"parts": [{"text": json_lib.dumps(payload)}]}}]})

    import json as json_lib

    monkeypatch.setattr(main, "GEMINI_API_KEY", "test-key-123")
    monkeypatch.setattr(main.requests, "post", fake_post)
    raw, img = _sample_img()
    res = main.classify_clothing_with_gemini(raw, "Trắng", img)

    assert len(calls) == 2
    assert "thinkingConfig" in calls[0]["generationConfig"]
    assert "thinkingConfig" not in calls[1]["generationConfig"]
    assert res is not None and res["category"] == "Áo"


def test_keep_main_blobs_strips_halo_and_fills_small_hole():
    import numpy as np

    img = Image.new("RGBA", (100, 100), (0, 0, 0, 0))
    # Solid dark garment square (20..79, 20..79)
    for y in range(20, 80):
        for x in range(20, 80):
            img.putpixel((x, y), (20, 20, 20, 255))
    # Interior 3x3 hole (false transparent spot on logo/button)
    for y in range(48, 51):
        for x in range(48, 51):
            img.putpixel((x, y), (20, 20, 20, 0))
    # Exterior faint shadow/halo attached to right edge
    for y in range(30, 70):
        for x in range(80, 86):
            img.putpixel((x, y), (180, 180, 180, 45))

    out = main.keep_main_blobs(img)
    out_arr = np.array(out)
    # Interior hole should be filled to opaque
    assert int(out_arr[49, 49, 3]) == 255
    # Exterior faint halo should be stripped to transparent
    assert int(out_arr[50, 82, 3]) == 0
    # Main body stays opaque
    assert int(out_arr[30, 30, 3]) == 255


def test_keep_main_blobs_preserves_low_contrast_white_shirt():
    import numpy as np

    img = Image.new("RGBA", (100, 100), (0, 0, 0, 0))
    for y in range(20, 80):
        for x in range(25, 75):
            img.putpixel((x, y), (245, 244, 240, 125))

    out = main.keep_main_blobs(img)
    out_arr = np.array(out)
    assert int(out_arr[50, 50, 3]) >= 180
    assert int(out_arr[5, 5, 3]) == 0


def test_gemini_rejects_non_clothing(monkeypatch):
    class FakeResp:
        status_code = 200
        text = ""

        def json(self):
            payload = {"is_clothing": False, "rejection_reason": "Không phải trang phục"}
            return {"candidates": [{"content": {"parts": [{"text": json.dumps(payload)}]}}]}

    monkeypatch.setattr(main, "GEMINI_API_KEY", "test-key-123")
    monkeypatch.setattr(main.requests, "post", lambda *_a, **_k: FakeResp())
    raw, img = _sample_img()
    res = main.classify_clothing_with_gemini(raw, "Trắng", img)
    assert res == {"is_clothing": False, "rejection_reason": "Không phải trang phục"}


def test_gemini_timeout_falls_back_none(monkeypatch):
    def fake_post(*_a, **_k):
        raise requests.Timeout("timeout")

    monkeypatch.setattr(main, "GEMINI_API_KEY", "test-key-123")
    monkeypatch.setattr(main.requests, "post", fake_post)
    raw, img = _sample_img()
    assert main.classify_clothing_with_gemini(raw, "Trắng", img) is None


def test_color_preset_semantic_resolution():
    fallback = {"id": "white", "name": "Trắng", "hex": "#FFFFFF"}
    c1 = main.resolve_clothing_color_preset("", "Áo sơ mi xanh ô liu", fallback)
    assert c1["id"] == "olive" and c1["name"] == "Ô liu", f"Sai màu ô liu: {c1}"

    c2 = main.resolve_clothing_color_preset("", "Váy đầm hồng pastel", fallback)
    assert c2["id"] == "dusty-pink" and c2["name"] == "Hồng phấn", f"Sai màu hồng pastel: {c2}"

    c3 = main.resolve_clothing_color_preset("", "Quần jeans xanh đậm", fallback)
    assert c3["id"] == "navy" and c3["name"] == "Xanh đậm", f"Sai màu xanh đậm: {c3}"

    c4 = main.resolve_clothing_color_preset("", "Áo thun màu kem Lovely", fallback)
    assert c4["id"] == "cream" and c4["name"] == "Kem", f"Sai màu kem: {c4}"


def test_heuristic_pants():
    img_pants = Image.new("RGBA", (200, 400), (0, 0, 0, 0))
    for y in range(50, 380):
        for x in range(40, 160):
            if y > 180 and 95 <= x <= 105:
                continue
            img_pants.putpixel((x, y), (36, 58, 99, 255))

    res_pants = main.classify_clothing_heuristic(img_pants, "Xanh đậm")
    assert res_pants["category"] == "Quần", f"Quần jeans bị phân loại sai thành {res_pants['category']}"
    assert "Quần" in res_pants["name"], f"Tên quần không chuẩn: {res_pants['name']}"


def test_heuristic_dress():
    img_dress = Image.new("RGBA", (200, 400), (0, 0, 0, 0))
    for y in range(40, 380):
        half_w = 30 + int((y - 40) * 0.15)
        for x in range(100 - half_w, 100 + half_w):
            img_dress.putpixel((x, y), (210, 155, 155, 255))

    res_dress = main.classify_clothing_heuristic(img_dress, "Hồng phấn")
    assert res_dress["category"] in ["Đầm", "Váy"], f"Đầm bị phân loại sai: {res_dress['category']}"


def test_heuristic_shirt():
    img_shirt = Image.new("RGBA", (300, 300), (0, 0, 0, 0))
    for y in range(40, 260):
        for x in range(60, 240):
            img_shirt.putpixel((x, y), (255, 255, 255, 255))

    res_shirt = main.classify_clothing_heuristic(img_shirt, "Trắng")
    assert res_shirt["category"] == "Áo", f"Áo bị phân loại sai thành {res_shirt['category']}"


def test_dark_navy_jeans_not_misclassified_as_black():
    from color_extractor import match_closest_preset

    navy = match_closest_preset(20, 34, 58)
    assert navy["id"] == "navy", f"Quần jeans xanh đậm bị nhận nhầm thành {navy}"

    black = match_closest_preset(20, 22, 24)
    assert black["id"] == "black", f"Màu đen bị nhận nhầm thành {black}"


def test_parse_keeps_pattern_and_extra_colors():
    res = main._parse_vision_classification(
        json.dumps({"is_clothing": True, "category": "Áo", "pattern": "Stripe", "extra_colors": ["Trắng", "Đỏ", "Đen"]}),
        "Xanh đậm",
    )
    assert res["pattern"] == "stripe"
    assert res["extra_colors"] == ["Trắng", "Đỏ"]
    bad = main._parse_vision_classification(
        json.dumps({"is_clothing": True, "pattern": "lạ", "extra_colors": "Trắng"}), "Đen"
    )
    assert bad["pattern"] is None and bad["extra_colors"] == []
    assert '"pattern"' in main._vision_prompt() and '"extra_colors"' in main._vision_prompt()
