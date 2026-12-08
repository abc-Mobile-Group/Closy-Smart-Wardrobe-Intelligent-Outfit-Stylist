# Các quyết định kiến trúc (đang hiệu lực)

> Bản trước (`Archive/Backlog-v2.md`) ghi quyết định ban đầu. Bảng dưới là **trạng thái hiện tại**: cái nào giữ nguyên, cái nào đã đổi và vì sao.

| # | Quyết định | Hiện tại | Lý do |
| :-: | :--- | :--- | :--- |
| 1 | Xác thực và tài khoản | **Không có tài khoản, dùng khách 100%** *(đổi so với bản đầu: bắt buộc Gmail, rồi thêm email + mật khẩu)* | Tủ đồ, lịch sử và gợi ý đều nằm trên máy và không dùng tài khoản; tài khoản chỉ để chặn lạm dụng server tách nền, và là nguồn lỗi (Google Sign-In cần development build, SHA-1, Web client ID khớp nhau). Đổi lại: không có sao lưu/đồng bộ, server không có xác thực (chỉ giới hạn tốc độ theo IP). **Cần xác nhận lại với giảng viên/khách nếu đề bài yêu cầu đăng nhập** |
| 2 | Tách nền ảnh | Qua server (rembg, model `isnet-general-use`, có bước bỏ mảnh vụn); lỗi thì giữ ảnh gốc và báo bằng banner | Tách nền trên máy quá nặng; luồng không bị chặn khi server lỗi. Model `u2net` mặc định hay cắt sai quần áo nên đã đổi |
| 3 | Gợi ý chạy ở đâu | **Trên điện thoại (local-first)** | Dùng được khi mất mạng, nhanh, dữ liệu tủ đồ không rời máy |
| 4 | Danh mục | **Áo, Quần, Váy, Đầm, Giày** *(đổi so với bản đầu: chỉ Áo và Quần/Váy)* | Đầm là bộ độc lập; giày làm bộ hoàn chỉnh |
| 5 | Bối cảnh | Đi học, Đi làm, Đi chơi, Hẹn hò; "Sự kiện quan trọng" ở Phase 2 | Mỗi bối cảnh cần mức trang trọng khác nhau |
| 6 | Nền tảng | Android ưu tiên; iOS để sau | Cần tài khoản Apple Developer cho iOS |
| 7 | Lưu trữ | SQLite + file ảnh trên máy; **không đồng bộ cloud, không sao lưu** | Riêng tư, nhẹ, đơn giản; đổi lại đổi máy là mất dữ liệu |
| 8 | Server làm gì | **Chỉ xử lý ảnh** (tách nền, màu, nhận diện), không có cơ sở dữ liệu | Giữ phần lớn logic ở client |
| 9 | Nhận diện loại đồ | Ollama (Gemma) nếu có; không có thì heuristic hình học | Chạy cục bộ, không cần API key bên thứ ba |
| 10 | Thời tiết | GPS + Open-Meteo (không cần khóa), chỉ là dữ liệu phụ trợ; thiếu dữ liệu thật thì ẩn thẻ | Phối đồ không được phụ thuộc vào thời tiết |
| 11 | Hạ tầng demo | Docker + Cloudflare Tunnel trên laptop | Rẻ; **link miễn phí đổi liên tục**, bản giao khách cần link cố định |
| 12 | Thông báo nhắc sự kiện | **Thiết kế, chưa code.** Đề xuất local notification | Xem `Design-Notifications.md` |
| 13 | Bảo vệ server | Giới hạn 20 yêu cầu/phút/IP cho `/image/process` | Thay cho JWT; đủ chống spam nhẹ, không chống được kẻ cố tình |

## Công thức gợi ý
Xem `03-Kien-truc.md`, mục 4. Các ngưỡng là số khởi đầu, nên chỉnh bằng 20–30 món đồ thật.

## Tiêu chí dự án (từ bản đầu, vẫn đúng)
| Tiêu chí | Ý nghĩa | Đáp ứng bởi |
| :--- | :--- | :--- |
| **Time** | Tìm đồ nhanh | Engine chạy trên máy, mục tiêu < 3 giây |
| **Best match** | Đúng bối cảnh | Chấm điểm màu + độ trang trọng + đồng bộ |
| **Reuse** | Biết đồ nào ít dùng, tủ thiếu gì | Điểm tái sử dụng, tab Thống kê |