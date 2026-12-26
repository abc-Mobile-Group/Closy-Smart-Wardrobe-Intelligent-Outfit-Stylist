# Benchmark `POST /image/process`

```bash
python3 server/scripts/benchmark_process.py --url <URL> --dir ./sample_photos --delay 3.2
```

**Đo ngày 24/12/2026** (số của nhóm, chưa đo lại): EC2 `t3.medium`, `u2net`, Gemini `gemini-3.5-flash-lite`, Ollama tắt.

| Ảnh | Client (s) | Server (s) |
| :--- | :-: | :-: |
| ao-khoac-o-liu | 4.88 | 4.60 |
| ao-thun-kem | 2.84 | 2.59 |
| chan-vay-den | 3.37 | 3.10 |
| jeans-xanh-dam | 4.10 | 3.89 |
| quan-kaki-be | 4.24 | 3.99 |
| sneaker-trang | 5.32 | 5.09 |
| so-mi-trang | 3.52 | 3.28 |
| Ảnh không phải đồ (bị từ chối) | 3.75 | — |

`u2net` giữ đủ tay áo ở ảnh áo kem, trong khi `isnet-general-use` bị mất.
**Còn thiếu:** 15–20 ảnh chụp thật bằng điện thoại.
