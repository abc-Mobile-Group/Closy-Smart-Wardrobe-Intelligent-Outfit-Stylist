# AI_ASSISTANCE.md — Khai báo Sử dụng AI trong Mã nguồn

> Tài liệu này đáp ứng **Mục 5.1 – 5.3** của đề bài Assignment 3 (CO3043). Tất cả các đóng góp đáng kể từ công cụ AI trong mã nguồn, kiểm thử, triển khai và tài liệu đều được khai báo minh bạch bên dưới.

## 1. Thang mức độ đóng góp AI (L0 – L3)

| Mức độ | Tên gọi | Mô tả |
| :---: | :--- | :--- |
| **L0** | Independent Work | Sinh viên hoàn toàn tự thực hiện, không dùng AI. |
| **L1** | AI-Assisted Work | AI hỗ trợ gợi ý, giải thích, rà soát hoặc gỡ lỗi; sinh viên tự viết và quyết định phần chính. |
| **L2** | AI-Generated with Substantial Student Contributions | AI tạo khung mã/cấu hình ban đầu; sinh viên chỉnh sửa, tích hợp, kiểm thử và xác minh đáng kể. |
| **L3** | Predominantly AI-Generated Work | AI sinh phần lớn mã nguồn; sinh viên rà soát và kiểm chứng ở mức nhẹ. |

---

## 2. Bảng khai báo theo module / tệp tin

