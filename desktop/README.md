# MAIN Smart Parking Desktop

Ứng dụng Windows dự kiến dùng Electron, React, TypeScript và Vite để quản lý hệ thống MAIN Smart Parking. Desktop tái sử dụng Spring Boot REST API; không truy cập PostgreSQL trực tiếp.

## Trạng thái

Desktop mở màn hình đăng nhập trước. Sau khi Spring Boot xác minh phiên, Desktop mở Tổng quan với thanh bên, theme và các màn hình nền tảng. Xem [layout](docs/APP_LAYOUT.md), [routing](docs/ROUTING.md) và [tiến độ](../docs/PROJECT_STATUS.md).

Phiên dùng cookie trong bộ nhớ Electron Main. Reload xác minh lại `/me`; mở ứng dụng mới cần đăng nhập lại. Menu và route quản trị dựa trên role backend; xem [xác thực](docs/AUTHENTICATION.md) và [ma trận quyền](../docs/PERMISSIONS.md). Day 07 đã kiểm chứng với Spring Boot thật và bản Windows unpacked; xem [bằng chứng](../docs/TESTING.md).

## Cấu trúc

- `src/main`: Electron main process, tạo cửa sổ.
- `src/preload`: bridge giữa main và renderer.
- `src/renderer`: React UI.

## Chạy bộ khung

Yêu cầu Node.js và npm. Trên PowerShell có thể dùng `npm.cmd` nếu chính sách thực thi chặn `npm.ps1`.

```powershell
npm.cmd ci
npm.cmd run dev
```

`npm.cmd run build` kiểm tra TypeScript và tạo bundle. Đây chưa phải bộ cài Windows.

Sau khi build, chạy `npm.cmd exec -- electron scripts/smoke.mjs` để kiểm tra cửa sổ, sandbox, IPC và chính sách điều hướng trên Windows. Dùng terminal Windows thông thường khi chạy kiểm tra này.

Ở chế độ phát triển, chọn **Phát triển → Bộ giao diện** trong thanh bên để mở Component Showcase. Xem [Design System](docs/DESIGN_SYSTEM.md) và [kiểm thử](../docs/TESTING.md).

## Kết nối Spring Boot

Desktop tự kết nối `https://main-parking-api.onrender.com` khi mở bình thường. Màn hình đăng nhập hiển thị trạng thái và có nút **Kiểm tra lại**. Sau khi đăng nhập, **Cài đặt → Kết nối backend** có thêm thông tin chẩn đoán. Khi phát triển hoặc kiểm thử với Compose, có thể đặt `PARKING_API_BASE_URL=http://127.0.0.1:3000` trong lệnh khởi chạy. Xem [đăng nhập](docs/AUTHENTICATION.md) và [cấu hình API](docs/API_INTEGRATION.md).

## Hệ thống Web hiện tại

Xem [README gốc](../README.md). Repository có `scripts/start-local.ps1` cho Windows hoặc `compose.yaml` cho Docker. Ngày 2026-12-03, Docker Compose đã build và chạy cả bốn service; Web tại `http://localhost:3000` trả HTTP 200. Đường chạy local không dùng Docker vẫn cần Maven Wrapper hợp lệ hoặc Maven cài sẵn.
## Dashboard Day 08

Dashboard dùng dữ liệu Spring Boot cho chỗ đỗ, thẻ RFID còn hiệu lực, trạng thái thiết bị và hoạt động theo vai trò. Xem [kiến trúc, mapping KPI và giới hạn](docs/DASHBOARD.md).

## Parking Monitor Day 09

Mở **Bãi đỗ xe** để xem sơ đồ, danh sách và chi tiết từng vị trí. Xem [nguồn dữ liệu và hướng dẫn kiểm tra](docs/PARKING_MONITOR.md).

## Trạng thái Day 12–14

- **Day 12 (Tích hợp & Nghiệm thu):** Hoàn tất đối chiếu 11 màn hình, CRUD Users/RFID thật và đồng bộ Web–Desktop ([INTEGRATION_AUDIT](docs/INTEGRATION_AUDIT.md), [API_INTEGRATION](docs/API_INTEGRATION.md)).
- **Day 13 (Live Monitoring):** Tích hợp TanStack Query polling tuần tự (3s/10s), adaptive backoff, `Retry-After` và connection recovery ([LIVE_MONITORING](docs/LIVE_MONITORING.md)).
- **Day 14 (Native Windows & Data Export):** Hoàn thành Single Instance Lock, System Tray, Windows Notifications, Background Monitoring (tùy chọn), Save Dialog CSV Export, Window Bounds Persistence, Keyboard Shortcuts và Application Logger ([NATIVE_FEATURES](docs/NATIVE_FEATURES.md)). Excel XLSX là hạng mục tùy chọn (**NOT STARTED**).
