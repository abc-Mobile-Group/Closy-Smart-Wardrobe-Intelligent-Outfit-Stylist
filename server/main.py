"""Closy server: kiểm tra sống và xử lý ảnh trang phục (tách nền, màu sắc, nhận diện bằng AI).
Không còn tài khoản: giới hạn tốc độ theo IP để tránh lạm dụng."""
from contextlib import asynccontextmanager
from datetime import datetime, timezone
from scipy import ndimage
import asyncio
import base64
import hmac
import io
import json
import os
import re
import threading
import time

import numpy as np
import requests
import rembg
from dotenv import load_dotenv
from fastapi import Depends, FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from PIL import Image, ImageOps
from starlette.concurrency import run_in_threadpool

# Nạp cấu hình từ .env trước khi đọc biến môi trường
load_dotenv(os.path.join(os.path.dirname(__file__), ".env"))
load_dotenv()

try:
    from color_extractor import COLOR_NAMES_FOR_PROMPT, PRESET_BY_ID, VALID_PATTERNS, build_pattern_and_extras, extract_colors_from_rgba, preset_from_text
except ImportError:
    from server.color_extractor import COLOR_NAMES_FOR_PROMPT, PRESET_BY_ID, VALID_PATTERNS, build_pattern_and_extras, extract_colors_from_rgba, preset_from_text

Image.MAX_IMAGE_PIXELS = 40_000_000  # chặn decompression bomb
MAX_IMAGE_SIZE = 20 * 1024 * 1024  # 20MB
ALLOWED_ORIGINS = [o.strip() for o in os.environ.get("ALLOWED_ORIGINS", "*").split(",") if o.strip()]

# Chỉ bật khi server chỉ nhận request qua Cloudflare (tunnel); nếu không, header này giả được
TRUST_CF_CONNECTING_IP = os.environ.get("TRUST_CF_CONNECTING_IP", "false").strip().lower() in {"1", "true", "yes", "on"}

# Khóa đọc /telemetry/summary (header X-Telemetry-Key). Để trống = khóa hẳn endpoint.
TELEMETRY_SUMMARY_KEY = os.environ.get("TELEMETRY_SUMMARY_KEY", "").strip()

# Gemini Vision API (ưu tiên số 1 nếu có GEMINI_API_KEY — nhẹ, nhanh, không cần GPU)
GEMINI_API_KEY = os.environ.get("GEMINI_API_KEY", "").strip()
GEMINI_MODEL = os.environ.get("GEMINI_MODEL", "gemini-3.5-flash-lite").strip()
GEMINI_TIMEOUT = float(os.environ.get("GEMINI_TIMEOUT", "12"))

# Mô hình đa phương thức cục bộ (Ollama), không bắt buộc
OLLAMA_ENABLED = os.environ.get("OLLAMA_ENABLED", "true").strip().lower() not in {"0", "false", "no", "off"}
OLLAMA_HOST = os.environ.get("OLLAMA_HOST", "http://host.docker.internal:11434")
OLLAMA_MODEL = os.environ.get("OLLAMA_MODEL", "gemma4:e4b")
OLLAMA_TIMEOUT = float(os.environ.get("OLLAMA_TIMEOUT", "10"))
REMBG_MODEL = os.environ.get("REMBG_MODEL", "u2net")
# Thư mục model rembg nội bộ nếu có
_DEFAULT_MODELS_DIR = os.path.join(os.path.dirname(__file__), ".models")
if os.path.exists(_DEFAULT_MODELS_DIR) and not os.environ.get("REMBG_HOME"):
    os.environ["REMBG_HOME"] = _DEFAULT_MODELS_DIR

_rembg_session = None

def get_rembg_session():
    global _rembg_session
    if _rembg_session is None:
        _rembg_session = rembg.new_session(REMBG_MODEL)
    return _rembg_session

def _mask_confidence(img: Image.Image) -> tuple[float, float]:
    """Trả về (p95, p50) độ tin cậy alpha của vùng tiền cảnh (alpha > 20)."""
    if img.mode == "L":
        alpha = np.array(img)
    else:
        alpha = np.array(img.convert("RGBA"))[:, :, 3]
    fg = alpha[alpha > 20]
    if fg.size == 0:
        return 0.0, 0.0
    return float(np.percentile(fg, 95)), float(np.percentile(fg, 50))


def _apply_alpha_mask(rgb_image: Image.Image, mask_img: Image.Image) -> Image.Image:
    """Ghép mask alpha mới vào pixel RGB gốc (không làm bẩn màu vải sáng)."""
    rgb = rgb_image.convert("RGB")
    mask = mask_img.convert("L")
    if mask.size != rgb.size:
        mask = mask.resize(rgb.size, Image.Resampling.BILINEAR)
    rgba = rgb.convert("RGBA")
    rgba.putalpha(mask)
    return rgba


