# Closy — Kế hoạch & Kết quả Kiểm thử Chất lượng (QA)

> Phục vụ Assignment 3 (CO3043) — Mục **2.5 (Testing and Deployment)**, **3.5 (Testing and Quality Assurance)** và **5.2 (AI Usage Disclosure)**.
> Phạm vi kiến trúc hiện hành: **Local-First không yêu cầu tài khoản** (nền tảng từ nhánh `main` `10cb702` + bản nâng cấp `feat/gemini-vision-u2net-figma-ui`); backend **stateless** gồm `GET /health` và `POST /image/process` (`rembg u2net` + `keep_main_blobs` + `K-Means` 26 màu + **Gemini Vision `gemini-3.5-flash-lite`** chạy song song, fallback `Ollama`/`Heuristic`).

---

## 1. Chiến lược kiểm thử

1. **Automated Unit / Integration Tests (CI GitHub Actions):**
   - **Backend (`server/tests/`):** `pytest` + `pytest-cov` trên Python 3.11 kiểm tra `/health`, `/image/process` (JSON base64 & Multipart), validate dữ liệu lỗi (`400`), rate-limit theo IP (`429`), dọn mảnh vụn `keep_main_blobs`, fallback heuristic khi Ollama tắt/lỗi, phân loại hình học & khớp màu ngữ nghĩa.
   - **Client (`client/__tests__/`):** `npx tsc --noEmit` + `jest --coverage` kiểm tra engine gợi ý phối đồ, hòa hợp màu (kể cả đa màu/họa tiết), khóa/đổi món, thống kê & cảnh báo thiếu danh mục.
2. **Benchmark Backend/AI (`server/scripts/benchmark_process.py`):**
   - Đo thời gian tách nền thực tế trên 15–20 ảnh trang phục thật sau khi deploy HTTPS cố định trên AWS EC2; ghi kết quả tại `Docs/closy-handover/Docs/Benchmark.md`.
3. **Manual QA & Edge-Case Testing:**
   - Thực hiện trực tiếp trên thiết bị **Android 13 (API Level 33)** bằng file APK `preview` do Thành viên 1 build.
   - Lưu ảnh chụp màn hình / log làm bằng chứng public (không chứa dữ liệu cá nhân nhạy cảm).

---

## 2. Thông tin triển khai Production (AWS EC2)

