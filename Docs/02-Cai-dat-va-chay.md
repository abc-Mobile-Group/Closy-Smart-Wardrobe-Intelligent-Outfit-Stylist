# 02. Cài đặt và chạy

Cần Node 20+, Python 3.11+. Docker, Ollama, Gemini key là tùy chọn.

## Server
```bash
cd server
python3 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt -r requirements-dev.txt
cp .env.example .env
uvicorn main:app --reload --port 8000      # thêm --host 0.0.0.0 để điện thoại gọi được
curl http://localhost:8000/health
```

| Biến | Mặc định trong code |
| :--- | :--- |
| `GEMINI_API_KEY` | rỗng (tắt Gemini) |
| `GEMINI_MODEL` / `GEMINI_TIMEOUT` | `gemini-3.5-flash-lite` / 12 giây |
| `REMBG_MODEL` | `u2net` |
| `OLLAMA_ENABLED` | `true` |
| `OLLAMA_HOST` / `OLLAMA_MODEL` | `http://host.docker.internal:11434` / `gemma4:e4b` |
| `OLLAMA_TIMEOUT` | 10 giây |
| `ALLOWED_ORIGINS` | `*` |
| `TRUST_CF_CONNECTING_IP` | `false` (bật khi chạy sau Cloudflare tunnel) |
| `TELEMETRY_SUMMARY_KEY` | rỗng (summary luôn trả 401) |
| `TELEMETRY_LOG_PATH` | `server/.telemetry.jsonl` |

Thứ tự nhận diện: Gemini → Ollama → đoán theo hình dạng.
Chạy Ollama ngoài Docker thì đặt `OLLAMA_HOST=http://localhost:11434`.

## Docker (kèm tunnel)
```bash
docker compose up --build -d api tunnel    # chạy ở gốc repo
docker compose logs tunnel | grep trycloudflare
```
Link đổi mỗi lần chạy lại. Compose mount `server/.models` chỉ đọc, nên tải model trước bằng cách chạy server ngoài Docker một lần.

## Client
```bash
cd client
cp .env.example .env     # EXPO_PUBLIC_API_URL, không có khoảng trắng hay "/" cuối
npm ci
npm run web              # hoặc npm start / npx expo start --dev-client -c
```
Điện thoại không gọi được `localhost` của laptop. Biến `EXPO_PUBLIC_*` được nhúng vào app, không đặt bí mật.

## Test
```bash
cd client && npx tsc --noEmit && npm test
cd server && pytest -q
```
