"""Closy server: kiểm tra sống và xử lý ảnh trang phục (tách nền, màu sắc, nhận diện bằng AI).
Không còn tài khoản: giới hạn tốc độ theo IP để tránh lạm dụng."""
from contextlib import asynccontextmanager
from scipy import ndimage
import base64
import io
import json
import os
import time

import numpy as np
import requests
import rembg
from dotenv import load_dotenv
from fastapi import Depends, FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from PIL import Image
from starlette.concurrency import run_in_threadpool

# Nạp cấu hình từ .env trước khi đọc biến môi trường
load_dotenv(os.path.join(os.path.dirname(__file__), ".env"))
load_dotenv()

try:
    from color_extractor import PRESET_BY_ID, build_pattern_and_extras, extract_colors_from_rgba
except ImportError:
    from server.color_extractor import PRESET_BY_ID, build_pattern_and_extras, extract_colors_from_rgba

Image.MAX_IMAGE_PIXELS = 40_000_000  # chặn decompression bomb
MAX_IMAGE_SIZE = 20 * 1024 * 1024  # 20MB
ALLOWED_ORIGINS = [o.strip() for o in os.environ.get("ALLOWED_ORIGINS", "*").split(",") if o.strip()]

# Mô hình đa phương thức cục bộ (Ollama), không bắt buộc
OLLAMA_ENABLED = os.environ.get("OLLAMA_ENABLED", "true").strip().lower() not in {"0", "false", "no", "off"}
OLLAMA_HOST = os.environ.get("OLLAMA_HOST", "http://host.docker.internal:11434")
OLLAMA_MODEL = os.environ.get("OLLAMA_MODEL", "gemma4:e4b")
OLLAMA_TIMEOUT = float(os.environ.get("OLLAMA_TIMEOUT", "10"))
REMBG_MODEL = os.environ.get("REMBG_MODEL", "isnet-general-use")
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

def keep_main_blobs(img: Image.Image) -> Image.Image:
    """Giữ mảng chính của món đồ, bỏ các mảnh vụn rời (giữ cả ống quần/tay áo tách rời nếu đủ lớn)."""
    a = np.array(img.convert("RGBA"))
    mask = a[:, :, 3] > 40
    labels, n = ndimage.label(mask)
    if n > 1:
        sizes = np.array(ndimage.sum(mask, labels, range(1, n + 1)))
        keep = np.where(sizes >= 0.1 * sizes.max())[0] + 1
        a[:, :, 3] = np.where(np.isin(labels, keep), a[:, :, 3], 0)
    return Image.fromarray(a)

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
    if cf_ip and cf_ip.strip():
        return cf_ip.strip()
    xff = request.headers.get("x-forwarded-for")
    if xff and xff.strip():
        return xff.split(",")[0].strip()
    return request.client.host if request.client else "?"


def rate_limit(request: Request, limit: int = 20, window: int = 60):
    ip = _client_ip(request)
    now = time.time()
    hits = [t for t in _HITS.get(ip, []) if now - t < window]
    if len(hits) >= limit:
        raise HTTPException(429, "Bạn thao tác quá nhanh, thử lại sau ít phút")
    hits.append(now)
    _HITS[ip] = hits
    # dọn bớt IP cũ để không phình bộ nhớ
    if len(_HITS) > 5000:
        for k in [k for k, v in _HITS.items() if not v or now - v[-1] > window]:
            _HITS.pop(k, None)


