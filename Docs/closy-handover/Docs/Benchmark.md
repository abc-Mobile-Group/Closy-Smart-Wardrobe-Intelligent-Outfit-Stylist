# Đo thời gian tách nền (`POST /image/process`)

Cách đo (không cần tài khoản):
```bash
python3 server/scripts/benchmark_process.py --url http://localhost:8000 --dir ./sample_photos
```
Chuẩn bị khoảng 10 ảnh đồ thật (.jpg/.png) trong `sample_photos/` (không commit). Lần đầu tải model nên **bỏ qua kết quả lần đầu** (script đã tự bỏ khỏi trung bình). Server giới hạn 20 yêu cầu/phút/IP nên đừng chạy với quá nhiều ảnh trong một phút.

## Điều kiện đo
- Ngày đo: **2026-12-24**
- Máy: **AWS EC2 `t3.medium`** (2 vCPU, 4 GiB RAM, không GPU, Ubuntu 24.04 LTS, region `ap-southeast-1`)
- Model tách nền: **`u2net`** *(đã so sánh trực tiếp với `isnet-general-use`)*
- Vision AI: **Gemini Vision (`gemini-3.5-flash-lite`, `thinkingLevel=minimal`, chạy song song với `rembg`)**
- Ollama: tắt (`OLLAMA_ENABLED=false`)
- Mạng: HTTPS `https://18-140-163-157.sslip.io` (Caddy 2 + Let's Encrypt)

## Kết quả (7/7 ảnh `client/assets/seed` + ảnh không phải trang phục)

| Ảnh thử | Client (s) | Server (s) | Danh mục / Tên AI | Màu | Độ phủ mask | Kết quả tách nền |
| :--- | :---: | :---: | :--- | :--- | :---: | :--- |
| `ao-khoac-o-liu.png` | `4.88` | `4.60` | Áo · Áo sơ mi dài tay ô liu | Ô liu | `48.9%` | Sạch, đủ tay áo |
| `ao-thun-kem.png` | `2.84` | `2.59` | Áo · Áo thun trắng | Trắng | `44.2%` | **Sạch 100%** (khắc phục lỗi `isnet` mất tay áo trái) |
| `chan-vay-den.png` | `3.37` | `3.10` | Váy · Chân váy chữ A đen | Đen | `45.7%` | Sạch, viền sắc |
| `jeans-xanh-dam.png` | `4.10` | `3.89` | Quần · Quần jeans xanh đậm | Xanh đậm | `47.1%` | Sạch, đúng màu `navy` |
| `quan-kaki-be.png` | `4.24` | `3.99` | Quần · Quần tây be | Be | `48.1%` | Sạch, đủ 2 ống |
| `sneaker-trang.png` | `5.32` | `5.09` | Giày · Giày sneaker trắng | Trắng | `48.6%` | Sạch, đủ 2 chiếc |
| `so-mi-trang.png` | `3.52` | `3.28` | Áo · Áo sơ mi trắng | Trắng | `49.0%` | Sạch, không ám nâu |
| *Hình tròn xanh lá (không phải đồ)* | `3.75` | — | Từ chối (`is_clothing: false`) | — | — | Đúng kỳ vọng |

*Lưu ý so sánh trên ảnh lớn `900×1100` (tổng thời gian cả `rembg` + Gemini): trước khi tối ưu song song & `thinkingLevel=minimal`, riêng Gemini có thể tốn ~13s; sau tối ưu còn ~`3.1s–4.0s` trên CPU `t3.medium`.*

## Kết luận
- **`u2net`** cho chất lượng ổn định hơn hẳn `isnet-general-use` trên đồ kem/trắng (`ao-thun-kem.png` nguyên vẹn 2 tay áo) và chạy **nhanh hơn ~2.5 lần** trên CPU (`1.1–1.3s` so với `3.0s`).
- Tắt `decontaminate=False` kết hợp `keep_main_blobs` (lấp lỗ nhỏ + cắt halo) giúp loại bỏ vết ám nâu trên vải sáng màu.
- Cần bổ sung thêm một lượt đo trên **15–20 ảnh chụp thực tế từ điện thoại Android** khi chạy QA trên bản APK.