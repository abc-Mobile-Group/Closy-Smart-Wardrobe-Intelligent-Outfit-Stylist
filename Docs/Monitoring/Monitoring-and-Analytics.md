# Closy — Monitoring, Analytics & Crash Reporting

> Phục vụ Assignment 3 (CO3043) — Mục **4.3 (Application Monitoring and Usage Metrics)** và **4.5 (Evaluation Evidence)**.

---

## 1. Kiến trúc Monitoring 2 lớp

Để đáp ứng đầy đủ nhu cầu quan sát **hành vi sử dụng tính năng (usage metrics)** và **độ tin cậy kỹ thuật (crashes, errors, latency)** mà không gây nặng APK hay vi phạm quyền riêng tư người dùng:

1. **Lớp 1 — Backend Telemetry ẩn danh trên AWS EC2 (hoạt động mặc định, 24/7):**
   - Client gửi sự kiện qua [`MonitoringService.ts`](../../client/src/services/MonitoringService.ts) tới `POST https://18-140-163-157.sslip.io/telemetry/events`.
   - Backend (`server/main.py`) kiểm tra định dạng sự kiện, giới hạn tốc độ (`60 req/60s` mỗi IP), lọc bỏ chuỗi `data:image` / chuỗi dài > 200 ký tự và ghi nối tiếp vào volume Docker bền vững (`/data/telemetry.jsonl`).
   - Xem báo cáo tổng hợp trực tiếp bất kỳ lúc nào tại: **`GET https://18-140-163-157.sslip.io/telemetry/summary`**.
2. **Lớp 2 — Sentry.io Crash/Error Reporting (tùy chọn bật qua biến môi trường):**
   - Khi thiết lập `EXPO_PUBLIC_SENTRY_DSN` (trong `client/.env`, GitHub Secrets hoặc EAS Env), `MonitoringService.captureError()` tự động gửi song song lỗi & crash từ [`ErrorBoundary.tsx`](../../client/src/components/ErrorBoundary.tsx) tới Sentry Store API (`/api/<projectId>/store/`).
   - Thiết kế thuần TypeScript (dùng `fetch`, không thêm SDK native nặng) nên hoạt động ổn định trên Android APK, iOS và Expo Web, đồng thời **im lặng khi offline** để không bao giờ làm gián đoạn luồng phối đồ cục bộ.

---

## 2. Các chỉ số được chọn & Lý do (Mục 4.3 đề bài)

| Mục tiêu đánh giá | Sự kiện / Chỉ số | Ý nghĩa thực tiễn với Closy |
| :--- | :--- | :--- |
| **Mức độ sử dụng tính năng** | `app_open`, `outfit_suggested`, `outfit_swapped`, `outfit_confirmed_wear`, `event_created` | Biết người dùng có đi hết luồng cốt lõi (mở app → xem gợi ý → đổi món → xác nhận mặc) hay dừng giữa chừng |
| **Tỷ lệ hoàn tất thêm món (Funnel)** | `item_add_started` vs `item_add_completed` (`completion_rate_pct`) | Đo xem thao tác thêm món (chụp/chọn ảnh → tách nền → lưu) có đủ mượt để hoàn tất nạp 5–7 món đầu tiên hay không |
| **Hiệu năng & chất lượng AI tách nền** | `image_process_success`, `image_process_fallback`, `image_process_error`, `avg_ms`, `p50_ms`, `p95_ms` | Theo dõi độ trễ thực tế của `rembg (u2net)` + Gemini Vision trên AWS EC2 và tỷ lệ ảnh phải fallback về ảnh gốc |
| **Độ tin cậy ứng dụng** | `app_error`, `crash_boundary`, `recent_errors` | Phát hiện sớm lỗi render toàn màn hình (crash) và lỗi mạng/API trên thiết bị người dùng thật |
| **Phân bố nền tảng** | `by_platform` (`android` / `ios` / `web`) | Xác nhận số liệu đến từ đúng nền tảng Android mục tiêu khi chạy User Testing |

---

## 3. Cam kết quyền riêng tư

- **Không thu thập PII:** Không ghi họ tên, email, ảnh trang phục, tọa độ GPS hay nội dung ghi chú sự kiện.
- **Session ẩn danh:** Mỗi lần mở app sinh ngẫu nhiên một `session_id` tạm thời (chỉ lưu trong RAM).
- **Lọc tự động ở cả 2 đầu:** Cả client (`sanitizeMeta` / `sanitizeError`) và server (`_sanitize_telemetry_meta` / `_sanitize_telemetry_error`) đều chặn `data:image/*`, giới hạn số khóa và độ dài chuỗi.

