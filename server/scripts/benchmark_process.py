"""Đo thời gian POST /image/process (không còn yêu cầu đăng nhập).

  python server/scripts/benchmark_process.py --url http://localhost:8000 --dir ./sample_photos
  python server/scripts/benchmark_process.py --url https://api.example.com --dir ./sample_photos --delay 3.2

Kết quả in dạng bảng Markdown, dán vào Docs/closy-handover/Docs/Benchmark.md.
"""
import argparse
import base64
import math
import statistics
import sys
import time
from pathlib import Path

import requests


def percentile(values: list[float], pct: float) -> float:
    if not values:
        return 0.0
    ordered = sorted(values)
    k = (len(ordered) - 1) * (pct / 100.0)
    f = math.floor(k)
    c = math.ceil(k)
    if f == c:
        return ordered[int(k)]
    return ordered[f] * (c - k) + ordered[c] * (k - f)


def main() -> None:
    ap = argparse.ArgumentParser(description="Benchmark POST /image/process")
    ap.add_argument("--url", required=True, help="URL backend, ví dụ https://api.example.com")
    ap.add_argument("--dir", required=True, help="Thư mục chứa ảnh .jpg/.jpeg/.png (khuyến nghị 15–20 ảnh)")
    ap.add_argument("--timeout", type=int, default=60, help="Timeout mỗi request (giây)")
    ap.add_argument(
        "--delay",
        type=float,
        default=0.0,
        help="Khoảng nghỉ giữa 2 request (giây). Khuyến nghị 3.2 nếu đo >15 ảnh để tránh rate-limit 20 req/phút.",
    )
    a = ap.parse_args()

    base = a.url.rstrip("/")
    photo_dir = Path(a.dir)
    if not photo_dir.exists() or not photo_dir.is_dir():
        sys.exit(f"Thư mục không tồn tại: {photo_dir}")

    files = sorted(
        p for p in photo_dir.iterdir() if p.is_file() and p.suffix.lower() in {".jpg", ".jpeg", ".png"}
    )
    if not files:
        sys.exit("Không có ảnh .jpg/.jpeg/.png trong thư mục")

    rows, totals, server_times = [], [], []
    for i, p in enumerate(files):
        if i > 0 and a.delay > 0:
            time.sleep(a.delay)

        b64 = base64.b64encode(p.read_bytes()).decode("ascii")
        t0 = time.time()
        category, color_name = "-", "-"
        try:
            res = requests.post(
                f"{base}/image/process",
                json={"image_base64": b64},
                timeout=a.timeout,
            )
            total = time.time() - t0
            j = res.json() if res.headers.get("content-type", "").startswith("application/json") else {}
            server = j.get("process_time_sec", "-")
            if res.status_code == 200 and j.get("success"):
                category = j.get("category", "-")
                color_name = (j.get("color") or {}).get("name", "-")
                note = "OK"
            elif res.status_code == 200 and j.get("is_clothing") is False:
                note = f"từ chối: {j.get('message', 'non-clothing')}"
            else:
                note = f"HTTP {res.status_code}: {j.get('detail') or j.get('message') or res.text[:80]}"
        except Exception as e:
            total, server, note = time.time() - t0, "-", f"lỗi: {type(e).__name__}"

        if i == 0:
            note += " (warm-up, bỏ khỏi trung bình)"
        else:
            totals.append(total)
            if isinstance(server, (int, float)):
                server_times.append(float(server))

        rows.append((p.name, p.stat().st_size // 1024, server, round(total, 2), category, color_name, note))

    print("| Ảnh | KB | Server (s) | Tổng (s) | Loại | Màu | Ghi chú |")
    print("| :--- | :---: | :---: | :---: | :---: | :---: | :--- |")
    for n, kb, s, t, cat, col, note in rows:
        print(f"| {n} | {kb} | {s} | {t} | {cat} | {col} | {note} |")

    if totals:
        srv_summary = (
            f" · Server TB: {statistics.mean(server_times):.2f}s"
            if server_times
            else ""
        )
        print(
            f"\nTổng (bỏ warm-up, n={len(totals)}): "
            f"TB={statistics.mean(totals):.2f}s · "
            f"p95={percentile(totals, 95):.2f}s · "
            f"max={max(totals):.2f}s"
            f"{srv_summary}"
        )


if __name__ == "__main__":
    main()
