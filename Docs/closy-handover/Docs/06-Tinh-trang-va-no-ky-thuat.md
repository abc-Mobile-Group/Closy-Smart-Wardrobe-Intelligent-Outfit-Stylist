# 06. Tình trạng dự án và nợ kỹ thuật

> Cập nhật: **24/12/2026**. Đã chạy lại kiểm thử tự động: client **`tsc --noEmit` 0 lỗi**, **Jest 6/6 suites (36/36 pass)**; server **`pytest` 29/29 pass**; backend đang chạy ổn định trên AWS EC2 (`https://18-140-163-157.sslip.io`).

## 1. Tình trạng theo module

| Module | Trạng thái | Ghi chú |
| :--- | :---: | :--- |
| Tài khoản / đăng nhập | ➖ | **Đã gỡ** (chế độ khách), xem `DECISIONS.md` mục 1 |
| Hồ sơ cục bộ (tên hiển thị) | ✅ | Lưu trong SecureStore/localStorage |
| Tủ đồ: thêm / xem / sửa / xóa món | ✅ | Xóa món xóa luôn file ảnh |
| Tách nền, lấy màu, nhận diện loại đồ | ✅ | Đã chuyển về `u2net` + `keep_main_blobs` + **Gemini Vision (`gemini-3.5-flash-lite`)** chạy song song; pass 7/7 ảnh seed (`2.59s–5.09s`), từ chối đúng ảnh không phải đồ |
| Banner khi tách nền lỗi (dùng ảnh gốc / thử lại) | 🟡 | Có code, **chưa kiểm chứng trên máy thật** |
| Engine gợi ý + lý do | ✅ | Local-first, có test; trọng số chưa hiệu chỉnh bằng dữ liệu thật |
| Khóa / Đổi món | ✅ | Có test |
| Xác nhận mặc + Lịch sử | 🟡 | Có chống bấm đúp ở màn hình; DB vẫn đếm lặp nếu gọi lại, xem mục 2 |
| Thời tiết (GPS + Open-Meteo) | 🟡 | Có xin quyền theo ngữ cảnh, ẩn thẻ khi không có dữ liệu thật; chưa kiểm chứng trên máy thật |
| Thông báo trạng thái (toast, empty, thiếu danh mục) | 🟡 | Có code, chưa kiểm chứng trên máy thật |
| Thống kê, tủ còn thiếu gì (Phase 2) | ✅ | Có test, ngoài Figma |
| Sự kiện quan trọng (Phase 2) | ✅ | Chưa có thông báo nhắc |
| Màn Cài đặt & Minh bạch quyền riêng tư | ❌ | Chỉ có thiết kế Figma |
| Kho mẫu Capsule Basics | ❌ | |
| Lưu lựa chọn phong cách ở onboarding | ❌ | Giao diện có, không lưu |
| Like / Dislike học gu | ❌ | Nút có, chỉ đổi màu, không lưu |
| Sao lưu / đồng bộ tủ đồ | ❌ | Đổi máy là mất dữ liệu |
| Thông báo nhắc sự kiện | ❌ | Chỉ có thiết kế: [Design-Notifications.md](Design-Notifications.md) |
| Đo thời gian tách nền chính thức | 🟡 | Đã đo trên AWS EC2 `t3.medium` với 7 ảnh seed trong [Benchmark.md](Benchmark.md); cần bổ sung thêm 15–20 ảnh chụp thực tế |

## 2. Lỗi / thiếu sót đã biết (nợ kỹ thuật)

Ưu tiên: **P1** sửa sớm, **P2** nên sửa, **P3** dọn dẹp. Mục có dấu 🔎 là phát hiện khi đọc code, **chưa kiểm chứng bằng cách chạy**.

