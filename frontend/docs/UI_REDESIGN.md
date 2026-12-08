# Báo cáo Tái thiết kế UI/UX — MAIN Smart Parking Website

**Ngày hoàn thành:** 08-12-2026  
**Nhánh:** `feature/web-ui-ux-redesign`

## 1. Tóm tắt nâng cấp

- **Nhận diện & Theme:** chuyển sang bảng màu Modern Enterprise SaaS đồng bộ với Desktop App (`#4F46E5` Indigo, `#111827` Sidebar, `#06B6D4` Accent), hỗ trợ đầy đủ **Light / Dark / System Mode** không nhấp nháy khi tải trang.
- **Điều hướng & Responsive:** thêm khả năng thu gọn Sidebar trên Desktop (`256px` ↔ `76px`), thay thế thanh icon 74px cố định trên Mobile bằng **Navigation Drawer** kèm backdrop, sửa toàn bộ lỗi chữ siêu nhỏ `6px–9px` và lỗi tràn ngang đến `320×568`.
- **Màn hình mới & nâng cấp:**
  - **Auth (`/login`, `/register`):** split-screen hiện đại với điểm nhấn hệ thống, nút hiện/ẩn mật khẩu và ThemeSwitcher.
  - **Dashboard (`/dashboard`):** KPI động theo `capacity` thật từ Backend (không hardcode `/ 3`), `OccupancyDonut` (Recharts), sơ đồ bãi xe liên kết sang `/parking`, và `Thao tác nhanh` theo vai trò.
  - **Parking Monitor (`/parking`):** trung tâm giám sát có tìm kiếm mã vị trí, lọc trạng thái, chuyển đổi Map/List và panel Chi tiết vị trí (`reportedState`, `reportedAt`).
  - **Reports (`/reports`):** bộ lọc ngày, KPI `totalElements`, `ActivityBarChart` (Recharts), `OccupancyDonut` và xuất CSV.
  - **Devices (`/admin/devices`):** thống kê Online/Offline/Chưa kết nối, tìm kiếm/lọc, chuyển đổi Grid/Table.
  - **Audit (`/admin/audit`), Events, History, Payments, Users, Cards:** sửa lỗi crash `JSON.parse(null)` trên Audit modal, bổ sung avatar initials cho Users và xuất CSV (UTF-8 BOM, chống formula injection).
  - **Profile & Settings (`/profile`, `/settings`):** chia 3 tab (`Thông tin cá nhân`, `Bảo mật & Mật khẩu`, `Giao diện & Hiển thị`).

## 2. Ảnh Before / After (`frontend/docs/screenshots/`)

- Before: `before-login-desktop.png`, `before-login-mobile.png`, `before-dashboard-desktop.png`, `before-dashboard-mobile.png`.
- After: `after-login-desktop.png`, `after-login-mobile.png`, `after-dashboard-desktop.png`, `after-dashboard-dark.png`, `after-dashboard-mobile.png`, `after-parking-desktop.png`, `after-reports-desktop.png`.

## 3. Kết quả kiểm thử trên Backend & PostgreSQL thật

- `npm run typecheck` & `npm run build`: **PASS**.
- `npx playwright test` (`tests/parking.spec.ts`): **4/4 PASS (59.3s)** trên Spring Boot + PostgreSQL thật.
- Kiểm tra Responsive (`1920×1080`, `1440×900`, `1366×768`, `1024×768`, `768×1024`, `390×844`, `320×568`), Dark Mode, Mobile Drawer, Accessibility (`a11yEmptyButtons = 0`) và Console/Page errors (`0`): **PASS**.
