# Closy – Tính năng, Yêu cầu & Test Case

Dec 1, 2026 · @quan

## Phạm vi và quy ước

Tài liệu dựa trên mã nguồn client, file CI và Wiki Assignment 2 của Closy. Mã nguồn server chưa có, nên phần server lấy theo Wiki và các lời gọi API.

- **Đã có:** thấy phần xử lý trong code, chưa có nghĩa là đã chạy đạt.
- **Ưu tiên tính năng:** theo MoSCoW ở Wiki mục 8.1. Dấu “—” là Wiki chưa xếp.
- **Ưu tiên test:** P1 chặn luồng chính hoặc mất dữ liệu, P2 chức năng quan trọng, P3 phụ.
- **(đề xuất):** chỉ tiêu mình thêm, nhóm cần chốt lại.

## Danh sách tính năng

| ID | Nhóm | Tính năng | Ưu tiên | Hiện trạng |
| --- | --- | --- | --- | --- |

---------------- TẠM THỜI KHÓA ĐĂNG NHẬP KHÔNG CẦN TÀI KHOẢN, 100% FREE ---------------------

| F01 | Tài khoản | Đăng ký bằng họ tên, email, mật khẩu từ 8 ký tự | Must | Đã có |
| F02 | Tài khoản | Đăng nhập email và mật khẩu | Must | Đã có |
| F03 | Tài khoản | Đăng nhập Google (cần bản build, không chạy trên web và Expo Go) | Must | Đã có |
| F04 | Tài khoản | Giữ phiên, báo hết hạn phiên, đăng xuất | Must | Đã có |
| F05 | Tài khoản | Hồ sơ: đổi tên, xem email và số món | — | Đã có, “Phong cách” và “Đã xác thực” ghi cứng |


---------------------------------------------------------------------------------------------

| F06 | Onboarding | Chọn phong cách yêu thích | Could | Có màn hình, chưa lưu lựa chọn |
| F07 | Tủ đồ | Thêm món bằng máy ảnh hoặc thư viện, giải thích quyền máy ảnh | Must | Đã có |
| F08 | Tủ đồ | Tách nền, điền sẵn tên, loại, màu, độ lịch sự, dịp, từ chối ảnh không phải trang phục | Must | Đã có, phụ thuộc server |
| F09 | Tủ đồ | Tách nền lỗi: dùng ảnh gốc, thử lại, chọn ảnh khác | Must | Đã có |
| F10 | Tủ đồ | Lưới 3 cột, lọc 5 danh mục, tìm theo tên, màu, loại, dịp | Must | Đã có |
| F11 | Tủ đồ | Xem, sửa, xóa món | Must | Đã có |
| F12 | Gợi ý | Màn Hôm nay: chọn bối cảnh, tối đa 3 bộ kèm lý do | Must | Đã có |
| F13 | Gợi ý | Tab Phối đồ: bộ tốt nhất và bộ thay thế | Must | Đã có |
| F14 | Gợi ý | Chấm điểm trên máy theo màu, độ lịch sự, bối cảnh, thời tiết, đồ lâu chưa mặc | Must | Đã có |
| F15 | Gợi ý | Báo tủ đang thiếu danh mục nào và mở màn thêm món | Must | Đã có |
| F16 | Điều chỉnh | Khóa món, đổi một món, đổi mọi món chưa khóa | Must | Đã có |
| F17 | Lịch sử | Xác nhận mặc, cập nhật ngày mặc và số lần mặc | Must | Đã có |
| F18 | Lịch sử | Lịch tháng, xem bộ đã mặc theo ngày | Must | Đã có |
| F19 | Thời tiết | Thời tiết theo vị trí, ẩn khi không có dữ liệu | Should | Đã có |
| F20 | Tận dụng đồ | Nhắc “Lâu rồi chưa mặc nhỉ?” | Could | Đã có |
| F21 | Thống kê | Số lần mặc, đồ ít dùng, tủ còn thiếu gì, cho đi | Won't (MVP) | Có code thử nghiệm |
| F22 | Sự kiện | Lưu sự kiện, lên đồ trang trọng, xóa | Won't (MVP) | Có code, chưa có thông báo nhắc |
| F23 | Riêng tư | Cài đặt, giải thích dữ liệu, trạng thái quyền, xóa toàn bộ dữ liệu | Should | Chỉ thiết kế |
| F24 | Phản hồi | Thích, không thích, yêu thích bộ đồ | Could | Có nút, chưa lưu |
| F25 | Onboarding | Kho mẫu Capsule Basics | Could | Chưa có |
| F26 | Tài khoản | Quên mật khẩu, đăng nhập Apple | — | Chỉ có nút |