def keep_main_blobs(img: Image.Image) -> Image.Image:
    """Giữ mảng chính sắc nét, cắt halo bóng mờ, lấp lỗ trống nhỏ và thích ứng với đồ sáng màu."""
    a = np.array(img.convert("RGBA"))
    alpha = a[:, :, 3]
    p95, _ = _mask_confidence(img)
    if p95 <= 0:
        a[:, :, 3] = 0
        return Image.fromarray(a)

    if p95 >= 200:
        core_thresh = 90
        core_mask = alpha >= core_thresh
        opened = ndimage.binary_opening(core_mask, iterations=1)
        mask = opened if np.any(opened) else core_mask
    else:
        core_thresh = max(35, int(p95 * 0.40))
        mask = alpha >= core_thresh

    labels, n = ndimage.label(mask)
    if n >= 1:
        sizes = np.array(ndimage.sum(mask, labels, range(1, n + 1)))
        keep = np.where(sizes >= 0.08 * sizes.max())[0] + 1
        base_kept = np.isin(labels, keep)
        kept_mask = ndimage.binary_fill_holes(base_kept)
        filled_holes = kept_mask & ~base_kept
        min_alpha = 50 if p95 >= 200 else max(25, core_thresh)
        cleaned = np.where(
            filled_holes,
            255,
            np.where(kept_mask & (alpha >= min_alpha), alpha, 0),
        ).astype(np.float32)
        if p95 < 200 and p95 > 0:
            cleaned = np.where(kept_mask & (cleaned > 0), np.clip(cleaned * (255.0 / p95), 0, 255), 0)
        # Siết vùng đặc lên 255 để ảnh trong tủ không bị mờ xuyên thấu
        a[:, :, 3] = np.where(cleaned >= 180, 255, cleaned).astype(np.uint8)
    else:
        a[:, :, 3] = 0
    return Image.fromarray(a)


def cutout_solidity(img: Image.Image) -> float:
    """Tỷ lệ lấp đầy bounding box của vùng foreground (phát hiện ảnh tách bị rách/loang)."""
    alpha = np.array(img.convert("RGBA"))[:, :, 3]
    ys, xs = np.where(alpha > 40)
    if ys.size == 0:
        return 0.0
    box_area = max(1, int(ys.max() - ys.min() + 1) * int(xs.max() - xs.min() + 1))
    return float(ys.size) / box_area


def foreground_coverage(img: Image.Image) -> tuple[int, float]:
    """Trả về (số pixel đục, tỷ lệ diện tích) của vùng foreground (alpha > 40)."""
    alpha = np.array(img.convert("RGBA"))[:, :, 3]
    opaque = int(np.sum(alpha > 40))
    total = max(1, int(alpha.size))
    return opaque, opaque / total


def trim_transparent(img: Image.Image, padding_ratio: float = 0.06) -> Image.Image:
    """Cắt gọn vùng trong suốt thừa quanh trang phục và chừa đệm đều để ảnh hiển thị to, cân giữa."""
    rgba = img.convert("RGBA")
    alpha = np.array(rgba)[:, :, 3]
    rows = np.any(alpha > 20, axis=1)
    cols = np.any(alpha > 20, axis=0)
    if not np.any(rows) or not np.any(cols):
        return rgba

    ymin, ymax = np.where(rows)[0][[0, -1]]
    xmin, xmax = np.where(cols)[0][[0, -1]]
    cropped = rgba.crop((int(xmin), int(ymin), int(xmax) + 1, int(ymax) + 1))
    crop_w, crop_h = cropped.size
    pad = max(8, int(max(crop_w, crop_h) * padding_ratio))
    canvas = Image.new("RGBA", (crop_w + pad * 2, crop_h + pad * 2), (0, 0, 0, 0))
    canvas.paste(cropped, (pad, pad), cropped)
    return canvas

@asynccontextmanager
async def lifespan(_app: FastAPI):
    try:
        get_rembg_session()
        print("✓ Model AI rembg đã sẵn sàng trong RAM!")
    except Exception as e:
        print(f"Lưu ý khi khởi tạo rembg: {e}")
    yield


app = FastAPI(title="Closy API", lifespan=lifespan)


app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ---------------------------------------------------------------------------
# Giới hạn tốc độ theo IP (trong bộ nhớ, đủ cho 1 tiến trình)
# ---------------------------------------------------------------------------
_HITS: dict[str, list[float]] = {}


def reset_rate_limit() -> None:
    """Xóa bộ đếm rate-limit trong bộ nhớ (hữu ích khi kiểm thử)."""
    _HITS.clear()


def _client_ip(request: Request) -> str:
    cf_ip = request.headers.get("cf-connecting-ip")
    if TRUST_CF_CONNECTING_IP and cf_ip and cf_ip.strip():
        return cf_ip.strip()
    xff = request.headers.get("x-forwarded-for")
    if xff and xff.strip():
        return xff.split(",")[0].strip()
    return request.client.host if request.client else "?"


def rate_limit(request: Request, scope: str, limit: int, window: int = 60):
    """Đếm riêng theo loại + IP. Không dùng trực tiếp trong Depends: FastAPI sẽ biến
    limit/window thành query param và người gọi tự đổi được."""
    key = f"{scope}:{_client_ip(request)}"
    now = time.time()
    hits = [t for t in _HITS.get(key, []) if now - t < window]
    if len(hits) >= limit:
        raise HTTPException(429, "Bạn thao tác quá nhanh, thử lại sau ít phút")
    hits.append(now)
    _HITS[key] = hits
    # dọn bớt IP cũ để không phình bộ nhớ
    if len(_HITS) > 5000:
        for k in [k for k, v in _HITS.items() if not v or now - v[-1] > window]:
            _HITS.pop(k, None)


def image_rate_limit(request: Request):
    rate_limit(request, "image", limit=20)


@app.get("/health")
def health():
    return {
        "ok": True,
        "rembg_model": REMBG_MODEL,
        "ollama_enabled": bool(OLLAMA_ENABLED and OLLAMA_HOST.strip()),
        "gemini_enabled": bool(GEMINI_API_KEY),
        "gemini_model": GEMINI_MODEL if GEMINI_API_KEY else None,
    }


