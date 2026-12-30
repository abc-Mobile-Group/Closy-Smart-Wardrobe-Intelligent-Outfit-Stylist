# 01. Tổng quan

Closy là app quản lý tủ đồ và gợi ý phối đồ cho người 18–26 tuổi. Không có tài khoản; dữ liệu nằm trên điện thoại.

**Luồng chính:** thêm món → chọn bối cảnh → xem tối đa 3 bộ kèm lý do → khóa/đổi món → xác nhận mặc → xem lịch sử.

| Màn hình | File trong `client/app/` |
| :--- | :--- |
| Hôm nay | `(tabs)/today.tsx` |
| Tủ đồ | `(tabs)/wardrobe.tsx` |
| Thêm món | `add-item.tsx` |
| Phối đồ | `(tabs)/suggest.tsx` |
| Chi tiết bộ | `outfit-detail.tsx` |
| Lịch sử | `(tabs)/history.tsx` |
| Tổng quan 7/30 ngày | modal `components/WearOverviewModal.tsx`, mở từ Lịch sử |
| Tìm đồ hợp | `match.tsx`, mở từ Tủ đồ |
| Sự kiện (Phase 2) | `events.tsx` |
| Onboarding (chưa có đường vào) | `onboarding.tsx` |

## Thuật ngữ
- **Danh mục:** Áo, Quần, Váy, Đầm, Giày.
- **Bối cảnh:** Đi học, Đi làm, Đi chơi, Hẹn hò; thêm "Sự kiện quan trọng".
- **Độ lịch sự:** 1 rất thoải mái, 2 thoải mái, 3 gọn gàng, 4 lịch sự, 5 trang trọng.
- **Local-first:** gợi ý tính trên máy, không cần mạng.
