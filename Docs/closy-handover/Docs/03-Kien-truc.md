# 03. Kiến trúc

## 1. Bức tranh tổng thể

```mermaid
flowchart LR
  subgraph Phone["Điện thoại (Expo app)"]
    UI["Màn hình (expo-router)"] --> ST["Zustand stores"]
    ST --> SV["Services"]
    SV --> RP["Repositories"]
    RP --> DB[("SQLite closy.db")]
    RP --> FS[("Thư mục ảnh wardrobe/")]
    SV --> EN["Engine: ColorHarmony, suggest, swap"]
  end
  subgraph Server["AWS EC2 (Docker + Caddy HTTPS)"]
    API["FastAPI main.py"] --> RL["Giới hạn tốc độ theo IP"]
    API --> RB["rembg (u2net) + keep_main_blobs"]
    API --> KM["K-Means: 26 màu chuẩn"]
    API --> GM["Gemini Vision (gemini-3.5-flash-lite, song song)"]
    API -. "fallback" .-> OL["Ollama Gemma / Heuristic"]
  end
  SV -- "HTTPS" --> API
  CAD["Caddy 2 (Let's Encrypt)"] --- API
```

**Nguyên tắc:** phần lớn logic nằm ở **client**. Server **không có tài khoản, không có cơ sở dữ liệu**; chỉ làm một việc: xử lý ảnh.

| Dữ liệu | Nằm ở đâu | Gửi lên server? |
| :--- | :--- | :---: |
| Tủ đồ, lịch sử mặc, sự kiện | SQLite trên điện thoại | ❌ |
| Ảnh món đồ (đã tách nền) | Thư mục `wardrobe/` trên điện thoại | ❌ (chỉ gửi **một lần** để tách nền, server không lưu) |
| Việc tính gợi ý | Engine trên điện thoại | ❌ |
| Tên hiển thị (tùy chọn) | SecureStore (Android) / localStorage (web) | ❌ |
| Vị trí GPS | Dùng để hỏi thời tiết Open-Meteo, **không lưu** | Gửi tọa độ tới Open-Meteo |

Hệ quả của việc không có tài khoản: **không có sao lưu, đổi máy là mất tủ đồ**; gỡ app là mất dữ liệu.

## 2. Client (`client/`)

### Phân lớp (giữ đúng hướng gọi này)
```
UI (app/*.tsx)  →  Store (src/store)  →  Service (src/services)  →  Repository (src/repositories)  →  SQLite / file
                                     └→  Engine (src/engine, hàm thuần, có test)
```
Màn hình **không** gọi thẳng SQLite hay `fetch`. Hãy đi qua store hoặc service.

### Cấu trúc thư mục
| Đường dẫn | Việc |
| :--- | :--- |
| `app/_layout.tsx` | Gốc: mở DB, đọc hồ sơ cục bộ, hiện splash tới khi sẵn sàng, khai báo Stack |
| `app/index.tsx` | Chuyển thẳng tới `/(tabs)/today` |
| `app/(tabs)/_layout.tsx` | Thanh đáy 5 tab theo Figma: `today`, `wardrobe`, `add` (mở thẳng `/add-item`), `suggest`, `history` (`insights` mở qua nút **Thống kê** ở màn **Lịch sử**) |
| `app/*.tsx` | Các màn hình (xem bảng ở `01-Tong-quan.md`) |
| `src/api/client.ts` | `apiFetch`: timeout 15 giây, đổi lỗi mạng thành câu tiếng Việt dễ hiểu |
| `src/api/endpoints.ts` | Kiểu và hàm gọi endpoint (`healthApi`, `imageApi`) |
| `src/store/authStore.ts` | **Hồ sơ cục bộ** (tên hiển thị, mở/đóng hộp thoại hồ sơ). Giữ tên file cũ để các màn hình không phải sửa |
| `src/store/wardrobeStore.ts` | Danh sách món đồ, thêm/sửa/xóa |
| `src/services/ImageService.ts` | Nén cạnh dài tối đa `900 px` (không phóng to ảnh nhỏ, JPEG 88%), gọi `/image/process`, giữ metadata Gemini cả khi fallback về ảnh gốc |
| `src/services/WardrobeService.ts` | Lưu ảnh + ghi SQLite |
| `src/services/OutfitService.ts` | Gọi engine, chọn tối đa 3 bộ đa dạng |
| `src/services/HistoryService.ts` | Xác nhận mặc, cập nhật `last_worn` và `wear_count` |
| `src/services/InsightService.ts` | Thống kê, đồ ít dùng, tủ còn thiếu gì |
| `src/services/EventService.ts` | Sự kiện quan trọng |
| `src/services/WeatherService.ts` | GPS + Open-Meteo, cache 20 phút; trả `null` khi không có dữ liệu thật |
| `src/repositories/` | `ItemRepository` (SQL), `FileRepository` (ảnh) |
| `src/engine/` | `ColorHarmonyEngine.ts`, `suggest.ts`, `swap.ts` |
| `src/db/` | Mở DB và `migrations.ts` |
| `src/components/` | `InlineBanner`, `PermissionPrompt`, `Toast`, `OutfitSkeleton`, `ItemDetailModal`, `ProfileModal` |
| `src/constants/theme.ts` | Màu, khoảng cách, bo góc |
| `__tests__/` | Test Jest của engine và service |

