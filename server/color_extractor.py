"""Bộ trích xuất màu sắc chủ đạo từ hình ảnh trang phục RGBA.
- K-Means trên các pixel có alpha > 128 (bỏ nền trong suốt).
- Bảng màu 26 màu của Closy (PHẢI khớp id với client/src/constants/colors.ts).
- Nhận diện món NHIỀU MÀU: lấy thêm tối đa 2 màu phụ từ palette hoặc từ tên màu do AI mô tả.
"""

from __future__ import annotations

import colorsys
import math
import re
import unicodedata
from typing import Any, Dict, List, Optional, Tuple

import numpy as np
from PIL import Image
from sklearn.cluster import KMeans

VALID_PATTERNS = {"solid", "stripe", "check", "floral", "print", "colorblock"}
MAX_EXTRA_COLORS = 2


def rgb_to_hex(r: int, g: int, b: int) -> str:
    return f"#{int(r):02X}{int(g):02X}{int(b):02X}"


def rgb_to_hsl(r: int, g: int, b: int) -> Tuple[int, int, int]:
    h_norm, l_norm, s_norm = colorsys.rgb_to_hls(r / 255.0, g / 255.0, b / 255.0)
    return round(h_norm * 360) % 360, round(s_norm * 100), round(l_norm * 100)


def _hex_to_rgb(hex_code: str) -> Tuple[int, int, int]:
    h = hex_code.lstrip("#")
    return int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16)


# (id, tên, hex, từ khóa tiếng Việt/Anh để nhận ra màu trong tên món hoặc mô tả của AI)
_PRESET_DEFS: List[Tuple[str, str, str, List[str]]] = [
    ("white", "Trắng", "#FFFFFF", ["trắng", "white"]),
    ("cream", "Kem", "#F5F2EB", ["kem", "cream", "sữa", "trắng ngà", "ivory"]),
    ("light-gray", "Xám nhạt", "#C9CDD2", ["xám nhạt", "xám bạc", "ghi nhạt", "light gray", "light grey"]),
    ("gray", "Xám", "#808080", ["xám", "ghi", "gray", "grey", "bạc"]),
    ("charcoal", "Xám đậm", "#4A4A4A", ["xám đậm", "xám than", "ghi đậm", "charcoal"]),
    ("black", "Đen", "#1A1D23", ["đen", "black"]),
    ("beige", "Be", "#DCD4C6", ["be", "beige", "nude"]),
    ("camel", "Vàng bò", "#C19A6B", ["vàng bò", "camel", "nâu sáng", "tan"]),
    ("brown", "Nâu", "#795548", ["nâu", "brown", "chocolate", "cà phê"]),
    ("sky", "Xanh da trời", "#4FB2F0", ["xanh da trời", "xanh nhạt", "xanh baby", "sky blue", "light blue"]),
    ("blue", "Xanh dương", "#2196F3", ["xanh dương", "xanh biển", "xanh cobalt", "blue", "xanh"]),
    ("denim", "Xanh jeans", "#5B7FA6", ["xanh jeans", "xanh denim", "denim", "jeans xanh"]),
    ("navy", "Xanh đậm", "#243A63", ["xanh đậm", "jeans xanh đậm", "xanh đen", "xanh thẫm", "xanh than", "xanh tím than", "navy", "indigo"]),
    ("mint", "Xanh bạc hà", "#A8D5BA", ["xanh bạc hà", "xanh mint", "mint", "xanh pastel"]),
    ("green", "Xanh lá", "#43A047", ["xanh lá", "xanh lá cây", "xanh lục", "green"]),
    ("olive", "Ô liu", "#636F4E", ["ô liu", "olive", "xanh rêu", "rêu", "xanh quân đội"]),
    ("teal", "Xanh ngọc", "#00897B", ["xanh ngọc", "xanh cổ vịt", "teal", "xanh lam"]),
    ("dusty-pink", "Hồng phấn", "#D29B9B", ["hồng phấn", "hồng pastel", "hồng nhạt", "pink", "hồng"]),
    ("hot-pink", "Hồng đậm", "#D81B60", ["hồng đậm", "hồng sen", "hồng cánh sen", "hot pink", "magenta", "fuchsia"]),
    ("red", "Đỏ", "#E53935", ["đỏ", "red"]),
    ("maroon", "Đỏ đô", "#8E1B2E", ["đỏ đô", "đỏ mận", "đỏ rượu", "mận", "maroon", "bordeaux", "burgundy"]),
    ("orange", "Cam", "#F57C00", ["cam", "orange", "cam đất", "terracotta"]),
    ("mustard", "Vàng mù tạt", "#C9A227", ["vàng mù tạt", "mù tạt", "vàng nghệ", "vàng đất", "mustard"]),
    ("yellow", "Vàng", "#FDD835", ["vàng", "yellow", "vàng chanh"]),
    ("lavender", "Tím nhạt", "#B8A9E0", ["tím nhạt", "tím pastel", "tím oải hương", "lavender", "lilac"]),
    ("purple", "Tím", "#7E57C2", ["tím", "purple", "violet"]),
]

