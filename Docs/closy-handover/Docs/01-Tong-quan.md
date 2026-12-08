# 01. Tổng quan sản phẩm

## 1. Closy là gì?
Ứng dụng quản lý tủ đồ cá nhân và gợi ý phối đồ cho người trẻ 18–26 tuổi.
Vấn đề: có nhiều quần áo nhưng vẫn "không biết mặc gì", mất thời gian chọn, bỏ quên đồ cũ.
Chi tiết nghiên cứu, người dùng mục tiêu, so sánh đối thủ nằm ở **Wiki** của repo (tài liệu môn học). Tài liệu này chỉ nói về phần kỹ thuật.

**Slogan:** *Ít phân vân hơn. Đúng chất bạn hơn.*

> **Không có tài khoản.** Mở app là dùng được toàn bộ tính năng (chế độ khách). Mọi dữ liệu nằm trên điện thoại, chưa có sao lưu hay đồng bộ giữa các thiết bị. Lý do: xem [DECISIONS.md](DECISIONS.md), mục 1.

## 2. Luồng chính của người dùng

```
Mở app → Thêm món đồ (chụp hoặc chọn ảnh) → Chọn bối cảnh
   → Xem tối đa 3 bộ gợi ý kèm lý do → Khóa món thích / Đổi món khác
   → Xác nhận mặc → Xem lại ở tab Lịch sử
```

Mục tiêu trải nghiệm: thêm một món trong ≤ 4 chạm sau khi chọn ảnh; chốt một bộ trong < 20 giây sau khi chọn bối cảnh (chưa đo chính thức, xem `Benchmark.md`).

## 3. Các màn hình và file tương ứng

| Màn hình | File (trong `client/app/`) | Việc chính |
| :--- | :--- | :--- |
| Vào app | `index.tsx` | Chuyển thẳng tới tab Hôm nay |
| Bắt đầu cùng Closy | `onboarding.tsx` | Giới thiệu, chọn phong cách (**chưa được lưu, hiện chưa có đường vào**, xem file 06 #7) |
| Hôm nay của bạn | `(tabs)/today.tsx` | Thời tiết, chọn bối cảnh, gợi ý, nhắc món lâu chưa mặc, thẻ sự kiện |
| Tủ đồ | `(tabs)/wardrobe.tsx` | Lưới món đồ, lọc, tìm kiếm, xem/sửa/xóa món |
| Thêm món đồ | `add-item.tsx` | Chụp/chọn ảnh → tách nền AI → xác nhận thuộc tính → lưu |
| Gợi ý phối đồ | `(tabs)/suggest.tsx` | Chọn bối cảnh, xem bộ tốt nhất và các bộ khác |
| Điều chỉnh bộ đồ | `outfit-detail.tsx` | Khóa/Đổi món, Xác nhận mặc |
| Lịch sử mặc đồ | `(tabs)/history.tsx` | Lịch tháng, bộ đã mặc theo ngày |
| Thống kê *(Phase 2)* | `(tabs)/insights.tsx` | Đồ ít dùng, tủ còn thiếu gì |
| Sự kiện quan trọng *(Phase 2)* | `events.tsx` | Lưu ngày sự kiện, lên đồ trang trọng |
| Hồ sơ (hộp thoại) | `src/components/ProfileModal.tsx` | Đổi tên hiển thị (lưu trên máy) |
| Chi tiết món (hộp thoại) | `src/components/ItemDetailModal.tsx` | Sửa danh mục, màu, độ lịch sự, dịp |

Tab `add` (`(tabs)/add.tsx`) là màn giữ chỗ bị ẩn khỏi thanh tab; màn thêm món thật là `add-item.tsx`.

## 4. Phạm vi

| | Nội dung |
| :--- | :--- |
| **MVP (trong Figma)** | Onboarding, Hôm nay, Tủ đồ, Thêm món, Gợi ý, Điều chỉnh bộ, Lịch sử, Cài đặt & quyền riêng tư (mới ở mức thiết kế) |
| **Phase 2 (đã có code, ngoài Figma)** | Thống kê tủ đồ, Sự kiện quan trọng |
| **Chưa làm** | Kho mẫu Capsule Basics, Like/Dislike học gu, lưu phong cách onboarding, màn Cài đặt, thông báo nhắc sự kiện, sao lưu/đồng bộ tủ đồ |
| **Không làm** | Tài khoản/đăng nhập (đã gỡ), avatar 3D, gợi ý theo số đo/kiểu tóc, đồng bộ Google Calendar |

Danh sách chi tiết và lý do: [06-Tinh-trang-va-no-ky-thuat.md](06-Tinh-trang-va-no-ky-thuat.md).

## 5. Từ điển thuật ngữ

| Thuật ngữ | Nghĩa trong dự án |
| :--- | :--- |
| **Local-first** | Dữ liệu tủ đồ, lịch sử và việc tính gợi ý nằm trên điện thoại; app dùng được khi mất mạng |
| **Chế độ khách** | Không có tài khoản; chỉ lưu tên hiển thị (tùy chọn) trên máy |
| **Bối cảnh** | Đi học, Đi làm, Đi chơi, Hẹn hò (+ "Sự kiện quan trọng" ở Phase 2) |
| **Độ lịch sự (formality)** | 1 = thoải mái, 3 = gọn gàng, 5 = trang trọng |
| **Bộ đồ (outfit)** | `two_piece` = áo + quần/váy (+ giày), hoặc `one_piece` = đầm (+ giày) |
| **Color Harmony** | Chấm điểm cặp màu theo HSL: trung tính, tương đồng, tương phản, xung đột |
| **Lock / Swap** | Khóa món giữ nguyên / đổi các món còn lại |
| **rembg** | Thư viện tách nền ảnh chạy trên server (model mặc định `isnet-general-use`, đổi được bằng `REMBG_MODEL`) |
| **Ollama / Gemma** | Mô hình AI chạy trên máy host, nhận diện loại đồ; **không bắt buộc** |
| **Tunnel (Cloudflare)** | Cho điện thoại gọi tới server ở laptop qua link HTTPS; link miễn phí **đổi mỗi lần chạy lại** |
| **Development build** | APK có dev client để chạy `expo start --dev-client`. Nay không còn module native tùy chỉnh nên có thể thử Expo Go nếu SDK của dự án được hỗ trợ (chưa kiểm chứng) |
| **Migration** | Cập nhật cấu trúc SQLite trên máy người dùng theo phiên bản (`PRAGMA user_version`) |