| # | Ưu tiên | Vấn đề | Nơi | Hướng sửa |
| :-: | :-: | :--- | :--- | :--- |
| 1 | P1 | `confirmWear` cộng `wear_count` mỗi lần gọi trong một ngày; Lịch sử chỉ hiện bộ mới nhất của ngày → thống kê sai (màn hình đã chặn bấm đúp liên tiếp nhưng vẫn xác nhận lại được sau đó) | `HistoryService.confirmWear`, `history.tsx` | Mỗi ngày một bản ghi (hỏi "thay bộ hôm nay?") hoặc hiện tất cả bộ trong ngày |
| 2 | P1 | 🔎 Màu **đen** trong palette lưu HSL tay (`S47 L11`) nhưng khi sửa món lại tính từ hex (`≈ S33 L17`) → đen thành "không trung tính" sau khi sửa, điểm màu lệch | `add-item.tsx`, `ItemDetailModal.tsx`, `ItemRepository.update` | Dùng một nguồn HSL duy nhất cho palette |
| 3 | P1 | 🔎 Quần jeans (server map vào "Xanh đậm" H≈219, không trung tính) ghép với áo hồng/đỏ/ô liu cho khoảng cách H ≈ 137–142° → bị coi là "xung đột" (−2) và bị loại | `ColorHarmonyEngine.ts`, `color_extractor.py` | Coi navy/denim là trung tính hoặc thêm luật riêng |
| 4 | P2 | 🔎 `wardrobeStore.loadItems` không so sánh `wear_count` khi quyết định có cập nhật store → thống kê có thể hiển thị cũ | `wardrobeStore.ts` | Thêm `wear_count` vào phép so sánh |
| 5 | P2 | 🔎 Thẻ "Lâu rồi chưa mặc nhỉ?" hiện cho món vừa thêm (chưa mặc → `daysSince` trả `null` nên không bị chặn), lệch với ngưỡng 14 ngày của `InsightService` | `today.tsx` | Dùng `daysAgo(created_at)` cho món chưa mặc |
| 6 | P2 | 🔎 `ImageService.compressAndResize` chỉ đặt `width: 800` (không phải cạnh dài) → ảnh dọc to, ảnh nhỏ bị phóng lên | `ImageService.ts` | Chọn theo cạnh dài hơn, không phóng lớn |
| 7 | P2 | Màn onboarding chọn phong cách nhưng **không lưu** và **hiện không có đường vào** (trước đây chỉ vào từ đăng ký) | `onboarding.tsx`, `index.tsx` | Lưu cờ "đã xem onboarding"; lần đầu thì `Redirect` tới `/onboarding`; lưu phong cách vào bảng `settings` (cần migration mới) |
| 8 | P2 | Không có sao lưu: đổi máy/gỡ app là mất tủ đồ; app chưa nói rõ điều này trừ dòng "Lưu trên thiết bị này" ở Hồ sơ | `ProfileModal.tsx` | Thêm xuất/nhập tệp sao lưu hoặc ít nhất cảnh báo khi xóa |
| 9 | P2 | Server không có xác thực: ai biết link tunnel đều dùng được `/image/process` | `server/main.py` | Giữ link kín; nếu cần, thêm khóa chia sẻ qua header (lưu ý khóa nằm trong APK) |
| 10 | P2 | Nút 👍/👎 ở màn Phối đồ không lưu, không ảnh hưởng gợi ý | `suggest.tsx` | Nối vào engine, hoặc bỏ |
| 11 | P2 | Chấm điểm phụ thuộc chuỗi trong tên món ("khoác", "thun"...) | `suggest.ts` | Thêm cột có cấu trúc (độ dày, tay áo...) bằng migration, đổi cả prompt AI |
| 12 | P2 | 🔎 `swap.ts` không loại áo khoác khỏi slot `Áo` như `suggest.ts` → "Đổi" có thể ra áo khoác; "Đổi tất cả" duyệt tích Descartes, tủ lớn có thể chậm | `swap.ts` | Dùng chung `isTop`; giới hạn số ứng viên mỗi slot |
| 13 | P2 | 🔎 `resolve_clothing_color_preset` khớp chuỗi con: "bò" (quần bò) ra màu Nâu, "be" khớp nhầm trong "bermuda" | `server/main.py` | Khớp theo từ nguyên vẹn |
| 14 | P3 | 🔎 `outfit-detail` nhận cả `itemsJson` qua tham số route (trên web có thể chứa data URL rất lớn) | màn hình gọi `/outfit-detail` | Chỉ truyền `itemIds` |
| 15 | P3 | **File rỗng / giữ chỗ**: `components/{CategoryFilter,ColorPicker,EmptyState,FormalityPicker,ItemCard,OutfitCard}.tsx`, `constants/contexts.ts`, `engine/colorHarmony.ts`, `repositories/{EventRepository,OutfitRepository}.ts`, `store/suggestStore.ts`, `types/outfit.ts`, `utils/color.ts`, `app/item/[id].tsx`, `app/(tabs)/add.tsx` | `client/` | Xóa hoặc triển khai |
| 16 | P3 | Test cũ ở `client/src/engine/__tests__/` chạy bằng runner riêng; `run-tests.js` tự chép lại engine nên không bắt được hồi quy; `ColorHarmonyEngine.test.ts` chỉ export dữ liệu | `client/src/engine/__tests__/` | Chuyển phần còn giá trị sang `client/__tests__/`, xóa phần còn lại |
| 17 | P3 | Hai file compose: `docker-compose.yml` (gốc) và `server/docker-compose.yml` (cũ, lỗi thời) | repo | Xóa bản trong `server/` |
| 18 | P3 | **NestJS ở gốc** (`src/`, `package.json`, `Dockerfile`...) là API bài tập, lẫn với app | gốc | Chuyển vào `demo-nestjs/` |
| 19 | P3 | `skills/` là tài liệu công cụ, không thuộc app; `client/.env` và `server/.env` có thể đang được git theo dõi | gốc | `git rm -r skills/`; `git ls-files '*.env'` rồi `git rm --cached` nếu có |
| 20 | P3 | Thư mục **`Update by version/`** chưa rõ nội dung | gốc | Hỏi người tạo; không xóa mù quáng |
| 21 | P3 | `@app.on_event("startup")` đã bị FastAPI đánh dấu deprecated | `server/main.py` | Chuyển sang lifespan |
| 22 | P3 | CI chạy `test_image_process` cần tải model rembg → chậm hoặc lỗi mạng | `.github/workflows/ci.yml` | Cache thư mục model |
| 23 | P3 | Các test server về auth/`/me`/`/outfit/suggest` còn sót sau khi gỡ tài khoản | `server/tests/` | Xóa hoặc sửa, bỏ header `Authorization` |
| 24 | P2 | Chất lượng tách nền chưa được đánh giá có hệ thống (chỉ thử vài ảnh); ảnh chụp trên người dính tóc/da và làm sai màu chủ đạo | `server/main.py` | Chụp bộ ảnh mẫu 15–20 món, so `u2net` / `isnet-general-use` / `birefnet-general-lite`; thêm gợi ý chụp trải phẳng trên `add-item.tsx`; thêm nút "Dùng ảnh gốc" cả khi tách thành công |