| Hạng mục | Giá trị |
| :--- | :--- |
| **Base URL HTTPS cố định** | **`https://18-140-163-157.sslip.io`** (Caddy 2 + SSL Let's Encrypt) |
| **AWS Region / Instance** | `ap-southeast-1` · `i-05e223ab6e21f0bf2` (`t3.medium`, 2 vCPU, 4 GiB RAM, 30 GiB `gp3`) |
| **Elastic IP / Security Group** | `18.140.163.157` (`eipalloc-09e9665deb887218c`) · `sg-017c4bd2fceeb1749` (chỉ mở TCP `22`, `80`, `443`; port `8000` nội bộ) |
| **Cấu hình Backend/AI** | `FastAPI` + `rembg (u2net)` + `keep_main_blobs` + `K-Means (26 màu)` + `Gemini Vision (gemini-3.5-flash-lite, thinkingLevel=minimal, chạy song song)` + fallback `Heuristic` (`OLLAMA_ENABLED=false`) |
| **Kết quả kiểm chứng Live HTTPS** | `GET /health` → `200` (`rembg_model: "u2net"`, `gemini_enabled: true`) · `POST /image/process` → `200` (7/7 ảnh seed `2.59s–5.09s`, sạch 100%; ảnh không phải đồ → `is_clothing: false` sau `3.75s`) · JSON lỗi → `400` |

### Bằng chứng ảnh chụp các bước (`Docs/QA/evidence/`)

- [01-aws-ec2-provision.png](evidence/01-aws-ec2-provision.png) — Tạo Key Pair, Security Group (`22/80/443`), EC2 `t3.medium`, Elastic IP.
- [02-ec2-docker-caddy-deploy.png](evidence/02-ec2-docker-caddy-deploy.png) — Triển khai Docker Compose (`healthy`), tải model `isnet-general-use` & cấp SSL Let's Encrypt.
- [03-https-api-verification.png](evidence/03-https-api-verification.png) — Kiểm chứng live HTTPS `GET /health`, `POST /image/process` (2 lần) và lỗi `400`.
- [04-automated-tests-summary.png](evidence/04-automated-tests-summary.png) — Tổng hợp kết quả `tsc`, `jest` (6/6 suites, 36/36 tests) & `pytest` (20/20 tests).

---

## 3. Kết quả Kiểm thử Tự động (Automated Testing)

| Phân hệ | Lệnh kiểm tra | Trạng thái | Chi tiết | Ngày chạy |
| :--- | :--- | :---: | :--- | :--- |
| **Client Typecheck** | `cd client && npx tsc --noEmit` | **PASS** | `0` lỗi TypeScript (sau khi hoàn thiện tab Figma 5 nút, thu gọn `ColorPicker`, giữ metadata fallback) | 2026-12-24 |
| **Client Jest + Coverage** | `cd client && npm test -- --ci` | **PASS** | **6/6 suites, 36/36 tests pass** (6.41s) | 2026-12-24 |
| **Server Pytest** | `pytest -v` | **PASS** | **29/29 tests pass** (3.17s, Python 3.11.18) — bao gồm Gemini `thinkingConfig`, retry HTTP 400, khử halo/lấp lỗ nhỏ, bảo toàn áo trắng tương phản thấp & fallback giữ metadata | 2026-12-24 |

---

## 4. Ma trận Kiểm thử Thủ công (Manual QA Test Matrix)

> Trạng thái hợp lệ: `PASS`, `FAIL`, `BLOCKED`, `PENDING` (cập nhật khi chạy trực tiếp trên APK Android 13 của TV1).

### Nhóm A — Luồng MVP cốt lõi (không tài khoản)

| Test ID | Phân hệ | Kịch bản & Bước thực hiện | Dữ liệu đầu vào | Kết quả kỳ vọng | Kết quả thực tế | Trạng thái | Issue / PR | Thiết bị |
| :--- | :--- | :--- | :--- | :--- | :--- | :---: | :--- | :--- |
| **QA-01** | Khởi động | Mở app lần đầu trên máy sạch | APK `preview` mới cài | Vào thẳng tab **Hôm nay**, không hiển thị màn đăng nhập/đăng ký | _Chờ test APK_ | PENDING | - | Android 13 (API 33) |
| **QA-02** | Hồ sơ cục bộ | Đổi tên hiển thị, đóng hẳn app rồi mở lại | Tên `"Minh"` | Tên mới được giữ nguyên (lưu cục bộ trên máy) | _Chờ test APK_ | PENDING | - | Android 13 (API 33) |
| **QA-03** | Tủ đồ (Thêm) | Chọn ảnh áo → đợi tách nền → điền thông tin → Lưu | Ảnh áo phông rõ nét | Ảnh PNG trong suốt sạch nền, màu/loại được gợi ý đúng, có toast xác nhận lưu | _Chờ test APK_ | PENDING | - | Android 13 (API 33) |
| **QA-04** | Tủ đồ (Từ chối tách nền) | Chụp/chọn ảnh → chọn **Dùng ảnh gốc** (không tách nền) → Lưu | Ảnh quần jeans | Lưu thành công ảnh gốc, vẫn cho chọn màu chính/màu phụ/họa tiết | _Chờ test APK_ | PENDING | - | Android 13 (API 33) |
| **QA-05** | Tủ đồ (Chọn màu) | Thêm món và đổi màu chính trong `ColorPicker` thu gọn (UI đã bỏ chọn Họa tiết theo yêu cầu; DB/API vẫn tương thích trường `pattern`/`extra_colors`) | Áo sơ mi trắng / xanh đậm | Giao diện gọn 1 hàng màu, mở rộng đủ 26 màu khi chạm `Đổi màu ▾`, lưu bền vững sau restart | _Chờ test APK_ | PENDING | - | Android 13 (API 33) |
| **QA-06** | Tủ đồ (Sửa/Xóa) | Sửa tên/màu/độ lịch sự của món; sau đó xóa 1 món thử | Món vừa thêm | Thông tin cập nhật ngay; xóa xong món biến mất khỏi danh sách và không quay lại khi mở lại app | _Chờ test APK_ | PENDING | - | Android 13 (API 33) |
| **QA-07** | Gợi ý phối đồ | Vào tab **Phối đồ**, lần lượt chọn `Đi học`, `Đi làm`, `Đi chơi`, `Hẹn hò` | Tủ ≥ 6 món (áo/quần/giày) | Trả về tối đa 3 bộ phối trong < 3s, mỗi bộ có `reasons` giải thích rõ | _Chờ test APK_ | PENDING | - | Android 13 (API 33) |
| **QA-08** | Khóa / Đổi món | Mở chi tiết 1 bộ → Khóa áo → nhấn **Đổi** 2–3 lần | 1 áo bị khóa | Món đã khóa giữ nguyên, món khác thay đổi thành bộ mới chưa xem | _Chờ test APK_ | PENDING | - | Android 13 (API 33) |
| **QA-09** | Xác nhận mặc & Lịch sử | Nhấn **Xác nhận mặc** → mở tab **Lịch sử** và **Thống kê** | Bộ đồ hợp lệ | Xuất hiện đúng ngày hôm nay trong Lịch sử; `wear_count` tăng +1 | _Chờ test APK_ | PENDING | - | Android 13 (API 33) |
| **QA-10** | Sự kiện quan trọng | Tạo sự kiện mới (ngày, loại, ghi chú) → đóng mở app → nhấn **Lên đồ** | Sự kiện `"Phỏng vấn"` | Dữ liệu bền vững sau restart; gợi ý bộ đồ trang trọng phù hợp | _Chờ test APK_ | PENDING | - | Android 13 (API 33) |

### Nhóm B — Logic xử lý & Chất lượng AI

| Test ID | Phân hệ | Kịch bản & Bước thực hiện | Dữ liệu đầu vào | Kết quả kỳ vọng | Kết quả thực tế | Trạng thái | Issue / PR | Thiết bị |
| :--- | :--- | :--- | :--- | :--- | :--- | :---: | :--- | :--- |
| **QA-11** | Tách nền AI | Thử lần lượt áo tay dài, áo thun kem, quần dài, váy, giày (nền tương phản & nền sáng) | 7 ảnh seed + ảnh chụp thật | Không mất ống quần/tay áo, `keep_main_blobs` khử halo và lấp lỗ trống nhỏ | Đã kiểm chứng 7/7 ảnh `client/assets/seed` với `u2net` sạch 100% (`2.59s–5.09s`, khắc phục lỗi `isnet-general-use` cắt thủng tay áo trái `ao-thun-kem.png` & chậm gấp ~2.5x); chờ test thêm ảnh chụp thực tế trên APK | PENDING | - | AWS EC2 / Android 13 |
| **QA-12** | Logic màu (Đen) | Thêm áo màu **Đen**, vào Sửa và lưu lại → xem điểm phối đồ | Áo đen `#1A1D23` | Màu đen vẫn được tính là trung tính sau khi sửa (không lệch điểm màu) | _Chờ test APK_ | PENDING | - | Android 13 (API 33) |
| **QA-13** | Logic màu (Denim/Navy) | Phối quần jeans xanh đậm với áo đỏ/hồng/ô liu | Quần `navy`/`denim` + áo màu | Đánh giá độ hợp lý điểm số, không loại oan bộ phổ biến (ghi nhận nếu cần tinh chỉnh) | _Chờ test APK_ | PENDING | - | Android 13 (API 33) |
| **QA-14** | Thống kê `wear_count` | Xác nhận mặc 2 lần (hoặc cùng 1 ngày) → kiểm tra tab **Thống kê** | Tủ ≥ 4 món | `wear_count` cập nhật ngay ở UI (đã vá `wardrobeStore.ts`); ghi nhận nếu đếm lặp trong ngày | _Chờ test APK_ | PENDING | - | Android 13 (API 33) |
| **QA-15** | Từ chối ảnh không phải đồ | Upload ảnh không phải trang phục (hình tròn xanh lá, đồ ăn, mặt người...) với Gemini Vision | Ảnh không phải trang phục | Server trả `success: false, is_clothing: false` kèm thông báo thân thiện | Đã kiểm chứng live trên AWS EC2 (`3.75s`, `is_clothing: false`) + unit test `test_gemini_rejects_non_clothing` | PASS | - | AWS EC2 / Pytest |

### Nhóm C — Dữ liệu sai / thiếu & Bảo mật API

| Test ID | Phân hệ | Kịch bản & Bước thực hiện | Dữ liệu đầu vào | Kết quả kỳ vọng | Kết quả thực tế | Trạng thái | Issue / PR | Thiết bị |
| :--- | :--- | :--- | :--- | :--- | :--- | :---: | :--- | :--- |
| **QA-16** | Tủ đồ rỗng / thiếu loại | Xóa hết đồ hoặc chỉ thêm Áo → mở **Hôm nay** / **Phối đồ** | 0 món hoặc chỉ có Áo | Hiện empty state rõ ràng & nêu cụ thể danh mục còn thiếu (Quần/Váy/Giày) | _Chờ test APK_ | PENDING | - | Android 13 (API 33) |
| **QA-17** | API Validation | Gửi JSON sai cú pháp, thiếu `image_base64`, base64 hỏng, file rỗng, file `.txt`, file > 20MB | Payload lỗi | Server trả HTTP `400` kèm thông báo tiếng Việt, không crash `500` | Đã kiểm chứng tự động (`test_image_process.py`: 7/7 case pass) | PASS | - | Pytest |
| **QA-18** | Rate-limit IP | Gửi 21 request liên tiếp tới `POST /image/process` từ cùng 1 IP | 21 request trong 60s | Request 1–20 xử lý bình thường; request 21 bị chặn HTTP `429` | Đã kiểm chứng tự động (`test_rate_limit_blocks_after_20_requests` pass) | PASS | - | Pytest |
| **QA-19** | Kiểm tra Secrets | Quét repo đảm bảo không commit `.env`, `.pem`, token, key thật | `git ls-files` | Chỉ tồn tại `.env.example`, không có secret thật trong git | Chỉ track `.env.example`, không lộ `.env` hay key | PASS | - | Repo |

### Nhóm D — Lỗi mạng / API & Quyền thiết bị (Mobile-Specific)

| Test ID | Phân hệ | Kịch bản & Bước thực hiện | Dữ liệu đầu vào | Kết quả kỳ vọng | Kết quả thực tế | Trạng thái | Issue / PR | Thiết bị |
| :--- | :--- | :--- | :--- | :--- | :--- | :---: | :--- | :--- |
| **QA-20** | Offline phối đồ | Bật Chế độ máy bay → mở **Phối đồ** → Khóa/Đổi → Xác nhận mặc | Không có Internet | Mọi luồng local hoạt động bình thường < 3s, không crash | _Chờ test APK_ | PENDING | - | Android 13 (API 33) |
| **QA-21** | Offline / Server lỗi khi thêm đồ | Tắt mạng hoặc trỏ sai server → thêm ảnh món đồ | Ảnh hợp lệ | Hiện banner lỗi tách nền với nút **Dùng ảnh gốc** / **Thử lại** | _Chờ test APK_ | PENDING | - | Android 13 (API 33) |
| **QA-22** | Quyền Camera bị từ chối | Từ chối quyền Camera vĩnh viễn → bấm chụp ảnh | Quyền `DENIED` | Hiện hướng dẫn **Mở Cài đặt** và lối chọn từ Thư viện ảnh, không crash | _Chờ test APK_ | PENDING | - | Android 13 (API 33) |
| **QA-23** | Quyền GPS bị từ chối | Từ chối quyền Vị trí → mở tab **Hôm nay** | Quyền `DENIED` | Ẩn thẻ thời tiết (không hiện dữ liệu giả), gợi ý phối đồ vẫn chạy | _Chờ test APK_ | PENDING | - | Android 13 (API 33) |
| **QA-24** | Vận hành Backend độc lập | Tắt máy dev cá nhân hoàn toàn → gọi `https://18-140-163-157.sslip.io/health` và `/image/process` | Mạng ngoài (HTTPS, SSL verified) | Backend AWS EC2 vẫn phản hồi bình thường 24/7 qua HTTPS | `GET /health` → `200` (`u2net`, `gemini-3.5-flash-lite`, `gemini_enabled: true`); `POST /image/process` → `200` trên 7/7 ảnh seed (`2.59s–5.09s` server); JSON lỗi → `400` | PASS | - | AWS EC2 `t3.medium` |

### Nhóm E — Bằng chứng Smoke Test khi bàn giao

- [ ] File APK `preview` cài đặt sạch trên Android 13 (API Level 33) thành công.
- [ ] `https://<API_DOMAIN>/health` trả `{"ok": true, ...}` khi tắt máy dev cá nhân.
- [ ] Đã dán kết quả benchmark 15–20 ảnh thật vào `Docs/closy-handover/Docs/Benchmark.md`.
- [ ] Đã đính kèm ảnh chụp màn hình / log chạy test làm bằng chứng trong PR/release.

---

## 5. Khai báo sử dụng AI của Thành viên 2 (Mục 5.2 `description.pdf`)

| Thành phần | Công cụ AI & Mức độ | Đóng góp của AI | Đóng góp & Kiểm chứng của Sinh viên |
| :--- | :--- | :--- | :--- |
| Gia cố Backend/AI (`server/main.py`, `benchmark_process.py`, CI) | Antigravity (Gemini) — **L2** | Đề xuất chuyển `startup` sang `lifespan`, thêm `OLLAMA_ENABLED`/`OLLAMA_TIMEOUT`, bắt lỗi JSON `400`, cập nhật `_client_ip` sau proxy, sửa script benchmark và cache model CI | TV2 rà soát luồng nghiệp vụ, cấu hình env AWS, tự chạy kiểm chứng `pytest` và benchmark trên server thật |
| Sửa & mở rộng bộ test tự động (`server/tests/`) | Antigravity (Gemini) — **L2** | Sinh khung test mới cho API stateless (bỏ JWT/auth cũ), mock `rembg`/Ollama, test `rate_limit` và `keep_main_blobs` | TV2 chạy kiểm thử thực tế, đối chiếu kết quả coverage, bổ sung kịch bản edge case phát sinh khi QA |
| Sửa lỗi cập nhật `wear_count` (`wardrobeStore.ts`) & tích hợp `extraColors`/`pattern` (`server/main.py`, `endpoints.ts`, `ImageService.ts`) | Antigravity (Gemini) — **L1** | Khoanh vùng thiếu trường `wear_count`, `pattern`, `extra_colors` trong `loadItems`; nối `build_pattern_and_extras()` ở server và bổ sung kiểu còn thiếu trên client gây lỗi `tsc` trên `main` | TV2 kiểm tra bằng `tsc` (0 lỗi), `jest` (36/36 pass), `pytest` (20/20 pass) và test lại trên thiết bị thật |
| Gói triển khai AWS EC2 (`deploy/aws/`) | Antigravity (Gemini) — **L2** | Viết `docker-compose.prod.yml`, `Caddyfile`, `setup-ec2.sh` và `README.md` triển khai HTTPS cố định | TV2 tự tạo EC2/Elastic IP/Security Group, chạy deploy, kiểm tra `/health` và bàn giao URL cho TV1 |
| Tích hợp Gemini Vision, tinh chỉnh tách nền `u2net`, UI 5 tab theo Figma & nhận xét phối đồ tự nhiên | Antigravity (Gemini) — **L2** | Tích hợp `gemini-3.5-flash-lite` (`thinkingLevel=minimal`) chạy song song `rembg`, thêm retry tương phản & fallback giữ metadata, chuyển mặc định sang `u2net`, tối giản `ColorPicker`, khôi phục thanh 5 tab Figma (`+ Thêm món đồ` ở giữa, nút `Thống kê` trong `Lịch sử`) | TV2 thử nghiệm trực tiếp trên 7 ảnh seed và ảnh thực tế, so sánh `u2net` vs `isnet-general-use`, kiểm tra `pytest` (29/29), `tsc` (0 lỗi), `jest` (36/36) và deploy lại EC2 |
| Kiểm thử thủ công trên APK Android 13 & phân tích lỗi | Không dùng — **L0** | Không có | TV2 trực tiếp cài APK, thực hiện toàn bộ test case, chụp bằng chứng và log GitHub Issues |
