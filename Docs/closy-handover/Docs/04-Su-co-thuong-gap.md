# 04. Sự cố thường gặp

Tìm triệu chứng ở cột trái. Phần lớn là lỗi **môi trường**, không phải lỗi code.

## Môi trường và cài đặt
| Triệu chứng | Nguyên nhân | Cách xử lý |
| :--- | :--- | :--- |
| `python: command not found` | Ubuntu chỉ có `python3` | Dùng `python3` |
| `pytest` báo `ModuleNotFoundError: No module named 'fastapi'` | Terminal mới chưa bật venv (prompt không có `(.venv)`) | `cd server && source .venv/bin/activate` |
| `pip install -r requirements.txt: file not found` | Đang đứng sai thư mục | `cd server` trước |
| `ConfigError: package.json path does not exist` | Chạy `npx expo` ở thư mục `server/` hoặc gốc | `cd client` rồi chạy lại |
| `npm install` cảnh báo vulnerabilities / `@parcel/watcher` | Cảnh báo của npm | Bỏ qua được |

## Server
| Triệu chứng | Nguyên nhân | Cách xử lý |
| :--- | :--- | :--- |
| `/image/process` trả 500, `Permission denied: '.../server/.models/models'` | Thư mục `server/.models` do Docker tạo, thuộc `root` | `sudo chown -R "$USER":"$USER" server/.models`, hoặc chạy với `REMBG_HOME="$HOME/.cache/rembg"` |
| `/image/process` 500 trong Docker, model không tải được | Compose mount `.models` **chỉ đọc** (`:ro`) | Tải model về `server/.models/` trước bằng cách chạy server ngoài Docker một lần |
| Đổi `REMBG_MODEL` mà vẫn 500 trong Docker | Model mới chưa có trong `server/.models/` (mount chỉ đọc) | Chạy server ngoài Docker một lần để tải model, rồi chạy lại Docker |
| Báo không có model / lỗi tên model | `rembg` quá cũ hoặc sai `REMBG_MODEL` | `pip install -U rembg`; hoặc đặt `REMBG_MODEL=u2net` |
| Tách nền mất một ống quần / tay áo | `keep_main_blobs` bỏ mảng nhỏ | Hạ ngưỡng `0.1` xuống `0.03` trong `server/main.py` |
| `ModuleNotFoundError: scipy` | Chưa cài lại thư viện sau khi cập nhật | `pip install -r requirements.txt`, hoặc `docker compose up -d --build api` |
| `onnxruntime` báo thiếu `libgomp.so` | Image build từ Dockerfile cũ | Dockerfile hiện tại đã cài `libgomp1`; chạy `docker compose up -d --build api` |
| Nhận diện loại đồ luôn là kết quả "đoán hình học" | Không kết nối được Ollama, hoặc Ollama nạp model quá 20 giây | Chạy Ollama, `ollama pull gemma4:e4b`; trong Docker/Linux đặt `OLLAMA_HOST=0.0.0.0` cho Ollama; thử lại lần hai khi model đã nạp |
| `429 Bạn thao tác quá nhanh` | Quá 20 yêu cầu `/image/process` trong 60 giây từ cùng một IP | Đợi 1 phút hoặc khởi động lại server. Qua tunnel mà mọi người dùng chung một IP thì hãy kiểm tra header `cf-connecting-ip` |
| Sửa `main.py` trong Docker mà không thấy đổi | Container chưa nạp lại | `docker compose restart api` |
| Sửa `.env` của server mà không thấy đổi | `restart` không nạp lại biến môi trường | `docker compose up -d --force-recreate api` |
| Docker báo cổng 8000 đã dùng | Stack cũ còn chạy | `docker compose down` hoặc `docker ps` rồi tắt container cũ |

## Client / Expo
| Triệu chứng | Nguyên nhân | Cách xử lý |
| :--- | :--- | :--- |
| App báo "Không kết nối được máy chủ" | `EXPO_PUBLIC_API_URL` sai, link tunnel đã chết, hoặc dùng `localhost` trên điện thoại | `curl <URL>/health`; lấy link mới; dùng IP LAN hoặc tunnel; chạy lại Metro với `-c` |
| "Chưa cấu hình EXPO_PUBLIC_API_URL" | `client/.env` thiếu hoặc chưa nạp | Kiểm tra `.env`, chạy lại `npx expo start -c` |
| Đổi `.env` mà app vẫn dùng giá trị cũ | Biến được nhúng lúc bundle | Tắt Metro, `npx expo start --dev-client -c`, Reload app |
| `Failed to connect to <IP>:8081` | Điện thoại không thấy Metro | `npx expo start --dev-client --tunnel -c`, hoặc phát hotspot |
| Báo thiếu native module (vd `expo-image-picker`) sau khi thêm thư viện | Bản build cũ chưa có module | `npm install`; nếu vẫn báo, **build lại development build** |
| Không thấy màn đăng nhập | Đã gỡ tài khoản, app vào thẳng tab Hôm nay | Đúng thiết kế, xem `DECISIONS.md` mục 1 |
| Đổi máy hoặc cài lại app mà mất tủ đồ | Dữ liệu chỉ nằm trên thiết bị, không có sao lưu | Chưa có cách khôi phục |
| Chạy web: ảnh hoặc dữ liệu lạ | Web lưu ảnh dạng data URL, SQLite web chưa kiểm chứng kỹ | Dùng web để xem giao diện; thử đầy đủ trên Android |
| Expo Router cảnh báo thiếu default export | File route rỗng | Mọi file trong `app/` phải `export default` một component |

## Test và CI
| Triệu chứng | Nguyên nhân | Cách xử lý |
| :--- | :--- | :--- |
| `tsc` báo thiếu `describe`/`expect` | Test cần import từ `@jest/globals` | Đầu file test: `import { describe, test, expect } from '@jest/globals';` |
| `tsc` báo không tìm thấy `AuthService`, `session`, `login` | Còn file hoặc import tới code tài khoản đã gỡ | Xóa import đó; các file đã xóa: `app/login.tsx`, `app/register.tsx`, `src/services/AuthService.ts`, `src/api/session.ts` |
| Jest báo "Your test suite must contain at least one test" | Jest quét nhầm file test cũ của nhóm | Giữ `jest.testMatch` trong `client/package.json` trỏ vào `__tests__/` |
| Test server import lỗi `jwt`, `google` hoặc `current_user_id` | Test cũ còn dùng code tài khoản | Xóa test auth/`/me`/`/outfit/suggest`; test `/image/process` bỏ header `Authorization` |
| `test_image_process` lỗi mạng / chậm trong CI | Tải model rembg lần đầu | Chạy lại, hoặc cache thư mục model trong workflow |