**Đã xử lý** (cập nhật 24/12/2026):
- Backend/AI: nâng cấp **Gemini Vision (`gemini-3.5-flash-lite`, `thinkingLevel=minimal`, chạy song song)**, chuyển tách nền về **`u2net`**, khử ám nâu (`decontaminate=False`), lấp lỗ nhỏ & retry tương phản, sửa phân loại màu `navy`/xanh đậm (tránh nhầm sang đen), chuyển `@app.on_event("startup")` sang `lifespan` (#21), thêm cache model CI (#22), dọn test auth cũ & mở rộng lên `29/29 pytest` (#23).
- Client: sửa `wardrobeStore.loadItems` so sánh `wear_count` (#4), sửa `ImageService.compressAndResize` theo cạnh dài `900px` không phóng to ảnh nhỏ trên web (#6), giữ metadata Gemini khi fallback ảnh gốc, khôi phục thanh đáy **5 tab theo Figma** (`+ Thêm món đồ` ở giữa, nút `Thống kê` ở màn `Lịch sử`), thu gọn bảng màu & đổi câu chữ nhận xét phối đồ tự nhiên.
- Các mục trước đó: banner tách nền lỗi, ẩn thẻ thời tiết khi không có dữ liệu thật, xin quyền camera/vị trí theo ngữ cảnh, toast sau khi lưu món, thông báo thiếu danh mục cụ thể, dòng cứng trong Hồ sơ, màn vào mặc định, nút "Quên mật khẩu".

## 3. Việc dễ làm cho người mới (làm quen code)

1. **#15**: xóa các file rỗng, chạy `npx tsc --noEmit` xem còn ổn không.
2. **#23**: dọn test server còn sót.
3. **#4**: thêm `wear_count` vào phép so sánh của `loadItems`.
4. **#5**: sửa điều kiện thẻ "Lâu rồi chưa mặc nhỉ?".
5. **#7**: cho onboarding một đường vào (lưu cờ "đã xem").
6. **#1**: chống đếm lặp "Xác nhận mặc" và viết test cho `HistoryService`.

## 4. Checklist nghiệm thu trên máy thật

**Khung app**
- [ ] Mở app vào thẳng tab Hôm nay, không có màn đăng nhập
- [ ] Đổi tên hiển thị, tắt mở app vẫn còn

**Gợi ý (Sprint 3)**
- [ ] Chọn bối cảnh → có 2–3 bộ trong < 3 giây, tắt mạng vẫn chạy
- [ ] Mỗi bộ hiện lý do
- [ ] Khóa 1 món → Đổi → món khóa giữ nguyên, bộ mới khác bộ đã xem
- [ ] Xác nhận mặc → hiện trong Lịch sử đúng ngày, `wear_count` tăng

**Thống kê và sự kiện (Sprint 4)**
- [ ] Tab Thống kê hiện số liệu đúng sau vài lần xác nhận mặc
- [ ] "Phối ngay" mở bộ đồ có chứa món bị bỏ quên
- [ ] Thêm sự kiện, đóng mở app vẫn còn; "Lên đồ" cho bộ trang trọng nhất
- [ ] Tủ thiếu giày/quần/đồ trang trọng thì có cảnh báo

**Trạng thái lỗi và tách nền**
- [ ] Tắt server → thêm món → thấy banner, **Dùng ảnh gốc** vẫn lưu được
- [ ] Từ chối vị trí → thẻ thời tiết ẩn, phối đồ vẫn chạy
- [ ] Từ chối camera vĩnh viễn → có nút Mở Cài đặt và lối chọn từ thư viện
- [ ] Thử tách nền áo, quần, giày: không mất ống quần/tay áo, không dính mảnh vụn

Ngưỡng Thống kê (chỉnh ở đầu `InsightService.ts`): ít dùng khi ≥ 30 ngày chưa mặc, hoặc chưa mặc lần nào sau 14 ngày; đề xuất cho đi khi ≥ 120 ngày.

## 5. Hướng phát triển (Phase 2)
Kho mẫu Capsule Basics · lưu phong cách và học gu từ Like/Dislike · màn Cài đặt (xóa dữ liệu, trạng thái quyền) · xuất/nhập sao lưu tủ đồ · thông báo nhắc sự kiện (xem `Design-Notifications.md`).