APP_COLOR_PRESETS: List[Dict[str, Any]] = []
for _id, _name, _hex, _kw in _PRESET_DEFS:
    _rgb = _hex_to_rgb(_hex)
    _h, _s, _l = rgb_to_hsl(*_rgb)
    APP_COLOR_PRESETS.append({"id": _id, "name": _name, "hex": _hex, "rgb": _rgb, "h": _h, "s": _s, "l": _l})

PRESET_BY_ID: Dict[str, Dict[str, Any]] = {p["id"]: p for p in APP_COLOR_PRESETS}
COLOR_NAMES_FOR_PROMPT = ", ".join(f"'{p['name']}'" for p in APP_COLOR_PRESETS)

# Từ khóa dài thử trước ("hồng đậm" trước "hồng", "xanh đậm" trước "xanh"); khớp nguyên từ, không khớp chuỗi con.
_nfc = lambda s: unicodedata.normalize("NFC", s).lower().strip()
_KEYWORDS: List[Tuple[re.Pattern, str]] = sorted(
    (
        (re.compile(rf"(?<!\w){re.escape(_nfc(kw))}(?!\w)"), pid)
        for pid, _n, _hx, kws in _PRESET_DEFS
        for kw in kws
    ),
    key=lambda x: -len(x[0].pattern),
)


def preset_from_text(text: Optional[str]) -> Optional[Dict[str, Any]]:
    """Tìm màu trong một đoạn mô tả ('Áo sơ mi xanh đậm' -> navy). None nếu không thấy."""
    if not text:
        return None
    low = _nfc(text)
    for pattern, pid in _KEYWORDS:
        if pattern.search(low):
            return PRESET_BY_ID[pid]
    return None


def preset_to_public(p: Dict[str, Any]) -> Dict[str, Any]:
    return {"hex": p["hex"], "name": p["name"], "closest_palette_id": p["id"], "h": p["h"], "s": p["s"], "l": p["l"]}


def color_distance(rgb1: Tuple[int, int, int], rgb2: Tuple[int, int, int]) -> float:
    """Khoảng cách màu có trọng số thị giác (Redmean)."""
    r1, g1, b1 = rgb1
    r2, g2, b2 = rgb2
    r_bar = (r1 + r2) / 2.0
    dr, dg, db = r1 - r2, g1 - g2, b1 - b2
    return math.sqrt((2 + r_bar / 256.0) * dr**2 + 4.0 * dg**2 + (2 + (255.0 - r_bar) / 256.0) * db**2)


def match_closest_preset(r: int, g: int, b: int) -> Dict[str, Any]:
    """Màu gần nhất trong bảng 26 màu: gom nhóm trung tính theo độ sáng, còn lại lấy gần nhất theo Redmean."""
    h, s, l = rgb_to_hsl(r, g, b)
    if l <= 8 or (l <= 16 and s <= 18):
        return PRESET_BY_ID["black"]
    if s <= 12:  # xám các mức
        if l >= 90:
            return PRESET_BY_ID["white"]
        if l >= 62:
            return PRESET_BY_ID["light-gray"]
        if l >= 38:
            return PRESET_BY_ID["gray"]
        if l >= 20:
            return PRESET_BY_ID["charcoal"]
        return PRESET_BY_ID["black"]
    if l >= 94 and s <= 30:
        return PRESET_BY_ID["white"]
    # Nếu pixel có sắc rõ (S >= 22), chỉ so với các màu có sắc (tránh quần jeans xanh đậm/đỏ đô bị ép về Đen/Xám)
    candidates = APP_COLOR_PRESETS
    if s >= 22:
        chromatic = [p for p in APP_COLOR_PRESETS if p["id"] not in {"black", "white", "light-gray", "gray", "charcoal"}]
        if chromatic:
            candidates = chromatic
    return min(candidates, key=lambda p: color_distance((r, g, b), p["rgb"]))


def get_vietnamese_color_name(h: int, s: int, l: int, r: int, g: int, b: int) -> str:
    return match_closest_preset(r, g, b)["name"]


