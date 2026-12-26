# 04. Sự cố thường gặp

| Triệu chứng | Cách xử lý |
| :--- | :--- |
| `No module named 'fastapi'` | Bật lại venv trong `server/` |
| `Permission denied ... .models` | `sudo chown -R "$USER":"$USER" server/.models` |
| Model không tải được trong Docker | Mount chỉ đọc: tải model ngoài Docker trước |
| Mất ống quần, tay áo | Hạ ngưỡng `0.08` trong `keep_main_blobs` |
| Lỗi 429 | Đợi 1 phút. Telemetry cũng đang tính vào giới hạn (B-02) |
| "Không kết nối được máy chủ" | Kiểm tra `curl <URL>/health`; không dùng `localhost` trên điện thoại |
| Đổi `.env` client không có tác dụng | `npx expo start -c` |
| Đổi `.env` server không có tác dụng | `docker compose up -d --force-recreate api` |
| Điện thoại không thấy Metro | `npx expo start --tunnel -c` |
| Trên web, nút xóa không phản hồi | Nghi do `Alert.alert` trên web (chưa kiểm chứng) |
| Cài lại app thì mất tủ đồ | Đúng hiện trạng, chưa có sao lưu |
