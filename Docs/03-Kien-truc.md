# 03. Kiến trúc

```mermaid
flowchart LR
  UI[Màn hình] --> Store[Zustand] --> Service --> Repo[Repository] --> DB[(SQLite + ảnh)]
  Service --> Engine[Engine gợi ý]
  Service -- HTTPS --> API[FastAPI trên EC2 sau Caddy]
  API --> Rembg[rembg] & Gemini[Gemini] & Ollama[Ollama/heuristic]
```

## Dữ liệu đi đâu

| Dữ liệu | Lưu | Gửi ra ngoài |
| :--- | :--- | :--- |
| Tủ đồ, lịch sử, sự kiện | SQLite `closy.db` | Không |
| Ảnh món đồ | `wardrobe/` trên máy | Gửi server để xử lý; bản thu nhỏ có thể gửi sang Gemini |
| Tọa độ | Không lưu | Open-Meteo |
| Sự kiện sử dụng, lỗi | Server (JSONL) | `/telemetry/events`, và Sentry nếu bật |

## API

| Endpoint | Việc | Giới hạn |
| :--- | :--- | :--- |
| `GET /health` | Trạng thái | — |
| `POST /image/process` | Tách nền, màu, nhận diện | 20/phút/IP |
| `POST /telemetry/events` | Ghi sự kiện | 60/phút/IP |
| `GET /telemetry/summary` | Tổng hợp, cần header `X-Telemetry-Key` | — |

Mỗi loại có bộ đếm riêng theo IP. Header `cf-connecting-ip` chỉ được tin khi `TRUST_CF_CONNECTING_IP=true`.

## SQLite (`src/db/migrations.ts`)
v1–v2 `items` · v3 `history` (mỗi ngày một bản ghi) · v4 `planned_events` · v5 `pattern`, `extra_colors` · v6 `outfit_items`, `notification_id` · v7 sửa màu "Đen" cũ.
Chỉ thêm migration mới, không sửa bản cũ.

## Engine (`src/engine/suggest.ts`)
- **Áo + quần/váy:** `50 + bối cảnh (từng món) + màu×10 − 5×chênh lịch sự + thời tiết + 10 nếu tái sử dụng`.
- **Áo khoác:** khi dưới 22° hoặc mưa, thêm một chiếc không xung đột màu làm lớp ngoài; không tính vào điểm.
- **Đầm:** `50 + 30 + bối cảnh + thời tiết + 10 nếu tái sử dụng`.
- **Màu:** trung tính (S<15, L<15, L>88, tông đất) hoặc lệch H<35° được +3; lệch 150–210° được +2; còn lại −2 và bị loại nếu có bộ khác. Hai món đều nhiều màu thì tối đa 0.
- **Mức lịch sự mong muốn:** học/chơi 2, làm/hẹn hò 3, sự kiện 5.
- **Tái sử dụng:** có món từ 14 ngày chưa mặc; bộ áo + quần phải đạt màu từ 2.

## Sửa gì ở đâu

| Muốn đổi | File |
| :--- | :--- |
| Trọng số gợi ý | `engine/suggest.ts` |
| Luật màu | `engine/ColorHarmonyEngine.ts` |
| Khóa/đổi | `engine/swap.ts` |
| Bảng 26 màu | `constants/colors.ts` và `server/color_extractor.py` (id phải khớp) |
| Prompt AI | `_vision_prompt` trong `server/main.py` |
| Lọc mảnh vụn | ngưỡng `0.08` trong `keep_main_blobs` |
| Ngưỡng ít dùng | đầu `InsightService.ts` |

`src/` và các file Node ở gốc repo là API NestJS cũ, app không dùng.