| Module / Tệp tin | Công cụ AI & Mức độ | Đóng góp của AI | Đóng góp & Kiểm chứng của Sinh viên | Phụ trách | Bằng chứng (Commit / PR / Test) |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `client/src/db/`, `client/src/repositories/`, `client/src/engine/` (kiến trúc Local-First, migration v1–v5, gợi ý phối đồ HSL) | ChatGPT / Gemini — **L1–L2** | Gợi ý cấu trúc phân lớp, thuật toán chấm điểm hòa hợp màu và mẫu test Jest | Rà soát, chỉnh sửa trọng số phối đồ, điều chỉnh quy tắc thời tiết/bối cảnh và chạy xác minh `jest` | Nhóm phát triển | `client/__tests__/*.test.ts` (36+ tests) |
| `server/main.py`, `server/color_extractor.py` (hardening API, rate-limit proxy-aware, `lifespan`, `build_pattern_and_extras`) | Antigravity (Gemini) — **L2** | Đề xuất chuyển `startup` sang `lifespan`, thêm `OLLAMA_ENABLED`/`OLLAMA_TIMEOUT`, bắt lỗi JSON `400`, sửa `_client_ip`, nối `extra_colors`/`pattern` | Cấu hình biến môi trường, kiểm thử thực tế API, rà soát luồng nghiệp vụ và xác nhận không lộ secrets | TV2 | PR #39 (`6e5f488` / `10cb702`) |
| `server/main.py`, `server/color_extractor.py` (nâng cấp Gemini Vision, tách nền `u2net`, chạy song song) | Antigravity (Gemini) — **L2** | Tích hợp `gemini-3.5-flash-lite` (`thinkingLevel=minimal`, retry HTTP 400) song song với `rembg`, thêm retry tương phản `autocontrast`, lấp lỗ nhỏ, fallback giữ metadata Gemini | Trực tiếp thử nghiệm trên 7 ảnh `client/assets/seed`, phát hiện & xác nhận `isnet-general-use` làm rách tay áo `ao-thun-kem.png` để chuyển về `u2net`, đo benchmark thực tế và deploy AWS EC2 | TV2 | Commit `cbf5be2`, `Docs/closy-handover/Docs/Benchmark.md`, `pytest` (29/29) |
| `client/app/(tabs)/_layout.tsx`, `history.tsx`, `insights.tsx`, `ColorPicker.tsx`, `ItemDetailModal.tsx`, `outfit-detail.tsx` (UI 5 tab Figma & câu chữ tự nhiên) | Antigravity (Gemini) — **L2** | Khôi phục thanh đáy 5 tab theo Figma gốc (`+ Thêm món đồ` ở giữa, chuyển `Thống kê` thành nút trên header `Lịch sử`), thu gọn bảng màu 26 màu, đổi nhận xét phối đồ sang tiếng Việt tự nhiên | Đối chiếu trực tiếp với file Figma gốc của nhóm, kiểm tra trên giao diện thật và chạy `npx tsc --noEmit` + `npm test` | TV2 | Commit `cbf5be2` |
| `client/src/services/HistoryService.ts`, `client/src/utils/date.ts`, `client/src/services/ImageService.ts`, `client/app/(tabs)/today.tsx` (vá lỗi `confirmWear`, `reminderItem`, `compressAndResize` & dọn 12 file rỗng) | Antigravity (Gemini) — **L2** | Đề xuất logic `diffDailyWear` chống đếm lặp `wear_count` trong cùng ngày, chặn phóng to ảnh nhỏ trên web và viết unit test | Kiểm tra code diff, xác minh 12 file rỗng 0 byte trước khi xóa, chạy toàn bộ `tsc` và `jest` | TV1 & TV2 | PR #40 (`4f5f659`) + bản phát hành `v1.0.0` |
| `client/src/services/MonitoringService.ts`, `client/src/components/ErrorBoundary.tsx`, `server/main.py` (`/telemetry/events`, `/telemetry/summary`), `server/tests/test_telemetry.py`, `client/__tests__/monitoring.test.ts` | Antigravity (Gemini) — **L2** | Thiết kế hệ thống telemetry/crash ẩn danh 2 lớp (backend JSONL + tùy chọn Sentry Store API), `ErrorBoundary` phục hồi lỗi và viết test tự động | Rà soát quyền riêng tư (không PII, không ảnh base64), deploy EC2, kiểm chứng trực tiếp `/telemetry/summary` và kiểm tra tài liệu | TV1 | `Docs/Monitoring/Monitoring-and-Analytics.md`, `v1.0.0` |
| `deploy/aws/*` (`docker-compose.prod.yml`, `Caddyfile`, `setup-ec2.sh`, `README.md`) | Antigravity (Gemini) — **L2** | Sinh cấu hình Docker Compose, Caddy HTTPS tự động và script cài đặt EC2 | Tự tạo tài khoản/IAM/EC2/Elastic IP/Security Group, cấu hình `.env` bảo mật, vận hành server `https://18-140-163-157.sslip.io` | TV2 | `Docs/QA/evidence/01..03-*.png` |
| `.github/workflows/build-android-apk.yml`, `README.md`, `AI_ASSISTANCE.md` | Antigravity (Gemini) — **L2** | Viết workflow GitHub Actions build APK Android 13+ tự động khi gắn tag `v*`, chuẩn hóa `README.md` và khung `AI_ASSISTANCE.md` | Kiểm tra cấu hình release tag, xác nhận không lộ secrets, kiểm chứng link/tài liệu và chạy toàn bộ test | TV1 | Tag `v1.0.0`, GitHub Actions |
| Kiểm thử người dùng thực tế (≥ 5 người), thiết kế Figma/Behance gốc & kiểm thử thủ công trên APK Android 13 | Không dùng — **L0** | Không có | Sinh viên trực tiếp thực hiện, thu thập phản hồi ẩn danh, đối chiếu kết quả và chụp bằng chứng | TV1, TV2, TV3, TV4 | `Docs/QA/QA-Test-Plan-and-Results.md` |

---

## 3. Cam kết bảo mật & Trách nhiệm tác giả

- Không có API key, mật khẩu, file `.env`, chứng chỉ `.pem` hay dữ liệu cá nhân thật nào được commit vào repository.
- Mọi đoạn mã do AI hỗ trợ đều được nhóm **đọc hiểu, kiểm thử tự động (`pytest`, `tsc`, `jest`) và xác minh trên môi trường chạy thật** (AWS EC2 HTTPS + ứng dụng Expo).
- Các thành viên chịu trách nhiệm hoàn toàn về tính chính xác, chất lượng và quyết định kỹ thuật của các phần mình phụ trách.
