# Closy — Smart Wardrobe & Intelligent Outfit Stylist

> *Ít phân vân hơn. Đúng chất bạn hơn.*

Ứng dụng di động (**Android 13+ / API Level 33+**, hỗ trợ phụ Web) giúp người trẻ 18–26 tuổi **phối đồ nhanh từ chính tủ đồ của mình**: chụp/chọn ảnh → tự động tách nền & nhận diện màu/loại → gợi ý tối đa 3 bộ theo bối cảnh & thời tiết kèm lý do tự nhiên → khóa món thích, đổi món khác → xác nhận mặc & xem lịch sử/thống kê.

Đồ án môn **CO3043 – Phát triển Ứng dụng Di động** (ĐH Bách Khoa – ĐHQG TP.HCM), Assignment 3.

---

## Tính năng MVP nổi bật

- **Dùng ngay, không cần tài khoản (Local-First):** Toàn bộ tủ đồ, lịch sử mặc và sự kiện lưu trên thiết bị bằng SQLite (`closy.db`); hồ sơ cục bộ lưu trong SecureStore (Android) / `localStorage` (Web).
- **Xử lý ảnh thông minh qua Cloud Backend:** Tách nền bằng **`rembg` (`u2net`)**, khử halo & lấp lỗ nhỏ, kết hợp **Gemini Vision (`gemini-3.5-flash-lite`)** chạy song song để nhận diện tên, danh mục, màu sắc, độ lịch sự, dịp mặc và từ chối ảnh không phải trang phục. Khi nền quá giống màu đồ hoặc mất mạng, app tự giữ ảnh gốc sắc nét và vẫn giữ thông tin AI nhận diện.
- **Gợi ý phối đồ & Điều chỉnh trên máy (hoạt động cả offline):** Chấm điểm theo bảng 26 màu (`ColorHarmonyEngine`), độ lịch sự, bối cảnh (`Đi học`, `Đi làm`, `Đi chơi`, `Hẹn hò`), thời tiết (Open-Meteo theo GPS, cache 20 phút, ẩn khi không cấp quyền), và nhắc đồ lâu chưa mặc.
- **Lịch sử mặc & Thống kê tủ đồ:** Xác nhận mặc không bị đếm lặp trong cùng 1 ngày (`HistoryService.confirmWear`), lịch tháng, danh sách đồ ít dùng, cảnh báo thiếu danh mục và sự kiện quan trọng.
- **Thanh điều hướng 5 tab đúng Figma:** `Hôm nay` | `Tủ đồ` | `+ Thêm món đồ` | `Phối đồ` | `Lịch sử` (nút `Thống kê` đặt gọn ở header màn `Lịch sử`).
- **Analytics & Crash Monitoring:** `ErrorBoundary` bắt crash toàn cục + `MonitoringService` gửi sự kiện/lỗi ẩn danh về endpoint backend `/telemetry/events` (tổng hợp tại `/telemetry/summary`, cần khóa) và tùy chọn chuyển tiếp sang **Sentry.io** khi cấu hình `EXPO_PUBLIC_SENTRY_DSN`.

---

## Kiến trúc hệ thống

```text
Expo Mobile App (React Native 0.88 + TypeScript + Expo Router + Zustand + SQLite)
  ├── Local-First Engine: ColorHarmonyEngine, suggest.ts, swap.ts, InsightService
  ├── Offline Storage: SQLite (closy.db, migration v1–v5) + thư mục ảnh wardrobe/
  ├── ErrorBoundary + MonitoringService (ẩn danh, tùy chọn Sentry DSN)
  └── HTTPS ──► AWS EC2 Backend (https://18-140-163-157.sslip.io, Caddy 2 + Let's Encrypt)
                  ├── GET  /health
                  ├── POST /image/process   (rembg u2net + K-Means + Gemini Vision song song)
                  ├── POST /telemetry/events
                  └── GET  /telemetry/summary
```

- **Production Backend (AWS EC2 `ap-southeast-1`, `t3.medium`, 24/7):** **`https://18-140-163-157.sslip.io`**
  - Kiểm tra trạng thái: `GET https://18-140-163-157.sslip.io/health`
  - Số liệu monitoring ẩn danh: `GET https://18-140-163-157.sslip.io/telemetry/summary`
  - Tài liệu API tương tác: `https://18-140-163-157.sslip.io/docs`

---

## Cấu trúc thư mục chính