## Yêu cầu kỹ thuật

| ID | Hạng mục | Yêu cầu | Cách kiểm |
| --- | --- | --- | --- |
| TR01 | Nền tảng | Android là bản cam kết, web là bản phụ (Docker, Nginx), iOS để sau. Phiên bản Android tối thiểu: chưa chốt | Cài APK trên máy mục tiêu |
| TR02 | Công nghệ | Expo \~58, React Native 0.88.1, React 19.3.0, TypeScript \~6.0, Expo Router, Zustand | `package.json`, `tsc --noEmit` |
| TR03 | Kiến trúc | Màn hình → store → service → repository → SQLite. Engine gợi ý không phụ thuộc giao diện | Review code, unit test engine |
| TR04 | Dữ liệu | SQLite `closy.db`, migration theo `user_version` (hiện 4 bản), chỉ thêm bản mới, không sửa bản cũ | Nâng cấp từ từng phiên bản cũ |
| TR05 | Ảnh | Lưu trong thư mục `wardrobe/`, giữ được sau cập nhật app, xóa file khi xóa món | Kiểm tra bộ nhớ app |
| TR06 | Ảnh | Nén cạnh dài khoảng 800 px, JPEG 80% trước khi gửi và lưu | Đo kích thước ảnh dọc, ngang, ảnh gốc khi lỗi |
| TR07 | API | `/auth/google`, `/auth/login`, `/auth/register`, `GET` và `PATCH /me`, `/health`, `POST /image/process` | Test API |
| TR08 | API | Timeout 15 giây, xử lý ảnh 35 giây, mọi lỗi có thông báo tiếng Việt | Giả lập mạng chậm, lỗi 4xx và 5xx |
| TR09 | Xác thực | Bearer token, lưu SecureStore (web dùng `localStorage`), gặp 401 thì đăng xuất | Token hết hạn, token sai |
| TR10 | Server (theo Wiki) | FastAPI, rembg U2Net, K-Means, Gemma qua Ollama, Python 3.11. Không lưu ảnh, mật khẩu được băm | Cần xem mã server để xác minh |
| TR11 | Local-first | Gợi ý chạy trên máy, không gửi dữ liệu tủ đồ lên server | Theo dõi request mạng |
| TR12 | Offline | Đã đăng nhập thì xem tủ, gợi ý, đổi món, lịch sử được khi mất mạng | Bật chế độ máy bay |
| TR13 | Thời tiết | Open-Meteo, cache 20 phút, mất mạng dùng cache tối đa 3 giờ | Chỉnh giờ hoặc giả lập thời gian |
| TR14 | Hiệu năng | Gợi ý hiện dưới 3 giây. Đổi món không treo với tủ 100 món (đề xuất) | Dữ liệu giả 10, 50, 100, 300 món |
| TR15 | Cấu hình | `EXPO_PUBLIC_API_URL`, `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID` qua biến môi trường, không commit `.env` | Kiểm tra repo và `.gitignore` |
| TR16 | Bảo mật | API dùng HTTPS ở bản phát hành, HTTP chỉ khi test nội bộ. Không ghi token vào log (đề xuất) | Review cấu hình và log |
| TR17 | Riêng tư | Dữ liệu mỗi tài khoản trên cùng máy phải tách biệt hoặc được xóa khi đổi tài khoản (đề xuất) | Đăng nhập hai tài khoản |
| TR18 | CI | Server chạy `pytest`, client chạy `tsc --noEmit` và Jest trên pull request, `main`, `develop` | Xem GitHub Actions |

## Yêu cầu phi kỹ thuật