### Các luồng quan trọng
- **Thêm món:** `add-item.tsx` → `ImageService.processClothingImage` (nén → `POST /image/process`) → màn hình điền sẵn thuộc tính → `wardrobeStore.addItem` → `WardrobeService.addItem` (lưu ảnh vào `wardrobe/`, ghi `items`). Server lỗi → giữ ảnh gốc và hiện banner "Chưa tách được nền" với các nút Dùng ảnh gốc / Thử lại / Chọn ảnh khác.
- **Gợi ý:** `today.tsx`/`suggest.tsx` → `OutfitService.getSuggestions` → `generateOutfitSuggestions` (engine) → `pickDiverse` (tối đa 3 bộ).
- **Điều chỉnh:** `outfit-detail.tsx` → `swap.ts` (`swapOutfit`) giữ món khóa, ưu tiên bộ chưa xem.
- **Xác nhận mặc:** `HistoryService.confirmWear` ghi `history` và cập nhật các món trong **một transaction**.

## 3. Cơ sở dữ liệu trên điện thoại (SQLite `closy.db`)

Phiên bản lưu ở `PRAGMA user_version`. File: `client/src/db/migrations.ts`.

| Bảng | Từ | Cột chính |
| :--- | :-: | :--- |
| `items` | v1, v2 | `id`, `name`, `category` (`Áo`/`Quần`/`Váy`/`Đầm`/`Giày`), `image_path`, `color_h/s/l`, `color_hex`, `color_name`, `formality` (1/3/5), `contexts` (chuỗi `"Đi học,Đi làm"`), `last_worn`, `wear_count`, `created_at` |
| `history` | v3 | `id`, `worn_date` (`YYYY-MM-DD`), `context`, `item_ids` (`"1,2,3"`), `created_at` |
| `planned_events` | v4 | `id`, `date`, `type`, `note`, `context`, `remind_at` (chưa dùng), `created_at` |

Không có cột `user_id`: mỗi cài đặt app là một "người dùng".

**Quy tắc vàng:** chỉ **thêm** phần tử mới vào cuối mảng `MIGRATIONS`. Tuyệt đối không sửa phần tử cũ (máy đã chạy rồi sẽ không chạy lại).

## 4. Engine gợi ý (`client/src/engine/suggest.ts`)

Hàm thuần, không gọi mạng, có test ở `client/__tests__/`.

```
Tổng = 50 + Điểm bối cảnh (từng món) + Màu×10 + Đồng bộ + Thời tiết + Tái sử dụng
```

| Thành phần | Quy tắc |
| :--- | :--- |
| **Màu** (`ColorHarmonyEngine`) | Có màu trung tính (`S<15` hoặc `L<15` hoặc `L>88`) hoặc cùng tông (lệch H<35°): **+3**; tương phản (150–210°): **+2**; còn lại **−2** (xung đột). Bộ xung đột bị loại nếu còn bộ khác |
| **Bối cảnh** (`calculateItemContextScore`) | +45 nếu món gắn nhãn đúng bối cảnh; −25 nếu gắn nhãn khác; từ khóa trong tên (vd `sơ mi` cho đi làm); **trừ 8 điểm mỗi bậc** lệch so với mức mong muốn |
| **Mức mong muốn** (`targetFormality`) | Đi học 2, Đi chơi 2, Đi làm 3, Hẹn hò 3, Sự kiện 5 |
| **Đồng bộ** | Trừ **5 điểm mỗi bậc** chênh độ lịch sự giữa áo và quần |
| **Thời tiết** | Lạnh/mưa ưu tiên đồ ấm, dài; nóng ưu tiên đồ thoáng, màu sáng. Không có thời tiết thật thì dùng thời tiết "trung tính" 26°C (không hiển thị) |
| **Tái sử dụng** | **+10** nếu có món ≥ 14 ngày chưa mặc, **chỉ khi** bộ đã đạt (điểm màu ≥ 2) |

