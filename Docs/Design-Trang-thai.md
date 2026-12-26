# Trạng thái tương tác và lỗi

**Nguyên tắc:** phối đồ không phụ thuộc mạng; không mất dữ liệu; mọi lỗi có lối ra; không hiện lỗi kỹ thuật; chỉ xin quyền khi cần.

| Tình huống | Hành vi trong code | Còn thiếu so với thiết kế |
| :--- | :--- | :--- |
| Đang tách nền | Spinner, nút "Hủy, dùng ảnh gốc"; nút Lưu bị khóa | Cho sửa và lưu ngay, thông báo khi chờ lâu |
| Tách nền lỗi | Banner: dùng ảnh gốc, thử lại, chọn ảnh khác | "Tách nền lại" ở chi tiết món |
| Đang phối | Sau 300 ms: skeleton (Hôm nay), spinner (Phối đồ) | — |
| Tủ trống, thiếu danh mục | Nói rõ thiếu gì, mở thêm món chọn sẵn loại | — |
| Không quyền vị trí | Ẩn thời tiết, có chip bật lại | — |
| Offline | Phối đồ vẫn chạy | Banner offline |
| Quyền camera bị chặn | Mở Cài đặt hoặc chọn từ thư viện | — |
| Lưu món xong | Toast | Làm nổi món mới |
| Xóa món | Hỏi xác nhận | Hoàn tác |
| Lỗi lưu lịch sử | Chỉ ghi log | Thông báo cho người dùng |
| Crash | ErrorBoundary, nút Thử lại | — |