def extra_presets_from_palette(
    palette: List[Dict[str, Any]],
    primary_preset: Dict[str, Any],
    min_pct: float = 20.0,
    min_dist: float = 200.0,
    limit: int = MAX_EXTRA_COLORS,
) -> List[Dict[str, Any]]:
    """Màu phụ từ các cụm K-Means: đủ lớn (>= min_pct %) và đủ khác màu chính (bỏ bóng đổ, nếp vải)."""
    extras: List[Dict[str, Any]] = []
    for entry in palette[1:]:
        if entry.get("percentage", 0) < min_pct:
            continue
        p = PRESET_BY_ID.get(entry["closest_preset"]["id"])
        if not p or p["id"] == primary_preset["id"] or any(e["id"] == p["id"] for e in extras):
            continue
        if color_distance((entry["r"], entry["g"], entry["b"]), primary_preset["rgb"]) < min_dist:
            continue
        extras.append(p)
        if len(extras) >= limit:
            break
    return extras


def build_pattern_and_extras(
    classification: Dict[str, Any],
    palette: List[Dict[str, Any]],
    primary_preset: Dict[str, Any],
) -> Tuple[str, List[Dict[str, Any]]]:
    """Gộp kết quả AI (Ollama) và K-Means thành (họa tiết, danh sách màu phụ).
    AI nói 'solid' thì tin AI (K-Means dễ nhầm bóng đổ thành màu phụ)."""
    pattern = classification.get("pattern")
    if pattern not in VALID_PATTERNS:
        pattern = None
    if pattern == "solid":
        return "solid", []

    extras: List[Dict[str, Any]] = []
    for name in classification.get("extra_colors") or []:
        p = preset_from_text(name)
        if p and p["id"] != primary_preset["id"] and all(e["id"] != p["id"] for e in extras):
            extras.append(p)
    if not extras:
        extras = extra_presets_from_palette(palette, primary_preset)
    extras = extras[:MAX_EXTRA_COLORS]

    if pattern is None:
        pattern = "print" if extras else "solid"
    return pattern, extras


def extract_colors_from_rgba(
    image: Image.Image,
    max_clusters: int = 4,
    sample_size: int = 12000,
) -> Dict[str, Any]:
    """Trích xuất màu chủ đạo và bảng màu từ ảnh PIL RGBA đã tách nền."""
    if image.mode != "RGBA":
        image = image.convert("RGBA")

    arr = np.array(image)
    # Ưu tiên pixel chắc chắn để không bị viền mờ/bóng đổ làm lệch màu chủ đạo
    opaque_pixels = arr[arr[:, :, 3] > 200, :3]
    if len(opaque_pixels) < 50:
        opaque_pixels = arr[arr[:, :, 3] > 128, :3]

    white = PRESET_BY_ID["white"]
    if len(opaque_pixels) < 50:
        return {
            "primary": {
                "hex": white["hex"], "h": white["h"], "s": white["s"], "l": white["l"],
                "r": 255, "g": 255, "b": 255, "name": white["name"], "percentage": 100.0,
                "closest_preset": {"id": white["id"], "name": white["name"], "hex": white["hex"]},
            },
            "palette": [],
        }

    if len(opaque_pixels) > sample_size:
        idx = np.random.RandomState(42).choice(len(opaque_pixels), sample_size, replace=False)
        samples = opaque_pixels[idx]
    else:
        samples = opaque_pixels

    n_clusters = min(max_clusters, max(1, len(np.unique(samples, axis=0))))
    kmeans = KMeans(n_clusters=n_clusters, random_state=42, n_init="auto")
    kmeans.fit(samples)

    centers = kmeans.cluster_centers_.astype(int)
    counts = np.bincount(kmeans.labels_, minlength=n_clusters)
    total = len(kmeans.labels_)

    palette: List[Dict[str, Any]] = []
    for i in np.argsort(-counts):
        if counts[i] == 0:
            continue
        r, g, b = (max(0, min(255, int(v))) for v in centers[i])
        h, s, l = rgb_to_hsl(r, g, b)
        preset = match_closest_preset(r, g, b)
        palette.append({
            "hex": rgb_to_hex(r, g, b), "h": int(h), "s": int(s), "l": int(l),
            "r": r, "g": g, "b": b, "name": preset["name"],
            "percentage": float(round(counts[i] / total * 100, 1)),
            "closest_preset": {"id": preset["id"], "name": preset["name"], "hex": preset["hex"]},
        })

    return {"primary": palette[0], "palette": palette}