| Đường dẫn | Mô tả |
| :--- | :--- |
| `client/` | Ứng dụng Expo (React Native, TypeScript, SQLite, Jest) |
| `server/` | FastAPI stateless (tách nền `u2net`, K-Means, Gemini Vision, Telemetry JSONL, Pytest) |
| `deploy/aws/` | Cấu hình triển khai AWS EC2 (`docker-compose.prod.yml`, `Caddyfile`, `setup-ec2.sh`, `README.md`) |
| `.github/workflows/` | CI (`ci.yml`) & tự động build Android APK / phát hành Release (`build-android-apk.yml`) |
| `Docs/QA/` | Kế hoạch, kết quả kiểm thử QA, ảnh minh chứng Windows & bản đặc tả cũ |
| `Docs/Monitoring/` | Kiến trúc, chỉ số & phân tích ban đầu hệ thống Analytics/Crash Monitoring |
| `Docs/closy-handover/` | Tài liệu bàn giao chi tiết (tổng quan, kiến trúc, benchmark, nợ kỹ thuật) |
| `AI_ASSISTANCE.md` | Khai báo minh bạch mức độ sử dụng AI (L0–L3) theo mục 5.3 đề bài |

---

## Hướng dẫn chạy local

Yêu cầu: **Node.js 20+**, **Python 3.11+**.

### 1. Chạy Backend (`server/`)

```bash
cd server
python -m venv .venv
# Windows: .venv\Scripts\activate   |   macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt -r requirements-dev.txt
cp .env.example .env   # điền GEMINI_API_KEY nếu muốn bật Gemini Vision
uvicorn main:app --reload --port 8000
```

### 2. Chạy Client (`client/`)

```bash
cd client
cp .env.example .env   # mặc định trỏ tới https://18-140-163-157.sslip.io (hoặc đổi sang http://localhost:8000)
npm ci
npm run web            # mở bản Web để demo nhanh
# hoặc npm start       # quét QR bằng Expo Go
```

---

## Kiểm thử tự động (CI)

```bash
# Client: Typecheck + Jest
cd client
npx tsc --noEmit
npm test -- --ci

# Server: Pytest + Coverage
cd server
pytest -v --cov=main --cov=color_extractor
```

---

## Build Android APK (Android 13+ / API Level 33+)

### Cách 1: Tự động qua GitHub Actions (khuyến nghị)
Workflow [`.github/workflows/build-android-apk.yml`](.github/workflows/build-android-apk.yml) tự động chạy `tsc`, `jest`, `expo prebuild --platform android`, và `./gradlew assembleRelease`:
- Push tag phiên bản (`git tag v1.0.0 && git push origin v1.0.0`) → tự động tạo **GitHub Release** đính kèm file **`closy-android-release.apk`**.
- Hoặc vào tab **Actions → Build Android APK → Run workflow** để tải artifact APK.

### Cách 2: Expo EAS Build (`preview` profile)
```bash
cd client
npx eas-cli login
npx eas-cli env:create --name EXPO_PUBLIC_API_URL --value https://18-140-163-157.sslip.io --environment preview
npx eas-cli build -p android --profile preview
```

---

## Cấu hình Monitoring & Crash Reporting

Mặc định app gửi sự kiện sử dụng & lỗi ẩn danh về `POST /telemetry/events` trên AWS EC2 (xem tổng hợp tại `/telemetry/summary`). Không lưu ảnh, tên người dùng hay tọa độ GPS.

Nếu muốn đồng thời đẩy crash/lỗi về dashboard **Sentry.io**:
1. Tạo project React Native trên Sentry.io và lấy DSN.
2. Đặt biến `EXPO_PUBLIC_SENTRY_DSN` trong `client/.env` (khi chạy local), GitHub Repository Secrets (`EXPO_PUBLIC_SENTRY_DSN` cho workflow build APK), hoặc EAS env (`preview`).

Chi tiết xem tại [`Docs/Monitoring/Monitoring-and-Analytics.md`](Docs/Monitoring/Monitoring-and-Analytics.md).

---

## Tài liệu & Liên kết bàn giao

- **Báo cáo sử dụng AI (Mục 5.3):** [`AI_ASSISTANCE.md`](AI_ASSISTANCE.md)
- **Kiểm thử QA & bằng chứng:** [`Docs/QA/QA-Test-Plan-and-Results.md`](Docs/QA/QA-Test-Plan-and-Results.md)
- **Đặc tả tính năng & test case cũ:** [`Docs/QA/Legacy-Feature-and-TestCase-Spec.md`](Docs/QA/Legacy-Feature-and-TestCase-Spec.md)
- **Monitoring & Analytics:** [`Docs/Monitoring/Monitoring-and-Analytics.md`](Docs/Monitoring/Monitoring-and-Analytics.md)
- **Benchmark tách nền AI:** [`Docs/closy-handover/Docs/Benchmark.md`](Docs/closy-handover/Docs/Benchmark.md)
- **Deploy AWS EC2:** [`deploy/aws/README.md`](deploy/aws/README.md)
- **Figma Prototype:** <https://www.figma.com/proto/275uX1MaT8FUdPYXBMhre6/Untitled?node-id=2-5833&starting-point-node-id=2%3A5833>
- **Behance:** <https://www.behance.net/gallery/258882835/Closy-Smart-Wardrobe-Intelligent-Outfit-Stylist>
- **GitHub Project:** <https://github.com/orgs/abc-Mobile-Group/projects/1>
