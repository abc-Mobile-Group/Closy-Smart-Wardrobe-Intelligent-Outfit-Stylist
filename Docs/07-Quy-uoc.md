# 07. Quy ước

- Trước PR: chạy test client và server (xem file 02).
- Luồng gọi: Màn hình → Store → Service → Repository. Màn hình không gọi SQLite hay `fetch`.
- Thêm cột: migration mới, `types/item.ts`, repository. SQL dùng tham số `?`.
- Endpoint tốn tài nguyên phải có rate limit và test. Không trả dữ liệu riêng tư vì server không xác thực.
- Đổi trọng số engine thì sửa test và file 03.
- Giao diện tiếng Việt, tên biến tiếng Anh, màu lấy từ `constants/theme.ts`.
- Không commit `.env`, model, APK, khóa. Lỡ commit khóa thì đổi khóa.
- Nhánh `feature/...`, `fix/...`; PR nhỏ, có người review.
