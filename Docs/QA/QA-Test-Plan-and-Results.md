# Kiểm thử

## Tự động
| Phần | Đếm trong code (26/12, chưa chạy) | Lần chạy nhóm ghi (24/12) |
| :--- | :--- | :--- |
| Client Jest | 9 file, 51 test | 6 suite, 36 pass |
| Server pytest | 4 file, 32 test | 29 pass |

Số đã lệch, cần chạy lại và cập nhật. Server test gồm cả telemetry.

## Test tay (APK Android, P0-01)
Trạng thái: `PENDING`, `PASS`, `FAIL`, `BLOCKED`.

| ID | Kịch bản | Mong đợi | Trạng thái |
| :-- | :--- | :--- | :-: |
| QA-01 | Mở lần đầu | Vào tab Hôm nay | PENDING |
| QA-02 | Đổi tên, mở lại | Tên còn | PENDING |
| QA-03 | Thêm món có tách nền | Điền sẵn thuộc tính, có toast | PENDING |
| QA-04 | Dùng ảnh gốc | Lưu được | PENDING |
| QA-05 | Đổi màu | Lưu đúng màu | PENDING |
| QA-06 | Sửa, xóa món | Giữ đúng sau khi mở lại | PENDING |
| QA-07 | 4 bối cảnh | Tối đa 3 bộ kèm lý do, dưới 3 giây | PENDING |
| QA-08 | Khóa, đổi | Món khóa giữ nguyên | PENDING |
| QA-09 | Xác nhận mặc 2 lần cùng ngày | Một bản ghi, không đếm lặp | PENDING |
| QA-10 | Sự kiện | Còn sau khi mở lại, lên đồ được | PENDING |
| QA-11 | Tách nền 15–20 ảnh thật | Không mất ống quần, tay áo | PENDING |
| QA-12 | Sửa món sang Đen | Vẫn trung tính (dự kiến FAIL, B-05) | PENDING |
| QA-13 | Jeans navy + áo hồng/đỏ | Theo quyết định P0-07 | PENDING |
| QA-14 | Thêm áo sọc nhiều màu | Lưu họa tiết (dự kiến FAIL, B-01) | PENDING |
| QA-15 | Ảnh không phải đồ | Bị từ chối trên app | PENDING |
| QA-16 | Tủ thiếu danh mục | Nói rõ thiếu gì | PENDING |
| QA-20 | Chế độ máy bay | Phối, xác nhận được | PENDING |
| QA-21 | Server lỗi khi thêm món | Banner và dùng ảnh gốc | PENDING |
| QA-22 | Chặn camera | Mở Cài đặt hoặc thư viện | PENDING |
| QA-23 | Chặn vị trí | Ẩn thời tiết, vẫn phối | PENDING |

Kiểm tra đã ghi PASS ngày 24/12: API từ chối dữ liệu sai, giới hạn 429, AWS phản hồi khi tắt máy dev. Ảnh bằng chứng ở `evidence/`.
