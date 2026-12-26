# 05. Build APK và giao khách

Server: `https://18-140-163-157.sslip.io` (cũng là mặc định trong `src/api/client.ts`).

## Cách 1: GitHub Actions
`.github/workflows/build-android-apk.yml`: chạy tay, hoặc push tag `v*` để tạo Release.
- Biến `EXPO_PUBLIC_API_URL` (repository variable, tùy chọn), secret `EXPO_PUBLIC_SENTRY_DSN`.
- Khóa ký release: **chưa cấu hình** (P0-04).

## Cách 2: EAS
```bash
cd client
eas env:create --name EXPO_PUBLIC_API_URL --value https://18-140-163-157.sslip.io --environment preview
eas build -p android --profile preview
```
Chạy trong `client/`; `app.json` và `eas.json` ở gốc thuộc project EAS khác.

## Trước khi giao
- [ ] Tăng `version` và `versionCode` trong `client/app.json` (hiện 1.0.1 / 2)
- [ ] `/health` trả `ok`
- [ ] Cài trên máy sạch, chạy nhóm A trong bảng QA
- [ ] Báo khách: đổi máy là mất dữ liệu

Deploy server: `deploy/aws/README.md`.
