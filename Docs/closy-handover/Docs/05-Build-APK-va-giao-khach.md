# 05. Build APK và giao khách

> Dùng khi cần cho người khác cài app thử. Không còn bước cấu hình Google Cloud vì app không có đăng nhập.

## 1. Các profile build (`client/eas.json`)

| Profile | Ra file | Dùng để |
| :--- | :--- | :--- |
| `development` | APK (có dev client) | Phát triển, chạy với `expo start --dev-client` |
| `preview` | APK | **Giao khách / demo độc lập** (không cần `expo start`) |
| `production` | AAB (app bundle) | Đưa lên cửa hàng |

Chạy `eas` trong thư mục `client/` (file `app.json`/`eas.json` ở gốc repo là bản lệch, xem README gốc).

## 2. Chuẩn bị biến môi trường cho bản build

Bản build trên EAS **không đọc** `client/.env` của máy bạn. Đặt biến bằng EAS (không commit):
```bash
cd client
eas env:create --name EXPO_PUBLIC_API_URL --value https://api.example.com --environment preview
```
`EXPO_PUBLIC_API_URL` bị **nhúng cứng** vào APK lúc build. Link đổi thì app đã cài sẽ gọi sai.

## 3. Link server cố định (bắt buộc trước khi giao khách)

Link `trycloudflare` miễn phí đổi mỗi lần chạy lại. Dùng **Cloudflare Tunnel có tên** (cần một domain):

1. Cloudflare Zero Trust → Networks → Tunnels → tạo tunnel, trỏ hostname (vd `api.example.com`) tới `http://api:8000`, copy token.
2. Thêm vào `server/.env`: `TUNNEL_TOKEN=...`
3. Sửa service `tunnel` trong `docker-compose.yml` (gốc):
```yaml
  tunnel:
    image: cloudflare/cloudflared:latest
    command: tunnel --no-autoupdate run
    environment:
      - TUNNEL_TOKEN=${TUNNEL_TOKEN}
    depends_on: [api]
    restart: unless-stopped
```
Hoặc dùng Tailscale Funnel, hoặc đưa server lên một host. Laptop làm server thì phải **cắm sạc, tắt sleep** và báo khung giờ server online.

Vì server không có xác thực, **link công khai nghĩa là ai biết link cũng dùng được máy tách nền của bạn**. Đừng đăng link lên nơi công khai; giới hạn tốc độ chỉ chống spam nhẹ.

## 4. Build và cài

```bash
cd client
eas build -p android --profile preview      # ra APK, tải từ link EAS
```
Cài trên điện thoại:
1. Chép `.apk` vào máy (hoặc mở link EAS trên điện thoại).
2. Cho phép "Cài ứng dụng từ nguồn không xác định" cho trình duyệt/trình quản lý tệp.
3. Mở file → Cài đặt → Mở Closy.

Bản release **bắt buộc HTTPS** để gọi server (HTTP thường bị chặn mặc định).

## 5. Checklist trước khi giao (làm trên máy sạch)

- [ ] Cài APK thành công, mở app vào thẳng tab Hôm nay
- [ ] Đổi tên hiển thị ở hộp thoại Hồ sơ; tắt mở app vẫn còn
- [ ] Thêm 1 món (chọn ảnh → Lưu) trong ≤ 4 chạm
- [ ] Xem, sửa, xóa món; tắt mở app dữ liệu còn
- [ ] Phối đồ, khóa/đổi món, xác nhận mặc, xem Lịch sử
- [ ] Tắt server: vẫn phối đồ được; thêm món vẫn lưu được (ảnh gốc, có banner thông báo)
- [ ] Server online đúng khung giờ đã báo khách
- [ ] Đã ghi số liệu tách nền vào `Benchmark.md`
- [ ] Đã nói rõ với khách: dữ liệu chỉ nằm trên máy, đổi máy là mất

## 6. Các việc **chưa được kiểm chứng** (cần người có thiết bị làm)
Bản build `preview` trên máy sạch, thời gian tách nền thực tế, và việc chạy bằng Expo Go sau khi bỏ Google Sign-In. Làm xong thì đánh dấu lại ở file 06.