| ID | Hạng mục | Yêu cầu | Cách kiểm |
| --- | --- | --- | --- |
| NR01 | Người dùng | Người 18–26 tuổi, học sinh, sinh viên, người mới đi làm, dùng Android | Tuyển đúng nhóm khi kiểm thử |
| NR02 | Dễ dùng | Thêm một món tối đa 4 chạm sau khi chọn ảnh | Đếm thao tác |
| NR03 | Onboarding | Ít nhất 70% người thử nạp 5–7 món dưới 3 phút, một cách nạp đạt thành công trên 80% | Usability test. Wiki còn ghi “2–3 phút” và “dưới 2 phút”, cần thống nhất |
| NR04 | Tốc độ quyết định | Ít nhất 70% chốt được bộ dưới 20 giây từ khi chọn bối cảnh | Bấm giờ đến lúc xác nhận mặc |
| NR05 | Giải thích | Mỗi bộ gợi ý có 2–4 lý do ngắn, dễ hiểu | Rà các bộ gợi ý |
| NR06 | Quyền kiểm soát | Người dùng sửa được thuộc tính AI điền, khóa món và tự quyết định mặc | Usability test |
| NR07 | Phục hồi lỗi | Mọi trạng thái trống, đang tải, lỗi, offline đều nói rõ chuyện gì và có lối thoát | Rà từng màn hình |
| NR08 | Ngôn ngữ | Giao diện và thông báo lỗi bằng tiếng Việt, ngày giờ kiểu Việt Nam | Rà giao diện, cả lỗi từ server |
| NR09 | Tiếp cận (đề xuất) | Vùng chạm tối thiểu 44 px, nút chỉ có biểu tượng phải có nhãn đọc, chữ đủ tương phản | TalkBack, tăng cỡ chữ |
| NR10 | Quyền truy cập | Chỉ xin quyền khi cần, giải thích trước, từ chối vẫn dùng được luồng chính | Từ chối từng quyền |
| NR11 | Minh bạch | Nói rõ ảnh gửi lên server để xử lý, tọa độ gửi tới dịch vụ thời tiết | Rà màn Cài đặt và câu giải thích |
| NR12 | Quyền dữ liệu | Người dùng xóa được dữ liệu tủ đồ, lịch sử và tài khoản (xóa tài khoản là đề xuất) | Test luồng xóa |
| NR13 | Pháp lý (đề xuất) | Có Điều khoản và Chính sách bảo mật mở xem được. Đối chiếu quy định Việt Nam về dữ liệu cá nhân đang hiệu lực | Nhóm hoặc người phụ trách rà soát |
| NR14 | Vận hành (đề xuất) | Server và đường tunnel sẵn sàng trong lúc demo, kiểm thử; có phương án khi server chết | Gọi `/health` trước mỗi buổi |
| NR15 | Tài liệu | Wiki, Figma, Project Board và code khớp nhau | Rà bảng 8.3 và bảng Flow ↔ Figma |
| NR16 | Môn học | Có Usability Testing Report và AI Disclosure điền đủ | Không còn ô `[ĐIỀN]` |

## Danh sách test case

85 test case theo 8 nhóm. “Kết quả mong đợi” là hành vi đúng theo yêu cầu, nên một số case dự kiến sẽ rớt (xem mục cuối). Case Google, máy ảnh và quyền chạy trên bản APK.

### Tài khoản và onboarding