- Đầm đi **một mình** (chỉ thêm giày), không kèm áo/quần.
- Giày chọn theo độ hợp màu với quần (hoặc đầm).
- Mỗi bộ có `reasons[]` hiển thị cho người dùng.
- Các con số trên là **giá trị khởi đầu**, chưa hiệu chỉnh bằng dữ liệu thật. Muốn chỉnh: sửa trong `suggest.ts` và cập nhật test.
- Chấm điểm vẫn dựa một phần vào **chuỗi trong tên món** ("khoác", "thun", "jeans"...). Tên món đặt lạ thì điểm có thể lệch.

## 5. Server (`server/`)

| File | Việc |
| :--- | :--- |
| `main.py` | Toàn bộ API (health + xử lý ảnh: tách nền, dọn mảnh vụn `keep_main_blobs`, giới hạn tốc độ) |
| `color_extractor.py` | K-Means lấy màu chủ đạo, lọc màu sắc tố tách biệt màu trung tính (tránh nhầm xanh đậm thành đen), ghép với bảng 26 màu chuẩn |
| `requirements.txt`, `requirements-dev.txt` | Thư viện chạy / test |
| `tests/` | pytest |
| `scripts/benchmark_process.py` | Đo thời gian tách nền |

### Endpoint

| Endpoint | Việc |
| :--- | :--- |
| `GET /health` | Kiểm tra sống |
| `POST /image/process` | Nhận ảnh (JSON `image_base64` hoặc multipart `file`), trả ảnh đã tách nền (data URL), màu, danh mục, tên, độ lịch sự, dịp. Ảnh không phải trang phục → `success:false`, `is_clothing:false`. Giới hạn 20 yêu cầu/phút/IP, vượt thì 429 |

Các endpoint cũ `/auth/*`, `/me`, `/outfit/suggest` đã bị gỡ.

### Bảo mật hiện có
- **Không có xác thực.** Ai biết link tunnel đều gọi được `/image/process` (tốn CPU/RAM của laptop). Biện pháp duy nhất là giới hạn tốc độ theo IP (`cf-connecting-ip` khi qua Cloudflare), lưu trong bộ nhớ, mất khi khởi động lại, chỉ đúng với một tiến trình. Đủ cho demo; nếu mở rộng thì cần thêm cơ chế khác.
- Giới hạn ảnh: 20 MB, tối đa 40 triệu điểm ảnh (chống decompression bomb).
- CORS: theo `ALLOWED_ORIGINS`, mặc định `*`.
- Ảnh xử lý hoàn toàn trong RAM, không ghi ra đĩa.
- Không có bí mật nào trong client: `EXPO_PUBLIC_API_URL` chỉ là địa chỉ.

## 6. "Muốn đổi X thì sửa ở đâu?"

| Muốn... | Sửa |
| :--- | :--- |
| Đổi ngưỡng/trọng số gợi ý | `client/src/engine/suggest.ts` + test `client/__tests__/suggest.test.ts` |
| Đổi cách chấm màu | `client/src/engine/ColorHarmonyEngine.ts` |
| Đổi luật Khóa/Đổi | `client/src/engine/swap.ts` |
| Thêm cột vào món đồ | Migration mới + `types/item.ts` + `ItemRepository.ts` |
| Đổi màu chủ đạo, font, bo góc | `client/src/constants/theme.ts` |
| Đổi danh sách màu của app | `COLOR_PALETTE` trong `add-item.tsx`, `ItemDetailModal.tsx`, `server/color_extractor.py` và `COLOR_KEYWORD_RULES` trong `server/main.py` (**4 chỗ phải khớp nhau**) |
| Đổi prompt nhận diện bằng AI | `classify_clothing_with_ollama` trong `server/main.py` |
| Đổi model tách nền | Biến `REMBG_MODEL` trong `server/.env` (xem file 02, mục 4) |
| Chỉnh độ gắt khi bỏ mảnh vụn | Ngưỡng `0.1` trong `keep_main_blobs` (`server/main.py`); hạ xuống nếu mất ống quần/tay áo |
| Đổi ngưỡng "ít dùng / cho đi" | Đầu file `client/src/services/InsightService.ts` |
| Đổi mức giới hạn tốc độ | Tham số `limit`, `window` của `rate_limit` trong `server/main.py` |