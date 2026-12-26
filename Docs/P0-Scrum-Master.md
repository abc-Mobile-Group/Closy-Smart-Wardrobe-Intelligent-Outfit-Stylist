# P0: việc cần Scrum Master

Đây là các việc dev không tự chốt được vì cần quyết định, quyền truy cập hoặc thiết bị.

| ID | Việc | Vì sao dev không tự làm được | Xong khi |
| :-- | :--- | :--- | :--- |
| P0-01 | Test tay trên Android thật (bảng QA) | Cần thiết bị và người test. 20 case còn `PENDING` | Mỗi case có PASS/FAIL và bằng chứng |
| P0-02 | Chốt câu chữ riêng tư | App ghi "không chia sẻ ảnh", nhưng ảnh được gửi lên server và có thể sang Google Gemini; tọa độ gửi tới Open-Meteo | Có câu chữ được duyệt, giao dev sửa UI |
| P0-03 | Xác nhận đề bài có bắt buộc đăng nhập không | Bản đầu yêu cầu Gmail, hiện đã gỡ tài khoản | Có xác nhận của giảng viên/khách |
| P0-04 | Khóa ký APK release | Workflow không cấu hình keystore; mẫu Expo mặc định ký bản release bằng khóa debug (cần kiểm tra trên bản build) | Có keystore, người giữ, secrets trên GitHub |
| P0-05 | Chủ sở hữu hạ tầng | Cần quyền AWS, Gemini key, Sentry; phải biết ai trả phí và server bật đến khi nào | Có tên người phụ trách và lịch bật/tắt |
| P0-06 | Kiểm tra `.env` có bị git theo dõi | Cần repo thật: `git ls-files "*.env"` | Không còn `.env` nào được track; nếu từng lộ khóa thì đổi khóa |
| P0-07 | Luật màu cho jeans/navy | Navy đi với hồng, đỏ, ô liu đang bị coi là xung đột và bị loại. Đây là quyết định sản phẩm | Chốt: navy/denim có là trung tính không |
| P0-08 | Cam kết "Android 13+" | `app.json` không đặt `minSdkVersion`, máy cũ hơn vẫn có thể cài | Chốt: chặn cài, hoặc ghi là "đã test trên 13" |
| P0-09 | User testing ít nhất 5 người | Cần tuyển người | Có báo cáo và số từ `/telemetry/summary` |
| P0-10 | Khai báo AI và đồng bộ Wiki | Wiki không nằm trong phần code được gửi. Lần viết lại Docs này cũng dùng AI, cần khai | `AI_ASSISTANCE.md` và Wiki được cập nhật |
| P0-11 | Cho phép xóa code cũ | NestJS ở gốc có thể là bài đã nộp; `Update by version/` chưa rõ nội dung | Chốt giữ, chuyển hay xóa |