@app.get("/health")
def health():
    return {
        "ok": True,
        "rembg_model": REMBG_MODEL,
        "ollama_enabled": bool(OLLAMA_ENABLED and OLLAMA_HOST.strip()),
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
        if bot_w > 1.25 * max(top_w, 1) and aspect_ratio > 0.75:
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
    """Ưu tiên màu suy ra từ tên/màu do AI mô tả, rồi mới đến màu K-Means."""
    for source in (ai_color_name, item_name):
        if source:
            low = source.lower().strip()
            for pid, name, hex_code, h, s, l, keywords in COLOR_KEYWORD_RULES:
                if any(kw in low for kw in keywords):
                    return {"id": pid, "name": name, "hex": hex_code, "h": h, "s": s, "l": l}

    return {
        "id": fallback_preset.get("id", "white"),
        "name": fallback_preset.get("name", "Trắng"),
        "hex": fallback_preset.get("hex", "#FFFFFF"),
        "h": fallback_preset.get("h", 0),
        "s": fallback_preset.get("s", 0),
        "l": fallback_preset.get("l", 100),
    }


def classify_clothing_with_ollama(
    raw_bytes: bytes,
    color_name: str,
    transparent_image: Image.Image | None = None,
) -> dict | None:
    """Phân loại và thẩm định trang phục bằng mô hình đa phương thức cục bộ (Ollama)."""
    if not OLLAMA_ENABLED or not OLLAMA_HOST.strip():
        return None
    try:
        if transparent_image:
            white_canvas = Image.new("RGB", transparent_image.size, (255, 255, 255))
            if transparent_image.mode == "RGBA":
                white_canvas.paste(transparent_image, mask=transparent_image.split()[3])
            else:
                white_canvas.paste(transparent_image)
            buf = io.BytesIO()
            white_canvas.thumbnail((640, 640), Image.Resampling.LANCZOS)
            white_canvas.save(buf, format="JPEG", quality=85)
            b64_img = base64.b64encode(buf.getvalue()).decode("utf-8")
        else:
            img = Image.open(io.BytesIO(raw_bytes))
            img.thumbnail((640, 640), Image.Resampling.LANCZOS)
            out_buf = io.BytesIO()
            img.convert("RGB").save(out_buf, format="JPEG", quality=85)
            b64_img = base64.b64encode(out_buf.getvalue()).decode("utf-8")

        prompt = (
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
            '    "name": "Tên chi tiết món đồ tiếng Việt (VD: Áo sơ mi xanh ô liu, Đầm hồng pastel, Chân váy chữ A, Quần jeans xanh đậm...)",\n'
            '    "color_name": "Màu sắc chủ đạo của RIÊNG MÓN ĐỒ trang phục (loại trừ màu tóc, da mặt, nền). Chọn 1 trong 11 màu chuẩn: \'Trắng\', \'Kem\', \'Hồng phấn\', \'Xanh đậm\', \'Ô liu\', \'Đen\', \'Xám\', \'Nâu\', \'Xanh dương\', \'Đỏ\', \'Vàng\'",\n'
            '    "formality": 1 (thoải mái) hoặc 3 (lịch sự vừa) hoặc 5 (trang trọng),\n'
            '    "contexts": ["Đi học", "Đi làm", "Đi chơi", "Hẹn hò"] (chọn 1 đến 3 dịp phù hợp nhất)\n'
            "  }\n"
            "Chỉ trả về DUY NHẤT một chuỗi JSON hợp lệ (không kèm markdown):"
        )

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
                    response_text = resp.json().get("response", "").strip()

                    if "```" in response_text:
                        for b in response_text.split("```"):
                            b = b.strip()
                            if b.startswith("json"):
                                b = b[4:].strip()
                            if b.startswith("{") and b.endswith("}"):
                                response_text = b
                                break
                    if "{" in response_text and "}" in response_text:
                        response_text = response_text[response_text.find("{") : response_text.rfind("}") + 1]

                    parsed = json.loads(response_text)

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

                    return {
                        "is_clothing": True,
                        "category": cat,
                        "name": parsed.get("name") or f"{cat} {color_name}",
                        "color_name": parsed.get("color_name") or "",
                        "formality": int(parsed.get("formality", 3)),
                        "contexts": [
                            c
                            for c in parsed.get("contexts", [])
                            if c in ["Đi học", "Đi làm", "Đi chơi", "Hẹn hò"]
                        ] or ["Đi học", "Đi làm"],
                    }
                except requests.ConnectionError:
                    break  # host không kết nối được, sang host kế tiếp
                except Exception:
                    continue
    except Exception as e:
        print(f"[Ollama] Lỗi nhận diện trang phục: {e}")
    return None


# ---------------------------------------------------------------------------
# Xử lý ảnh
# ---------------------------------------------------------------------------
@app.post("/image/process")
async def process_image(request: Request, _: None = Depends(rate_limit)):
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
        input_image = Image.open(io.BytesIO(contents))
    except Exception:
        raise HTTPException(400, "Dữ liệu ảnh bị lỗi hoặc không thể giải mã")

    max_dim = 1000
    if max(input_image.size) > max_dim:
        input_image.thumbnail((max_dim, max_dim), Image.Resampling.LANCZOS)

    raw_buffer = io.BytesIO()
    input_image.save(raw_buffer, format="PNG")
    raw_bytes = raw_buffer.getvalue()

    try:
        session = get_rembg_session()
        transparent_bytes = await run_in_threadpool(rembg.remove, raw_bytes, session=session)
        transparent_image = keep_main_blobs(Image.open(io.BytesIO(transparent_bytes)))
        buf = io.BytesIO()
        transparent_image.save(buf, format="PNG")
        transparent_bytes = buf.getvalue()
    except Exception as e:
        raise HTTPException(500, f"Lỗi trong quá trình tách nền AI: {str(e)}")

    color_res = await run_in_threadpool(extract_colors_from_rgba, transparent_image)
    primary = color_res["primary"]
    palette = color_res["palette"]

    classification = await run_in_threadpool(
        classify_clothing_with_ollama, raw_bytes, primary["name"], transparent_image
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

    ai_matched_color = resolve_clothing_color_preset(
        classification.get("color_name"),
        classification.get("name"),
        primary["closest_preset"],
    )

    primary_preset = PRESET_BY_ID.get(ai_matched_color["id"]) or PRESET_BY_ID["white"]
    pattern, extra_presets = build_pattern_and_extras(classification, palette, primary_preset)
    extra_colors = [
        {
            "hex": p["hex"],
            "h": p["h"],
            "s": p["s"],
            "l": p["l"],
            "name": p["name"],
            "closest_palette_id": p["id"],
        }
        for p in extra_presets
    ]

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