# ---------------------------------------------------------------------------
# Phân loại trang phục
# ---------------------------------------------------------------------------
def classify_clothing_heuristic(transparent_image: Image.Image, color_name: str) -> dict:
    """Phân loại dựa trên hình học mask alpha (dùng khi không có Ollama)."""
    default = {
        "category": "Áo",
        "name": f"Áo {color_name}".strip(),
        "formality": 3,
        "contexts": ["Đi học", "Đi làm"],
    }
    try:
        alpha = np.array(transparent_image.split()[-1])
        mask = alpha > 40
        rows = np.any(mask, axis=1)
        cols = np.any(mask, axis=0)
        if not np.any(rows) or not np.any(cols):
            return default

        ymin, ymax = np.where(rows)[0][[0, -1]]
        xmin, xmax = np.where(cols)[0][[0, -1]]

        h = int(ymax - ymin + 1)
        w = int(xmax - xmin + 1)
        aspect_ratio = h / max(w, 1)

        cropped = mask[ymin : ymax + 1, xmin : xmax + 1]

        h3 = max(1, h // 3)
        top_part = cropped[:h3, :]
        bot_part = cropped[2 * h3 :, :]

        top_w = np.sum(np.any(top_part, axis=0)) if len(top_part) > 0 else 0
        bot_w = np.sum(np.any(bot_part, axis=0)) if len(bot_part) > 0 else 0

        has_split_legs = False
        if len(bot_part) > 0 and bot_w > 0:
            center_x = cropped.shape[1] // 2
            margin = max(1, cropped.shape[1] // 10)
            bottom_half_of_bot = bot_part[
                len(bot_part) // 2 :,
                max(0, center_x - margin) : min(cropped.shape[1], center_x + margin),
            ]
            if len(bottom_half_of_bot) > 0 and np.mean(bottom_half_of_bot) < 0.35:
                has_split_legs = True

        low_color = color_name.lower()

        def pants_name() -> str:
            if "xanh" in low_color or "navy" in low_color or "đen" in low_color:
                return f"Quần jeans {color_name}".strip()
            return f"Quần {color_name}".strip()

        if aspect_ratio < 0.65:
            return {
                "category": "Giày",
                "name": f"Giày {color_name}".strip(),
                "formality": 3,
                "contexts": ["Đi học", "Đi chơi"],
            }
        if has_split_legs and aspect_ratio >= 0.95:
            return {
                "category": "Quần",
                "name": pants_name(),
                "formality": 3,
                "contexts": ["Đi học", "Đi làm", "Đi chơi"],
            }
        if aspect_ratio > 1.35:
            if bot_w <= 1.2 * max(top_w, 1):
                return {
                    "category": "Quần",
                    "name": pants_name(),
                    "formality": 3,
                    "contexts": ["Đi học", "Đi làm", "Đi chơi"],
                }
            return {
                "category": "Đầm",
                "name": f"Đầm {color_name}".strip(),
                "formality": 3,
                "contexts": ["Đi chơi", "Hẹn hò"],
            }
        if bot_w > 1.15 * max(top_w, 1) and aspect_ratio >= 0.70 and not has_split_legs:
            return {
                "category": "Váy",
                "name": f"Chân váy {color_name}".strip(),
                "formality": 3,
                "contexts": ["Đi chơi", "Hẹn hò"],
            }
        return default
    except Exception as e:
        print(f"Lỗi phân loại heuristic: {e}")
        return default


# id, name, hex, h, s, l, keywords
COLOR_KEYWORD_RULES = [
    ("olive", "Ô liu", "#636F4E", 82, 17, 37, ["ô liu", "o liu", "olive", "xanh rêu", "rêu"]),
    ("dusty-pink", "Hồng phấn", "#D29B9B", 0, 38, 72, ["hồng", "hong", "pink", "pastel", "phấn"]),
    ("cream", "Kem", "#F5F2EB", 42, 35, 94, ["kem", "be", "beige", "cream", "sữa", "trắng ngà", "ivory"]),
    ("navy", "Xanh đậm", "#243A63", 219, 47, 26, ["xanh đậm", "xanh đâm", "navy", "xanh đen", "denim", "jeans xanh", "xanh thẫm", "xanh indigo"]),
    ("blue", "Xanh dương", "#2196F3", 207, 90, 54, ["xanh dương", "xanh biển", "xanh da trời", "blue", "cyan", "xanh nhạt", "xanh sáng"]),
    ("black", "Đen", "#1E293B", 222, 47, 11, ["đen", "den", "black"]),
    ("white", "Trắng", "#FFFFFF", 0, 0, 100, ["trắng", "trang", "white"]),
    ("gray", "Xám", "#808080", 0, 0, 50, ["xám", "xam", "ghi", "gray", "grey", "bạc"]),
    ("brown", "Nâu", "#795548", 16, 25, 38, ["nâu", "nau", "brown", "caramel", "bò"]),
    ("red", "Đỏ", "#E53935", 1, 79, 56, ["đỏ", "do", "red", "mận", "bordeaux"]),
    ("yellow", "Vàng", "#FDD835", 48, 98, 59, ["vàng", "vang", "yellow", "mustard"]),
]


def resolve_clothing_color_preset(
    ai_color_name: str | None,
    item_name: str | None,
    fallback_preset: dict,
) -> dict:
    """Ưu tiên màu suy ra từ tên/màu do AI mô tả (khớp đủ 26 màu), rồi mới đến màu K-Means."""
    for source in (ai_color_name, item_name):
        matched = preset_from_text(source)
        if matched:
            return {
                "id": matched["id"],
                "name": matched["name"],
                "hex": matched["hex"],
                "h": matched["h"],
                "s": matched["s"],
                "l": matched["l"],
            }

    return {
        "id": fallback_preset.get("id", "white"),
        "name": fallback_preset.get("name", "Trắng"),
        "hex": fallback_preset.get("hex", "#FFFFFF"),
        "h": fallback_preset.get("h", 0),
        "s": fallback_preset.get("s", 0),
        "l": fallback_preset.get("l", 100),
    }


def _vision_prompt() -> str:
    return (
        "Bạn là chuyên gia thẩm định và phân loại thời trang cho ứng dụng tủ đồ Closy.\n"
        "Hãy nhìn vào bức ảnh này và phân tích thật kỹ:\n\n"
        "1. KIỂM TRA CHỦ THỂ:\n"
        "- Bức ảnh có chứa trang phục, quần áo, váy đầm hoặc giày dép để mặc hay không?\n"
        "- NẾU ảnh là mặt người, đồ ăn, đồ gia dụng, logo/biểu tượng, đồ chơi, thú cưng, xe cộ, tài liệu hoặc đồ vật không phải quần áo để mặc:\n"
        '  Trả về JSON: {"is_clothing": false, "rejection_reason": "Vui lòng chọn hoặc chụp ảnh trang phục để mặc (Áo, Quần, Váy, Giày)!"}\n\n'
        "2. NẾU ĐÚNG LÀ TRANG PHỤC ĐỂ MẶC:\n"
        "  Trả về JSON:\n"
        "  {\n"
        '    "is_clothing": true,\n'
        '    "category": "Áo" hoặc "Quần" hoặc "Váy" hoặc "Đầm" hoặc "Giày",\n'
        '    "name": "Tên ngắn gọn món đồ tiếng Việt kèm kiểu dáng & màu (VD: Áo sơ mi trắng, Quần jeans xanh đậm, Chân váy chữ A đen, Đầm hoa hồng phấn...)",\n'
        f'    "color_name": "Màu chủ đạo của RIÊNG MÓN ĐỒ (loại trừ da, tóc, nền). Chọn đúng 1 trong 26 màu chuẩn: {COLOR_NAMES_FOR_PROMPT}",\n'
        '    "pattern": một trong "solid" (trơn), "stripe" (kẻ sọc), "check" (caro), "floral" (hoa), "print" (in hình), "colorblock" (phối khối màu),\n'
        '    "extra_colors": [] nếu pattern là "solid", ngược lại tối đa 2 màu phụ lấy đúng tên trong 26 màu chuẩn,\n'
        '    "formality": số nguyên từ 1 đến 5 (1=Ở nhà, 2=Casual/thun-jeans, 3=Smart casual/polo-sơ mi thường, 4=Công sở/âu-blazer, 5=Formal/dạ tiệc-vest),\n'
        '    "contexts": ["Đi học", "Đi làm", "Đi chơi", "Hẹn hò"] (chọn 1 đến 3 dịp phù hợp nhất)\n'
        "  }\n"
        "Chỉ trả về DUY NHẤT một chuỗi JSON hợp lệ (không kèm markdown):"
    )


def _prepare_vision_jpeg_b64(
    raw_bytes: bytes,
    transparent_image: Image.Image | None = None,
) -> str:
    if transparent_image:
        white_canvas = Image.new("RGB", transparent_image.size, (255, 255, 255))
        if transparent_image.mode == "RGBA":
            white_canvas.paste(transparent_image, mask=transparent_image.split()[3])
        else:
            white_canvas.paste(transparent_image)
        white_canvas.thumbnail((512, 512), Image.Resampling.LANCZOS)
        buf = io.BytesIO()
        white_canvas.save(buf, format="JPEG", quality=80)
        return base64.b64encode(buf.getvalue()).decode("utf-8")

    img = Image.open(io.BytesIO(raw_bytes))
    img.thumbnail((512, 512), Image.Resampling.LANCZOS)
    out_buf = io.BytesIO()
    img.convert("RGB").save(out_buf, format="JPEG", quality=80)
    return base64.b64encode(out_buf.getvalue()).decode("utf-8")


def _parse_vision_classification(response_text: str, color_name: str) -> dict | None:
    text = (response_text or "").strip()
    if not text:
        return None
    if "```" in text:
        for block in text.split("```"):
            b = block.strip()
            if b.startswith("json"):
                b = b[4:].strip()
            if b.startswith("{") and b.endswith("}"):
                text = b
                break
    if "{" in text and "}" in text:
        text = text[text.find("{") : text.rfind("}") + 1]

    parsed = json.loads(text)
    if parsed.get("is_clothing") is False:
        return {
            "is_clothing": False,
            "rejection_reason": parsed.get("rejection_reason")
            or "Vui lòng chọn hoặc chụp ảnh trang phục để mặc (Áo, Quần, Váy, Giày)!",
        }

    raw_cat = str(parsed.get("category", "")).strip()
    low_cat = raw_cat.lower()
    cat = "Áo"
    if "quần" in low_cat or "jean" in low_cat:
        cat = "Quần"
    elif "đầm" in low_cat:
        cat = "Đầm"
    elif "váy" in low_cat or "skirt" in low_cat:
        cat = "Váy"
    elif "giày" in low_cat or "dép" in low_cat or "shoe" in low_cat:
        cat = "Giày"
    elif raw_cat in ["Áo", "Quần", "Váy", "Đầm", "Giày"]:
        cat = raw_cat

    try:
        formality = int(round(float(parsed.get("formality", 3))))
    except Exception:
        formality = 3
    formality = max(1, min(5, formality))

    valid_contexts = ["Đi học", "Đi làm", "Đi chơi", "Hẹn hò"]
    contexts = [c for c in (parsed.get("contexts") or []) if c in valid_contexts] or ["Đi học", "Đi làm"]

    pattern = str(parsed.get("pattern") or "").strip().lower()
    raw_extras = parsed.get("extra_colors")
    extra_names = [str(c).strip() for c in raw_extras if str(c).strip()] if isinstance(raw_extras, list) else []

    return {
        "is_clothing": True,
        "pattern": pattern if pattern in VALID_PATTERNS else None,
        "extra_colors": extra_names[:2],
        "category": cat,
        "name": str(parsed.get("name") or f"{cat} {color_name}").strip(),
        "color_name": str(parsed.get("color_name") or "").strip(),
        "formality": formality,
        "contexts": contexts,
    }


def classify_clothing_with_gemini(
    raw_bytes: bytes,
    color_name: str,
    transparent_image: Image.Image | None = None,
) -> dict | None:
    """Nhận diện trang phục bằng Gemini Vision REST API (không cần GPU, có fallback tự động)."""
    if not GEMINI_API_KEY:
        return None
    try:
        b64_img = _prepare_vision_jpeg_b64(raw_bytes, transparent_image)
        url = f"https://generativelanguage.googleapis.com/v1beta/models/{GEMINI_MODEL}:generateContent"
        headers = {
            "x-goog-api-key": GEMINI_API_KEY,
            "Content-Type": "application/json",
        }
        payload = {
            "contents": [
                {
                    "parts": [
                        {"text": _vision_prompt()},
                        {"inline_data": {"mime_type": "image/jpeg", "data": b64_img}},
                    ]
                }
            ],
            "generationConfig": {
                "temperature": 0.1,
                "responseMimeType": "application/json",
                "thinkingConfig": {"thinkingLevel": "minimal"},
            },
        }
        resp = requests.post(url, headers=headers, json=payload, timeout=GEMINI_TIMEOUT)
        if resp.status_code == 400 and "thinkingConfig" in payload["generationConfig"]:
            retry_payload = {
                "contents": payload["contents"],
                "generationConfig": {
                    k: v for k, v in payload["generationConfig"].items() if k != "thinkingConfig"
                },
            }
            resp = requests.post(url, headers=headers, json=retry_payload, timeout=GEMINI_TIMEOUT)
        if resp.status_code != 200:
            print(f"[Gemini] HTTP {resp.status_code}: {resp.text[:160]}")
            return None
        body = resp.json()
        parts = (((body.get("candidates") or [{}])[0]).get("content") or {}).get("parts") or []
        text = "".join(p.get("text", "") for p in parts if isinstance(p, dict)).strip()
        return _parse_vision_classification(text, color_name)
    except Exception as e:
        print(f"[Gemini] Lỗi nhận diện trang phục: {type(e).__name__}: {e}")
    return None


def classify_clothing_with_ollama(
    raw_bytes: bytes,
    color_name: str,
    transparent_image: Image.Image | None = None,
) -> dict | None:
    """Phân loại và thẩm định trang phục bằng mô hình đa phương thức cục bộ (Ollama)."""
    if not OLLAMA_ENABLED or not OLLAMA_HOST.strip():
        return None
    try:
        b64_img = _prepare_vision_jpeg_b64(raw_bytes, transparent_image)
        prompt = _vision_prompt()
        hosts_to_try = [OLLAMA_HOST.rstrip("/")]

        models_to_try = [OLLAMA_MODEL]
        if "gemma4" not in OLLAMA_MODEL:
            models_to_try.append("gemma4:e4b")

        for host in hosts_to_try:
            for model_name in models_to_try:
                payload = {
                    "model": model_name,
                    "prompt": prompt,
                    "images": [b64_img],
                    "stream": False,
                    "format": "json",
                    "options": {"temperature": 0.1},
                }
                try:
                    resp = requests.post(f"{host}/api/generate", json=payload, timeout=OLLAMA_TIMEOUT)
                    if resp.status_code != 200:
                        continue
                    parsed = _parse_vision_classification(resp.json().get("response", ""), color_name)
                    if parsed:
                        return parsed
                except requests.ConnectionError:
                    break  # host không kết nối được, sang host kế tiếp
                except Exception:
                    continue
    except Exception as e:
        print(f"[Ollama] Lỗi nhận diện trang phục: {e}")
    return None


def _public_color(p: dict) -> dict:
    return {"hex": p["hex"], "h": p["h"], "s": p["s"], "l": p["l"], "name": p["name"], "closest_palette_id": p["id"]}


# ---------------------------------------------------------------------------
# Xử lý ảnh
# ---------------------------------------------------------------------------
@app.post("/image/process")
async def process_image(request: Request, _: None = Depends(image_rate_limit)):
    """Xử lý ảnh trang phục: tách nền (rembg), lấy màu chủ đạo, nhận diện loại đồ.
    Nhận JSON base64 hoặc multipart FormData. Toàn bộ xử lý trong RAM, không ghi đĩa."""
    start_time = time.time()
    content_type = request.headers.get("content-type", "")

    if "application/json" in content_type:
        try:
            body = await request.json()
        except Exception:
            raise HTTPException(400, "Payload JSON không hợp lệ")
        if not isinstance(body, dict):
            raise HTTPException(400, "Payload JSON không hợp lệ")
        b64_data = body.get("image_base64") or body.get("image") or ""
        if not b64_data:
            raise HTTPException(400, "Thiếu dữ liệu ảnh image_base64 trong payload JSON")
        if "," in b64_data:
            b64_data = b64_data.split(",", 1)[1]
        try:
            contents = base64.b64decode(b64_data)
        except Exception:
            raise HTTPException(400, "Dữ liệu base64 không hợp lệ")
    else:
        form = await request.form()
        file = form.get("file")
        if not file or not hasattr(file, "read"):
            raise HTTPException(400, "Thiếu tệp ảnh 'file' trong FormData")
        contents = await file.read()

    if len(contents) == 0:
        raise HTTPException(400, "Dữ liệu ảnh rỗng, vui lòng chọn lại ảnh")
    if len(contents) > MAX_IMAGE_SIZE:
        raise HTTPException(400, "Kích thước tệp vượt quá giới hạn 20MB")

    try:
        input_image = ImageOps.exif_transpose(Image.open(io.BytesIO(contents)))
    except Exception:
        raise HTTPException(400, "Dữ liệu ảnh bị lỗi hoặc không thể giải mã")

    max_dim = 900
    if max(input_image.size) > max_dim:
        input_image.thumbnail((max_dim, max_dim), Image.Resampling.LANCZOS)
    input_image = input_image.convert("RGB")

    vision_img = input_image.copy()
    vision_img.thumbnail((512, 512), Image.Resampling.LANCZOS)
    vision_buf = io.BytesIO()
    vision_img.save(vision_buf, format="JPEG", quality=80)
    vision_bytes = vision_buf.getvalue()

    def _run_rembg() -> tuple[Image.Image, float]:
        session = get_rembg_session()
        rembg_out = rembg.remove(
            input_image,
            session=session,
            post_process_mask=False,
            decontaminate=False,
        )
        is_mock_bytes = isinstance(rembg_out, (bytes, bytearray))
        if is_mock_bytes:
            cutout_raw = Image.open(io.BytesIO(rembg_out)).convert("RGBA")
        else:
            cutout_raw = rembg_out.convert("RGBA")

        p95, p50 = _mask_confidence(cutout_raw)
        # Với đồ trắng/kem trên nền sáng (mask tin cậy thấp), thử lại bằng ảnh tăng tương phản
        # nhưng giữ nguyên RGB gốc để không bị ám nâu hay đổi màu vải.
        if not is_mock_bytes and (p95 < 230 or p50 < 160):
            boosted = ImageOps.autocontrast(input_image, cutoff=1)
            mask_out = rembg.remove(
                boosted,
                session=session,
                only_mask=True,
                post_process_mask=False,
            )
            if not isinstance(mask_out, (bytes, bytearray)):
                p95_b, p50_b = _mask_confidence(mask_out)
                if (p50_b, p95_b) > (p50, p95):
                    cutout_raw = _apply_alpha_mask(input_image, mask_out)
                    p95, p50 = p95_b, p50_b

        return keep_main_blobs(cutout_raw), p95

    # Chạy song song tách nền (rembg) và phân loại (Gemini Vision) để giảm gần một nửa thời gian chờ
    rembg_task = run_in_threadpool(_run_rembg)
    gemini_task = run_in_threadpool(classify_clothing_with_gemini, vision_bytes, "", None)
    rembg_res, classification = await asyncio.gather(rembg_task, gemini_task, return_exceptions=True)

    if isinstance(rembg_res, Exception):
        raise HTTPException(500, f"Lỗi trong quá trình tách nền AI: {str(rembg_res)}")
    transparent_image, peak_alpha = rembg_res
    if isinstance(classification, Exception):
        print(f"[Gemini] Lỗi bất ngờ: {type(classification).__name__}: {classification}")
        classification = None

    if classification and classification.get("is_clothing") is False:
        rejection_msg = (
            classification.get("rejection_reason")
            or "Hình ảnh không phải là trang phục để mặc. Vui lòng chọn hoặc chụp ảnh Áo, Quần, Váy hoặc Giày!"
        )
        return {
            "success": False,
            "is_clothing": False,
            "message": rejection_msg,
            "rejection_reason": rejection_msg,
        }

    opaque_px, coverage = foreground_coverage(transparent_image)
    solidity = cutout_solidity(transparent_image)
    cutout_bad = (
        opaque_px < 200
        or coverage < 0.03
        or peak_alpha < 150
        or (coverage < 0.10 and solidity < 0.28)
    )
    if cutout_bad:
        empty_msg = (
            "Không tách rõ được trang phục (nền gần giống màu đồ). "
            "Hãy giữ ảnh gốc hoặc chụp trên nền tương phản hơn."
        )
        fallback_payload: dict = {
            "success": False,
            "is_clothing": True,
            "message": empty_msg,
            "rejection_reason": empty_msg,
        }
        if classification and classification.get("is_clothing") is not False:
            resolved = resolve_clothing_color_preset(
                classification.get("color_name"),
                classification.get("name"),
                PRESET_BY_ID["white"],
            )
            pattern, extras = build_pattern_and_extras(
                classification, [], PRESET_BY_ID.get(resolved["id"]) or PRESET_BY_ID["white"]
            )
            fallback_payload.update(
                {"pattern": pattern, "extra_colors": [_public_color(p) for p in extras]}
            )
            fallback_payload.update(
                {
                    "category": classification.get("category"),
                    "name": classification.get("name"),
                    "formality": classification.get("formality"),
                    "contexts": classification.get("contexts"),
                    "color": {
                        "hex": resolved["hex"],
                        "h": resolved["h"],
                        "s": resolved["s"],
                        "l": resolved["l"],
                        "name": resolved["name"],
                        "closest_palette_id": resolved["id"],
                    },
                }
            )
        return fallback_payload

    transparent_image = trim_transparent(transparent_image, padding_ratio=0.06)
    buf = io.BytesIO()
    transparent_image.save(buf, format="PNG", compress_level=3)
    transparent_bytes = buf.getvalue()

    color_res = await run_in_threadpool(extract_colors_from_rgba, transparent_image)
    primary = color_res["primary"]
    palette = color_res["palette"]

    # Fallback: Gemini -> Ollama cục bộ -> Heuristic hình học
    if not classification:
        classification = await run_in_threadpool(
            classify_clothing_with_ollama, vision_bytes, primary["name"], transparent_image
        )

    if classification and classification.get("is_clothing") is False:
        rejection_msg = (
            classification.get("rejection_reason")
            or "Hình ảnh không phải là trang phục để mặc. Vui lòng chọn hoặc chụp ảnh Áo, Quần, Váy hoặc Giày!"
        )
        return {
            "success": False,
            "is_clothing": False,
            "message": rejection_msg,
            "rejection_reason": rejection_msg,
        }

    if not classification:
        classification = classify_clothing_heuristic(transparent_image, primary["name"])
    elif not classification.get("name") or classification.get("name") == classification.get("category"):
        classification["name"] = f"{classification['category']} {primary['name']}".strip()

    ai_matched_color = resolve_clothing_color_preset(
        classification.get("color_name"),
        classification.get("name"),
        primary["closest_preset"],
    )

    primary_preset = PRESET_BY_ID.get(ai_matched_color["id"]) or PRESET_BY_ID["white"]
    pattern, extra_presets = build_pattern_and_extras(classification, palette, primary_preset)
    extra_colors = [_public_color(p) for p in extra_presets]

    b64_str = base64.b64encode(transparent_bytes).decode("utf-8")
    data_url = f"data:image/png;base64,{b64_str}"

    return {
        "success": True,
        "is_clothing": True,
        "image_base64": data_url,
        "format": "png",
        "width": transparent_image.width,
        "height": transparent_image.height,
        "color": {
            "hex": ai_matched_color["hex"],
            "h": ai_matched_color["h"],
            "s": ai_matched_color["s"],
            "l": ai_matched_color["l"],
            "name": ai_matched_color["name"],
            "closest_palette_id": ai_matched_color["id"],
        },
        "pattern": pattern,
        "extra_colors": extra_colors,
        "palette": palette,
        "category": classification["category"],
        "name": classification["name"],
        "formality": classification["formality"],
        "contexts": classification["contexts"],
        "process_time_sec": round(time.time() - start_time, 2),
    }


# ---------------------------------------------------------------------------
# Telemetry & Crash Monitoring (ẩn danh, không lưu ảnh / PII)
# ---------------------------------------------------------------------------
TELEMETRY_LOG_PATH = os.environ.get(
    "TELEMETRY_LOG_PATH",
    os.path.join(os.path.dirname(__file__), ".telemetry.jsonl"),
)
_TELEMETRY_LOCK = threading.Lock()
_EVENT_NAME_RE = re.compile(r"^[a-zA-Z0-9_.-]{1,64}$")


def telemetry_rate_limit(request: Request):
    rate_limit(request, "telemetry", limit=60)


def _sanitize_telemetry_meta(raw: object) -> dict:
    if not isinstance(raw, dict):
        return {}
    clean: dict = {}
    for k, v in list(raw.items())[:12]:
        key = str(k)[:48]
        if isinstance(v, (bool, int, float)):
            if isinstance(v, float) and (np.isnan(v) or np.isinf(v)):
                continue
            clean[key] = v
        elif isinstance(v, str):
            if v.startswith("data:image") or len(v) > 200:
                continue
            clean[key] = v
    return clean


def _sanitize_telemetry_error(raw: object) -> dict | None:
    if not isinstance(raw, dict):
        return None
    err: dict = {
        "name": str(raw.get("name") or "Error")[:64],
        "message": str(raw.get("message") or "")[:300],
    }
    stack = raw.get("stack")
    if isinstance(stack, str) and stack.strip():
        err["stack"] = stack[:800]
    return err


def _percentile(sorted_vals: list[float], pct: float) -> float:
    if not sorted_vals:
        return 0.0
    idx = min(len(sorted_vals) - 1, max(0, int(round((pct / 100.0) * (len(sorted_vals) - 1)))))
    return round(sorted_vals[idx], 1)


@app.post("/telemetry/events")
async def record_telemetry_event(request: Request, _: None = Depends(telemetry_rate_limit)):
    """Ghi nhận sự kiện sử dụng / lỗi ẩn danh dưới dạng JSONL (không PII, không ảnh)."""
    try:
        body = await request.json()
    except Exception:
        raise HTTPException(400, "Payload JSON không hợp lệ")
    if not isinstance(body, dict):
        raise HTTPException(400, "Payload JSON không hợp lệ")

    event_name = str(body.get("event") or "").strip()
    if not _EVENT_NAME_RE.match(event_name):
        raise HTTPException(400, "Tên sự kiện không hợp lệ")

    record: dict = {
        "ts": datetime.now(timezone.utc).isoformat(timespec="seconds").replace("+00:00", "Z"),
        "event": event_name,
        "session_id": str(body.get("session_id") or "")[:48],
        "platform": str(body.get("platform") or "unknown")[:24],
        "app_version": str(body.get("app_version") or "unknown")[:24],
    }

    duration = body.get("duration_ms")
    if isinstance(duration, (int, float)) and not isinstance(duration, bool) and duration >= 0:
        record["duration_ms"] = round(float(duration), 1)

    meta = _sanitize_telemetry_meta(body.get("meta"))
    if meta:
        record["meta"] = meta

    err = _sanitize_telemetry_error(body.get("error"))
    if err:
        record["error"] = err

    line = json.dumps(record, ensure_ascii=False)
    parent = os.path.dirname(os.path.abspath(TELEMETRY_LOG_PATH))
    with _TELEMETRY_LOCK:
        os.makedirs(parent, exist_ok=True)
        with open(TELEMETRY_LOG_PATH, "a", encoding="utf-8") as fh:
            fh.write(line + "\n")

    return {"ok": True}


def require_summary_key(request: Request):
    given = request.headers.get("x-telemetry-key", "")
    if not TELEMETRY_SUMMARY_KEY or not hmac.compare_digest(given.encode(), TELEMETRY_SUMMARY_KEY.encode()):
        raise HTTPException(401, "Thiếu hoặc sai khóa")


@app.get("/telemetry/summary")
def get_telemetry_summary(_: None = Depends(require_summary_key)):
    """Tổng hợp số liệu sử dụng và độ tin cậy ẩn danh từ TELEMETRY_LOG_PATH."""
    path = TELEMETRY_LOG_PATH
    if not os.path.exists(path):
        return {
            "total_events": 0,
            "unique_sessions": 0,
            "by_platform": {},
            "feature_usage": {},
            "add_item_funnel": {"started": 0, "completed": 0, "completion_rate_pct": 0.0},
            "image_process": {
                "total": 0,
                "success": 0,
                "fallback": 0,
                "error": 0,
                "success_rate_pct": 0.0,
                "avg_ms": 0.0,
                "p50_ms": 0.0,
                "p95_ms": 0.0,
            },
            "reliability": {"total_errors": 0, "crash_count": 0, "recent_errors": []},
        }

    total_events = 0
    sessions: set[str] = set()
    by_platform: dict[str, int] = {}
    feature_usage: dict[str, int] = {}
    img_durations: list[float] = []
    recent_errors: list[dict] = []

    with _TELEMETRY_LOCK:
        with open(path, "r", encoding="utf-8") as fh:
            for line in fh:
                line = line.strip()
                if not line:
                    continue
                try:
                    rec = json.loads(line)
                except Exception:
                    continue
                if not isinstance(rec, dict):
                    continue
                total_events += 1
                sid = str(rec.get("session_id") or "").strip()
                if sid:
                    sessions.add(sid)
                plat = str(rec.get("platform") or "unknown")
                by_platform[plat] = by_platform.get(plat, 0) + 1
                ev = str(rec.get("event") or "unknown")
                feature_usage[ev] = feature_usage.get(ev, 0) + 1
                if ev in ("image_process_success", "image_process_fallback", "image_process_error"):
                    dur = rec.get("duration_ms")
                    if isinstance(dur, (int, float)) and dur >= 0:
                        img_durations.append(float(dur))
                if ev in ("app_error", "crash_boundary", "image_process_error") or rec.get("error"):
                    recent_errors.append(
                        {
                            "ts": rec.get("ts"),
                            "event": ev,
                            "platform": plat,
                            "error": rec.get("error"),
                        }
                    )

    started = feature_usage.get("item_add_started", 0)
    completed = feature_usage.get("item_add_completed", 0)
    completion_rate = round((completed / started) * 100.0, 1) if started > 0 else 0.0

    img_ok = feature_usage.get("image_process_success", 0)
    img_fb = feature_usage.get("image_process_fallback", 0)
    img_err = feature_usage.get("image_process_error", 0)
    img_total = img_ok + img_fb + img_err
    img_rate = round((img_ok / img_total) * 100.0, 1) if img_total > 0 else 0.0
    img_durations.sort()
    avg_ms = round(sum(img_durations) / len(img_durations), 1) if img_durations else 0.0

    crash_count = feature_usage.get("crash_boundary", 0)
    total_errors = feature_usage.get("app_error", 0) + crash_count + img_err

    return {
        "total_events": total_events,
        "unique_sessions": len(sessions),
        "by_platform": by_platform,
        "feature_usage": feature_usage,
        "add_item_funnel": {
            "started": started,
            "completed": completed,
            "completion_rate_pct": completion_rate,
        },
        "image_process": {
            "total": img_total,
            "success": img_ok,
            "fallback": img_fb,
            "error": img_err,
            "success_rate_pct": img_rate,
            "avg_ms": avg_ms,
            "p50_ms": _percentile(img_durations, 50),
            "p95_ms": _percentile(img_durations, 95),
        },
        "reliability": {
            "total_errors": total_errors,
            "crash_count": crash_count,
            "recent_errors": recent_errors[-10:],
        },
    }