| ID | Bước kiểm thử | Kết quả mong đợi | Ưu tiên |
| --- | --- | --- | --- |
| TC01 | Đăng ký đủ họ tên, email mới, mật khẩu 8 ký tự | Tạo được tài khoản, vào màn Onboarding | P1 |
| TC02 | Bấm Đăng ký khi để trống cả ba ô | Mỗi ô báo lỗi riêng, không gọi API | P2 |
| TC03 | Mật khẩu 7 ký tự, rồi 8 ký tự | 7 bị chặn, 8 được nhận | P2 |
| TC04 | Email thiếu `@`, rồi email dạng `a@` | Cả hai bị báo email không hợp lệ | P2 |
| TC05 | Đăng ký email đã tồn tại | Báo lỗi tiếng Việt, ở lại màn đăng ký | P2 |
| TC06 | Đăng nhập đúng email và mật khẩu | Vào tab Hôm nay | P1 |
| TC07 | Đăng nhập sai mật khẩu | Báo lỗi, gõ lại thì lỗi biến mất | P1 |
| TC08 | Gặp lỗi ở Đăng nhập rồi chuyển sang Đăng ký | Màn mới không còn lỗi cũ | P3 |
| TC09 | Đăng nhập Google, rồi thử hủy giữa chừng | Thành công thì vào app, hủy thì không báo lỗi | P1 |
| TC10 | Bấm Google trên web và Expo Go | Giải thích cần bản cài đặt, không crash | P3 |
| TC11 | Đóng hẳn app rồi mở lại khi còn phiên | Không phải đăng nhập lại, vào màn chính | P1 |
| TC12 | Token hết hạn, mở app | Về đăng nhập kèm banner hết hạn phiên | P2 |
| TC13 | Server trả 401 khi đang dùng | Đăng xuất, có banner, dữ liệu tủ còn nguyên | P1 |
| TC14 | Đăng xuất: bấm Hủy, rồi xác nhận. Đăng nhập lại và mở Hồ sơ | Hủy giữ phiên. Hồ sơ mở lại ở trạng thái ban đầu | P2 |
| TC15 | Đổi tên khi có mạng, rồi khi mất mạng | Có mạng: tên đổi và được giữ. Mất mạng: báo lỗi tại chỗ | P2 |
| TC16 | Đăng xuất tài khoản A, đăng nhập tài khoản B cùng máy | B không thấy tủ đồ và lịch sử của A | P1 |
| TC17 | Onboarding: chọn phong cách, bấm “Tạo tủ đồ” | Lựa chọn được lưu, có đường thêm món rõ ràng | P3 |

### Thêm món và xử lý ảnh

| ID | Bước kiểm thử | Kết quả mong đợi | Ưu tiên |
| --- | --- | --- | --- |
| TC18 | Lần đầu bấm Chụp ảnh | Hiện giải thích trước hộp thoại quyền. “Để sau” không xin quyền | P2 |
| TC19 | Từ chối quyền máy ảnh, rồi từ chối quyền thư viện | Có đường mở Cài đặt, máy ảnh có thêm “Chọn từ thư viện” | P2 |
| TC20 | Mở máy ảnh hoặc thư viện rồi hủy | Màn hình giữ nguyên | P3 |
| TC21 | Chọn ảnh áo rõ ràng khi server chạy | Tách nền, điền sẵn tên, loại, màu, độ lịch sự, dịp | P1 |
| TC22 | Chọn ảnh không phải trang phục | Báo từ chối, không tạo món | P2 |
| TC23 | Server trả lỗi xử lý (`success: false`) với ảnh hợp lệ | Báo lỗi xử lý và cho dùng ảnh gốc | P2 |
| TC24 | Tắt server hoặc mất mạng, chọn ảnh, thử cả 3 nút | Banner lỗi, giữ ảnh gốc, Thử lại và Chọn ảnh khác chạy đúng | P1 |
| TC25 | Server phản hồi quá 35 giây | Hết chờ, hiện banner lỗi, không treo | P2 |
| TC26 | Chọn ảnh dọc 3000×4000 | Cạnh dài khoảng 800 px | P3 |
| TC27 | AI trả tên “Quần denim đen”, rồi “Váy xanh dương pastel” | Màu chọn sẵn là Đen và Xanh dương | P2 |
| TC28 | Tự đặt tên “Áo bà ngoại tặng” rồi đổi màu hoặc loại | Tên tự đặt không bị ghi đè | P2 |
| TC29 | Sửa mọi thuộc tính AI điền rồi lưu | Lưu đúng giá trị người dùng chọn, có toast | P1 |
| TC30 | Bấm Lưu khi chưa có ảnh | Nhắc chọn ảnh, không lưu | P2 |
| TC31 | Bấm Lưu hai lần thật nhanh | Chỉ tạo một món | P2 |
| TC32 | Bỏ chọn mọi dịp rồi lưu | Món có nhãn “Mọi dịp” | P3 |
| TC33 | Lưu 3 món (có và không tách nền), khởi động lại, cập nhật app | Món và ảnh còn đủ | P1 |

### Tủ đồ

