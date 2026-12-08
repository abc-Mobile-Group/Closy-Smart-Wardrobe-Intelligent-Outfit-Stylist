# 03. Kiến trúc

## 1. Bức tranh tổng thể

```mermaid
flowchart LR
  subgraph Phone["Điện thoại (Expo app)"]
    UI["Màn hình (expo-router)"] --> ST["Zustand stores"]
    ST --> SV["Services"]
    SV --> RP["Repositories"]
    RP --> DB[("SQLite closy.db")]
    RP --> FS[("Thư mục ảnh wardrobe/")]
    SV --> EN["Engine: ColorHarmony, suggest, swap"]
  end
  subgraph Server["Laptop (Docker hoặc uvicorn)"]
    API["FastAPI main.py"] --> RL["Giới hạn tốc độ theo IP"]
    API --> RB["rembg: tách nền"]
    API --> KM["K-Means: màu chủ đạo"]
    API --> OL["Ollama Gemma (tùy chọn)"]
  end
  SV -- "HTTPS" --> API
  TUN["Cloudflare Tunnel"] --- API
```

**Nguyên tắc:** phần lớn logic nằm ở **client**. Server **không có tài khoản, không có cơ sở dữ liệu**; chỉ làm một việc: xử lý ảnh.

| Dữ liệu | Nằm ở đâu | Gửi lên server? |
| :--- | :--- | :---: |
| Tủ đồ, lịch sử mặc, sự kiện | SQLite trên điện thoại | ❌ |
| Ảnh món đồ (đã tách nền) | Thư mục `wardrobe/` trên điện thoại | ❌ (chỉ gửi **một lần** để tách nền, server không lưu) |
| Việc tính gợi ý | Engine trên điện thoại | ❌ |
| Tên hiển thị (tùy chọn) | SecureStore (Android) / localStorage (web) | ❌ |
| Vị trí GPS | Dùng để hỏi thời tiết Open-Meteo, **không lưu** | Gửi tọa độ tới Open-Meteo |

Hệ quả của việc không có tài khoản: **không có sao lưu, đổi máy là mất tủ đồ**; gỡ app là mất dữ liệu.

## 2. Client (`client/`)

### Phân lớp (giữ đúng hướng gọi này)