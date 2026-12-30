# Thông báo nhắc sự kiện

- Local notification bằng `expo-notifications`: 08:00 hôm trước sự kiện, lỡ giờ thì 07:00 đúng ngày (`utils/eventReminder.ts`, `services/NotificationService.ts`).
- Lưu `notification_id` (migration v6), hủy khi đổi bộ hoặc xóa sự kiện.
- Chuông ở màn Hôm nay: số đỏ = sự kiện hôm nay và ngày mai.
- Chưa kiểm chứng trên máy thật.
