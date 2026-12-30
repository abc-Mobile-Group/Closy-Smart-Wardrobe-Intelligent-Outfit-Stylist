# 06. Tình trạng và backlog

Đánh giá bằng đọc code ngày 26/12/2026. "Có code" không có nghĩa là đã test trên máy.

## Đã có code
Tủ đồ (thêm, xem, sửa, xóa), tách nền và nhận diện, gợi ý có lý do, khóa/đổi, xác nhận mặc (một bản ghi mỗi ngày), lịch sử, thống kê, sự kiện, thời tiết, monitoring.

## Chưa có
Sao lưu, màn Cài đặt/quyền riêng tư, lưu phong cách onboarding, học từ Like/Dislike, Capsule Basics.

## Backlog dev (chưa sửa trong code)

| ID | Ưu tiên | Vấn đề | Hướng sửa |
| :-- | :-: | :--- | :--- |
| B-06 | P2 | Banner "Đã lưu" hiện lại khi quay về Lịch sử | Xóa param `saved` |
| B-08 | P2 | Log telemetry tăng mãi | Xoay log |
| B-09 | P2 | Onboarding không có đường vào | Nối vào lần mở đầu |
| B-10 | P2 | Like, tim, nút lọc không có tác dụng thật | Làm hoặc bỏ |
| B-11 | P2 | AI trả kết quả đè lên nội dung người dùng đang sửa | Không ghi đè trường đã sửa |
| B-12 | P3 | Test trong `src/engine/__tests__/` không chạy trong CI | Chuyển hoặc xóa |
| B-13 | P3 | Code cũ: NestJS, `server/docker-compose.yml`, `skills/`, `COLOR_KEYWORD_RULES` | Dọn sau P0-11 |
| B-14 | P3 | `package.json` 1.0.0 lệch `app.json` 1.0.1 | Đồng bộ |

## Đã xử lý so với danh sách nợ cũ
Chống đếm lặp `wear_count`, cập nhật thống kê, nhắc đồ cũ đúng ngưỡng, resize theo cạnh dài 900 px, khớp màu theo từ nguyên, `lifespan`, dọn test auth.

## Đã sửa ngày 30/12/2026 (chưa thử trên máy thật)
B-01 đến B-05; khóa cho `/telemetry/summary` (một phần B-08); áo khoác làm lớp ngoài khi lạnh/mưa B-07; số ngày bỏ quên tính đúng múi giờ.
