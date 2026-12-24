# Deploy Closy Backend/AI lên AWS EC2 (HTTPS cố định miễn phí)

> Hướng dẫn này giúp chạy backend `FastAPI + rembg (u2net) + K-Means + Gemini Vision` (và tùy chọn `Ollama Gemma 4`) **24/7, độc lập hoàn toàn với máy dev cá nhân**, có **HTTPS tự động qua Caddy** mà **không cần mua domain riêng** (dùng `sslip.io` hoặc `duckdns.org`).

## 1. Chọn cấu hình EC2

| Chế độ | Instance gợi ý | RAM / Disk | Phù hợp khi |
| :--- | :--- | :--- | :--- |
| **Tiết kiệm (khuyến nghị)** | `t3.medium` (hoặc `t3.small` kèm swap 2GB) | 2–4 GB RAM / 20–30 GB gp3 | Chạy `rembg (u2net)` + `K-Means (26 màu)` + **Gemini Vision (`gemini-3.5-flash-lite`)** chạy song song (`OLLAMA_ENABLED=false`, ~2.6–5s/ảnh không cần GPU) |
| **Bật thêm Ollama Gemma 4** | `t3.xlarge` (CPU) hoặc `g4dn.xlarge` (GPU) | ≥ 16 GB RAM / 50 GB gp3 | Muốn chạy luôn `gemma4:e4b` trên EC2 (`--profile ollama`, `OLLAMA_ENABLED=true`) |

> Lưu ý: Backend hiện là **stateless** (không còn SQLite/JWT/Auth), nên không cần RDS hay EBS backup phức tạp.
> Endpoint production hiện đang chạy mẫu: **`https://18-140-163-157.sslip.io`**.

## 2. Tạo EC2 & Mở mạng trên AWS Console

1. Region gợi ý: `ap-southeast-1` (Singapore — gần Việt Nam, độ trễ thấp).
2. AMI: **Ubuntu Server 24.04 LTS** (64-bit x86).
3. Storage: `25–30 GB gp3` (đủ chứa Docker image và model `rembg`).
4. **Elastic IP:** Tạo 1 Elastic IP và gắn vào instance để IP **không đổi** nếu reboot.
5. **Security Group (Inbound rules):**
   - `SSH` (TCP `22`): chỉ từ IP của bạn (hoặc tạm `0.0.0.0/0` lúc setup rồi khóa lại).
   - `HTTP` (TCP `80`): `0.0.0.0/0` (Caddy dùng xác thực Let's Encrypt).
   - `HTTPS` (TCP `443`): `0.0.0.0/0`.
   - **Không** mở port `8000` hay `11434` ra ngoài internet.

## 3. Triển khai chỉ với 1 lệnh

SSH vào EC2:

```bash
ssh -i closy-key.pem ubuntu@<ELASTIC_IP>
```

Clone repo và chạy script tự động:

```bash
git clone https://github.com/abc-Mobile-Group/Closy-Smart-Wardrobe-Intelligent-Outfit-Stylist.git
cd Closy-Smart-Wardrobe-Intelligent-Outfit-Stylist
bash deploy/aws/setup-ec2.sh
```

Script sẽ tự động:
1. Tạo swap `2GB` nếu máy < 3.5GB RAM (tránh OOM với `isnet-general-use`).
2. Cài Docker + Docker Compose plugin.
3. Tạo `deploy/aws/.env` và tự đặt `API_DOMAIN=<ip-gach-ngang>.sslip.io`.
4. Build image `server/` và khởi động `api` + `caddy` HTTPS.
5. Kiểm tra `https://<API_DOMAIN>/health`.

> Cấu hình **Gemini Vision API** (khuyến nghị để nhận diện tên, danh mục, màu sắc, độ lịch sự, dịp mặc và từ chối ảnh không phải trang phục):
> 1. Thêm vào `deploy/aws/.env` (tuyệt đối **không commit** `.env`):
>    ```env
>    REMBG_MODEL=u2net
>    GEMINI_API_KEY=<key-tu-google-ai-studio>
>    GEMINI_MODEL=gemini-3.5-flash-lite
>    GEMINI_TIMEOUT=12
>    ```
> 2. Khởi động lại container API:
>    ```bash
>    docker compose -f deploy/aws/docker-compose.prod.yml up -d --build api
>    ```
>
> Nếu muốn **bật thêm Ollama** (chỉ trên EC2 RAM ≥ 16GB / GPU):
> 1. Sửa `OLLAMA_ENABLED=true` trong `deploy/aws/.env`.
> 2. Chạy:
>    ```bash
>    docker compose -f deploy/aws/docker-compose.prod.yml --profile ollama up -d --build
>    docker exec -it $(docker ps -qf name=ollama) ollama pull gemma4:e4b
>    ```

## 4. Kiểm tra sau khi deploy & bàn giao cho TV1

```bash
# Kiểm tra sức khỏe API
curl https://<API_DOMAIN>/health

# Chạy benchmark thời gian tách nền (15–20 ảnh thật)
python3 server/scripts/benchmark_process.py --url https://<API_DOMAIN> --dir ./sample_photos --delay 3.2
```

Sau khi `https://<API_DOMAIN>/health` trả `{"ok": true, ...}`:
- Gửi **`https://<API_DOMAIN>`** cho **Thành viên 1** để cấu hình biến môi trường khi build APK:
  ```bash
  cd client
  eas env:create --name EXPO_PUBLIC_API_URL --value https://<API_DOMAIN> --environment preview
  ```
- **Lưu ý bảo mật:** Không bao giờ commit file `deploy/aws/.env` hay file `.pem` vào Git.

## 5. Vận hành & cập nhật code

```bash
cd Closy-Smart-Wardrobe-Intelligent-Outfit-Stylist
git pull
docker compose -f deploy/aws/docker-compose.prod.yml up -d --build
docker compose -f deploy/aws/docker-compose.prod.yml logs -f --tail=50
```