| ID | Bước kiểm thử | Kết quả mong đợi | Ưu tiên |
| --- | --- | --- | --- |
| TC34 | Mở tủ trống | Thông báo trống và nút thêm món đầu tiên | P2 |
| TC35 | Lọc lần lượt 5 danh mục và “Tất cả”, với 1, 2, 4 món | Đúng món, đúng số đếm, lưới không lệch | P2 |
| TC36 | Tìm theo tên, màu, loại, dịp, chữ hoa, có khoảng trắng cuối | Đều ra đúng kết quả | P2 |
| TC37 | Tìm từ khóa không có | Báo không tìm thấy | P3 |
| TC38 | Sửa màu món sang Đen, xem lại gợi ý | Đen được chấm là màu trung tính như lúc thêm mới | P1 |
| TC39 | Sửa thông tin rồi bấm Hủy | Hiện lại giá trị cũ | P2 |
| TC40 | Xóa trống tên rồi lưu | Báo tên không được trống | P3 |
| TC41 | Xóa món từ chi tiết và bằng nhấn giữ: Hủy, rồi Xóa | Hủy giữ món. Xóa thì mất món và file ảnh | P1 |
| TC42 | Trên web: xóa món, xóa sự kiện, gửi ảnh bị từ chối | Hộp thoại hiện ra và hoạt động | P1 |

### Gợi ý phối đồ

| ID | Bước kiểm thử | Kết quả mong đợi | Ưu tiên |
| --- | --- | --- | --- |
| TC43 | Tủ trống, chỉ có áo, chỉ có quần, chỉ có giày | Nói đúng món đang thiếu, nút mở thêm món chọn sẵn loại | P1 |
| TC44 | Tủ chỉ có một đầm | Ra một bộ gồm đầm | P2 |
| TC45 | Tủ đủ đồ, chọn lần lượt 4 bối cảnh ở Hôm nay và Phối đồ | Tối đa 3 bộ, đổi theo bối cảnh, dưới 3 giây | P1 |
| TC46 | Cặp màu lệch sắc độ 34, 35, 149, 150, 180 | Điểm +3, −2, −2, +2, +2 | P2 |
| TC47 | Màu có S = 14 và 15, L = 14, 15, 88, 89 | Trung tính tại S 14, L 14, L 89. Ba giá trị còn lại không | P2 |
| TC48 | Có cả bộ xung đột màu và bộ hợp màu | Bộ xung đột bị loại. Chỉ còn bộ xung đột thì vẫn hiện | P2 |
| TC49 | Bối cảnh Đi làm với “Áo thun nâu” | Không được cộng điểm công sở | P2 |
| TC50 | Nhiệt độ 15°, tủ có quần short và quần dài | Quần dài được ưu tiên, short không được cộng | P2 |
| TC51 | Nhiệt độ 21, 22, 32, 33° và trời mưa | Quy tắc lạnh dưới 22, nóng trên 32, mưa tính như lạnh | P2 |
| TC52 | Đếm lý do trên nhiều bộ, gồm đầm lệch độ lịch sự | Bộ nào cũng có 2–4 lý do | P2 |
| TC53 | Món chưa mặc 13 và 14 ngày | Chỉ mốc 14 được cộng, và chỉ khi bộ đạt màu | P3 |
| TC54 | Tủ có 1 quần, 3 đôi giày | Giày đa dạng giữa các bộ | P3 |

### Điều chỉnh, xác nhận mặc, lịch sử

| ID | Bước kiểm thử | Kết quả mong đợi | Ưu tiên |
| --- | --- | --- | --- |
| TC55 | Khóa một món, đổi tất cả nhiều lần | Món khóa giữ nguyên, ưu tiên bộ chưa xem | P1 |
| TC56 | Đổi riêng một món | Chỉ món đó thay đổi, cùng loại | P1 |
| TC57 | Khóa tất cả | Nút đổi tất cả bị vô hiệu, có hướng dẫn | P3 |
| TC58 | Đổi món không có lựa chọn thay thế | Báo thiếu, gợi ý thêm đồ hoặc mở khóa | P2 |
| TC59 | Đổi áo thun khi tủ có áo khoác | Áo khoác không thay vị trí áo chính | P2 |
| TC60 | Đổi món làm đổi màu bộ đồ | Nhãn hòa hợp màu và dòng mô tả đầu trang cùng cập nhật | P3 |
| TC61 | Xác nhận mặc một bộ | Lưu hôm nay, tăng số lần mặc, hiện thông báo | P1 |
| TC62 | Xác nhận 2 bộ trong cùng ngày | Xem được cả hai, hoặc được hỏi có thay bộ cũ không | P2 |
| TC63 | Giả lập lỗi ghi DB khi xác nhận | Không lưu dở dang, có thông báo lỗi | P2 |
| TC64 | Đóng banner “Đã lưu”, chuyển tab rồi quay lại | Banner không hiện lại | P3 |
| TC65 | Chuyển tháng, qua năm, tháng 2 năm nhuận | Lịch đúng thứ, đúng chấm ngày đã mặc | P2 |
| TC66 | Xóa món đã có trong lịch sử | Ngày đó vẫn thể hiện đã mặc | P2 |
| TC67 | Xác nhận lúc 23:59 và 00:01 | Ghi đúng ngày theo giờ máy | P3 |