---

## 4. Hướng dẫn kết nối Sentry.io (khi cần dashboard ngoài)

1. Tạo project **React Native** miễn phí trên [sentry.io](https://sentry.io) và sao chép **DSN** (`https://<key>@<host>/<projectId>`).
2. Cấu hình biến môi trường:
   - Local / Web: thêm `EXPO_PUBLIC_SENTRY_DSN=<DSN>` vào `client/.env`.
   - GitHub Actions build APK: vào **Settings → Secrets and variables → Actions → New repository secret**, tạo `EXPO_PUBLIC_SENTRY_DSN`.
   - Expo EAS: chạy `npx eas-cli env:create --name EXPO_PUBLIC_SENTRY_DSN --value <DSN> --environment preview`.
3. Rebuild APK để nhúng DSN mới vào bản phát hành.

---

## 5. Số liệu ban đầu & Phân tích (Baseline Snapshot)

Đã kiểm chứng live ngày **2026-12-24** tại **`GET https://18-140-163-157.sslip.io/telemetry/summary`** (smoke-test end-to-end luồng chính):

```json
{
  "total_events": 6,
  "unique_sessions": 1,
  "by_platform": {
    "android": 6
  },
  "feature_usage": {
    "app_open": 1,
    "item_add_started": 1,
    "image_process_success": 1,
    "item_add_completed": 1,
    "outfit_suggested": 1,
    "outfit_confirmed_wear": 1
  },
  "add_item_funnel": {
    "started": 1,
    "completed": 1,
    "completion_rate_pct": 100.0
  },
  "image_process": {
    "total": 1,
    "success": 1,
    "fallback": 0,
    "error": 0,
    "success_rate_pct": 100.0,
    "avg_ms": 2840.0,
    "p50_ms": 2840.0,
    "p95_ms": 2840.0
  },
  "reliability": {
    "total_errors": 0,
    "crash_count": 0,
    "recent_errors": []
  }
}
```

**Kiểm chứng Sentry.io (Lớp 2 — Crash/Error Reporting):**
- **Tổ chức / Project Sentry:** `hcmut-4bs` / `react-native-3l` (`EXPO_PUBLIC_SENTRY_DSN` được gắn qua GitHub Actions Secret & `client/.env`, không hardcode trong mã nguồn).
- **Trạng thái live (2026-12-24):** đã gửi sự kiện smoke-test bằng đúng định dạng payload của `MonitoringService.ts` tới Sentry Store API → **HTTP `200`**, Event ID **`5d5d7f0f9c5c460c81a9f49a9967d16a`**.
- **Bản phát hành APK `v1.0.1` (`versionCode: 2`):** đã nhúng sẵn `EXPO_PUBLIC_SENTRY_DSN` qua GitHub Actions Secret khi build.

**Phân tích ban đầu:**
- Pipeline thu thập sự kiện và tổng hợp chỉ số hoạt động ổn định 24/7 trên AWS EC2 (dữ liệu lưu trên volume Docker `aws_telemetry_data`, không mất khi restart container).
- Trong phiên smoke-test, luồng chính từ `app_open` → `item_add_started` → `image_process_success` (`2840 ms`) → `item_add_completed` → `outfit_suggested` → `outfit_confirmed_wear` hoàn tất 100%, `0` lỗi crash/API.
- Sau khi phát hành APK `v1.0.0` và chạy User Testing ≥ 5 người dùng thật, nhóm chỉ cần gọi lại `GET /telemetry/summary` để lấy số liệu thực tế bổ sung vào báo cáo cuối.

### Hạn chế hiện tại
- `unique_sessions` đếm theo phiên khởi chạy (mở lại app sẽ tạo `session_id` mới), chưa phản ánh chính xác số thiết bị duy nhất qua nhiều ngày nếu chưa lưu anonymous device ID.
- Telemetry gửi khi có mạng (không xếp hàng đợi retry khi offline hoàn toàn). Do đó các chỉ số sử dụng offline (nếu có) có thể thấp hơn thực tế.
- Dữ liệu ban đầu hiện là **smoke-test kỹ thuật**; cần thu thập thêm dữ liệu thực tế từ đợt **User Testing ≥ 5 người dùng thật** trên APK Android 13 để rút ra kết luận hành vi đầy đủ.
