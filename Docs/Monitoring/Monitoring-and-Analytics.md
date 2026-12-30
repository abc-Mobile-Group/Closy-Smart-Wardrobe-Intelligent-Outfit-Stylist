# Monitoring

1. **Backend:** `client/src/services/MonitoringService.ts` gửi tới `/telemetry/events`; xem ở `/telemetry/summary` (header `X-Telemetry-Key` = `TELEMETRY_SUMMARY_KEY`).
2. **Sentry (tùy chọn):** đặt `EXPO_PUBLIC_SENTRY_DSN` rồi build lại.

| Đo gì | Sự kiện |
| :--- | :--- |
| Sử dụng | `app_open`, `outfit_suggested`, `outfit_swapped`, `outfit_confirmed_wear`, `event_created` |
| Phễu thêm món | `item_add_started`, `item_add_completed` |
| Tách nền | `image_process_success/fallback/error` và thời gian |
| Lỗi | `app_error`, `crash_boundary` |

**Riêng tư:** session ID ngẫu nhiên, không gửi ảnh hay tọa độ; chuỗi dài bị lọc. Thông báo lỗi và stack vẫn được gửi (đã cắt ngắn). Summary cần khóa.

**Baseline 24/12/2026** (một phiên smoke test, không phải người dùng thật): 6 sự kiện, tách nền 2840 ms, 0 lỗi. Sentry trả HTTP 200.

**Hạn chế:** đếm phiên chứ không đếm thiết bị; offline thì mất sự kiện.