### Thời tiết và offline

| ID | Bước kiểm thử | Kết quả mong đợi | Ưu tiên |
| --- | --- | --- | --- |
| TC68 | Lần đầu mở Hôm nay, chọn “Cho phép” | Giải thích trước, rồi hiện thời tiết thật | P2 |
| TC69 | Chọn “Để sau” hoặc từ chối quyền | Ẩn thẻ, có chip bật vị trí, gợi ý vẫn chạy | P1 |
| TC70 | Mất mạng sau khi đã có thời tiết: trước và sau 3 giờ | Trước thì dùng cache, sau thì ẩn | P3 |
| TC71 | Open-Meteo không phản hồi | Hết chờ sau một khoảng hợp lý, hiện chip thử lại | P3 |
| TC72 | Bật chế độ máy bay khi đã đăng nhập | Xem tủ, gợi ý, đổi món, xác nhận, lịch sử đều chạy | P1 |

### Nhắc đồ cũ, thống kê, sự kiện

| ID | Bước kiểm thử | Kết quả mong đợi | Ưu tiên |
| --- | --- | --- | --- |
| TC73 | Vừa thêm món đầu tiên, mở Hôm nay | Chưa nhắc “đã nghỉ một thời gian” | P3 |
| TC74 | Món chưa mặc 13, 14 ngày; đã mặc cách đây 29, 30, 120 ngày | Ít dùng từ 14 và 30 ngày, gợi ý cho đi từ 120 | P3 |
| TC75 | Tủ chỉ có áo khoác và quần | Thống kê và Hôm nay cùng báo thiếu áo | P3 |
| TC76 | “Phối ngay” cho đôi giày thứ hai | Ra bộ có đôi giày đó | P3 |
| TC77 | “Đã cho đi”: Giữ lại, rồi Xóa | Đúng theo lựa chọn | P3 |
| TC78 | Sự kiện ngày `2026-02-30`, ngày quá khứ, hôm nay | Hai ngày đầu bị chặn, hôm nay được lưu | P3 |
| TC79 | Bấm “Lên đồ” cho sự kiện, rồi xóa sự kiện | Ra bộ trang trọng. Xóa có hỏi xác nhận | P3 |

### Phi chức năng

| ID | Bước kiểm thử | Kết quả mong đợi | Ưu tiên |
| --- | --- | --- | --- |
| TC80 | Đo gợi ý và đổi món với tủ 10, 100, 300 món | Gợi ý dưới 3 giây, đổi món không treo | P2 |
| TC81 | Người dùng mới nạp 5–7 món, có bấm giờ | Đạt chỉ tiêu NR03 | P2 |
| TC82 | Từ lúc chọn bối cảnh đến “Xác nhận mặc” | Ít nhất 70% dưới 20 giây | P2 |
| TC83 | Dùng TalkBack và cỡ chữ lớn nhất | Nút đọc được, chữ không bị cắt | P3 |
| TC84 | Nâng cấp app từ DB phiên bản 1, 2, 3 | Migration chạy, không mất dữ liệu | P1 |
| TC85 | Theo dõi request khi dùng toàn bộ app | Chỉ có API tài khoản, ảnh khi xử lý và tọa độ cho thời tiết | P2 |

## Điểm cần lưu ý khi test: lỗi nghi ngờ và chỗ lệch

Đọc code cho thấy các điểm dưới đây có khả năng làm test rớt. Chưa điểm nào được tái hiện trên thiết bị.

