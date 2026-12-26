# Thông báo nhắc sự kiện (chưa code)

- `planned_events.remind_at` đã được điền (trước sự kiện 1 ngày), chưa nơi nào đọc.
- Dùng `expo-notifications` (chưa cài): đặt lịch 08:00 ngày `remind_at`, lưu `notification_id` bằng migration mới, hủy khi xóa sự kiện.
- Xin quyền khi lưu sự kiện đầu tiên; Android 13+ cần `POST_NOTIFICATIONS` và channel.
- Bấm thông báo thì mở `/events`. Cần build lại APK.
