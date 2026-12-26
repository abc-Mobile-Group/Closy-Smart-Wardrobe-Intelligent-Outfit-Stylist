# 06. Tình trạng và backlog

Đánh giá bằng đọc code ngày 26/12/2026. "Có code" không có nghĩa là đã test trên máy.

## Đã có code
Tủ đồ (thêm, xem, sửa, xóa), tách nền và nhận diện, gợi ý có lý do, khóa/đổi, xác nhận mặc (một bản ghi mỗi ngày), lịch sử, thống kê, sự kiện, thời tiết, monitoring.

## Chưa có
Sao lưu, thông báo nhắc sự kiện, màn Cài đặt/quyền riêng tư, lưu phong cách onboarding, học từ Like/Dislike, Capsule Basics.

## Backlog dev (chưa sửa trong code)

| ID | Ưu tiên | Vấn đề | Hướng sửa |
| :-- | :-: | :--- | :--- |
| B-01 | P1 | `add-item.tsx` luôn lưu `pattern: 'solid'`, `extra_colors: []`, bỏ kết quả AI | Giữ trong state và lưu |
| B-02 | P1 | Telemetry và xử lý ảnh chung bộ đếm rate limit | Tách khóa theo loại |
| B-03 | P1 | Server tin header `cf-connecting-ip`, giả được khi chạy sau Caddy | Chỉ tin khi sau Cloudflare |
| B-04 | P1 | Từ khóa `âu` khớp cả "nâu" | Khớp nguyên từ |
| B-05 | P1 | `ItemDetailModal` có 11 màu, 3 mức lịch sự; chọn "Đen" `#1E293B` thành không trung tính | Dùng chung palette và picker |
| B-06 | P2 | Banner "Đã lưu" hiện lại khi quay về Lịch sử | Xóa param `saved` |
| B-07 | P2 | `swap.ts` có thể đưa áo khoác vào vị trí áo | Dùng `isTop` |
| B-08 | P2 | `/telemetry/summary` công khai, log tăng mãi | Thêm khóa và xoay log |
| B-09 | P2 | Onboarding không có đường vào | Nối vào lần mở đầu |
| B-10 | P2 | Like, tim, nút lọc không có tác dụng thật | Làm hoặc bỏ |
| B-11 | P2 | AI trả kết quả đè lên nội dung người dùng đang sửa | Không ghi đè trường đã sửa |
| B-12 | P3 | Test trong `src/engine/__tests__/` không chạy trong CI | Chuyển hoặc xóa |
| B-13 | P3 | Code cũ: NestJS, `server/docker-compose.yml`, `skills/`, `COLOR_KEYWORD_RULES` | Dọn sau P0-11 |
| B-14 | P3 | `package.json` 1.0.0 lệch `app.json` 1.0.1 | Đồng bộ |

## Đã xử lý so với danh sách nợ cũ
Chống đếm lặp `wear_count`, cập nhật thống kê, nhắc đồ cũ đúng ngưỡng, resize theo cạnh dài 900 px, khớp màu theo từ nguyên, `lifespan`, dọn test auth.