| Ưu tiên | Vấn đề | Nơi trong code | Test |
| --- | --- | --- | --- |
| P1 | Dùng chung một DB cho mọi tài khoản, đăng xuất không xóa | `database.ts`, `authStore.ts` | TC16 |
| P1 | Màu Đen khi sửa món tính lại từ mã hex (L = 17, S = 33) nên mất trạng thái trung tính | `ItemRepository.update` | TC38 |
| P1 | `Alert.alert` thường không hoạt động trên React Native Web (theo hiểu biết về thư viện) | Các màn dùng `Alert` | TC42 |
| P2 | Từ khóa khớp chuỗi con: “nâu” chứa “âu” nên được điểm công sở | `suggest.ts` | TC49 |
| P2 | Trời lạnh, quần short vẫn được cộng 25 điểm vì thuộc loại Quần | `calculateWeatherScore` | TC50 |
| P2 | Số lý do có thể từ 1 đến 5, không phải 2–4 | `generateOutfitSuggestions` | TC52 |
| P2 | Đổi món coi áo khoác là áo chính, khác với engine gợi ý | `swap.ts` | TC59 |
| P2 | Tên chứa “denim” hoặc “pastel” lấn át màu đen, xanh dương | `add-item.tsx` | TC27 |
| P2 | Đổi màu hoặc loại có thể ghi đè tên tự đặt | `add-item.tsx` | TC28 |
| P2 | Ảnh dọc chỉ ép chiều rộng 800 px, cạnh dài vượt 800 | `ImageService.ts` | TC26 |
| P2 | `success: false` bị xem là “không phải trang phục” | `ImageService.ts` | TC23 |
| P2 | Hủy khi sửa món vẫn hiện giá trị chưa lưu | `ItemDetailModal.tsx` | TC39 |
| P2 | Tìm kiếm không cắt khoảng trắng cuối | `wardrobe.tsx` | TC36 |
| P2 | Phiên hết hạn lúc mở app không hiện banner | `authStore.init` | TC12 |
| P2 | Đổi tên thất bại không báo trong Hồ sơ | `ProfileModal.tsx` | TC15 |
| P2 | Mỗi ngày chỉ hiện bản ghi mới nhất, số lần mặc vẫn cộng dồn | `history.tsx` | TC62 |
| P2 | Lưu lịch sử lỗi chỉ ghi log | `outfit-detail.tsx` | TC63 |
| P2 | Món trong lịch sử bị xóa hết thì ngày đó hiện như chưa mặc | `history.tsx` | TC66 |
| P2 | Đổi món duyệt mọi tổ hợp, dễ chậm khi tủ lớn | `swap.ts` | TC80 |
| P3 | Lỗi đăng nhập theo sang màn đăng ký | `authStore.ts` | TC08 |
| P3 | Hộp xác nhận đăng xuất có thể còn mở ở lần sau | `ProfileModal.tsx` | TC14 |
| P3 | Banner “Đã lưu” hiện lại sau khi đóng | `history.tsx` | TC64 |
| P3 | Mỗi quần chỉ ghép một đôi giày cố định, “Phối ngay” có thể không tìm được giày khác | `suggest.ts` | TC54, TC76 |
| P3 | Món mới thêm đã bị nhắc lâu chưa mặc | `today.tsx` | TC73 |
| P3 | Thống kê tính áo khoác là áo, engine thì không | `InsightService.ts` | TC75 |
| P3 | Gọi thời tiết không có timeout riêng | `WeatherService.ts` | TC71 |

### Cần nhóm xác nhận

- **Wiki 8.3 đã cũ:** code đã xử lý E3, R1, R6, O1, P3, P4. R6 còn thiếu trường hợp mở app khi phiên đã hết hạn.
- **Câu chữ riêng tư:** Onboarding nói ảnh lưu trên máy, hộp xin vị trí nói vị trí không được lưu. Cả hai chưa nói ảnh được gửi lên server và tọa độ được gửi cho Open-Meteo.
- **Unit test:** bản code gửi kèm không có file nào trong `__tests__/`. Nếu repo cũng vậy, bước `npm test` trên CI có thể thất bại.
- **Màn mở đầu:** đăng nhập xong vào Hôm nay, còn mở lại app thì vào Tủ đồ.
- **Sau đăng ký:** hai lệnh điều hướng (Onboarding và Hôm nay) có thể tranh nhau, cần chạy thử TC01.
