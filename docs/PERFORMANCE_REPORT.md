# Day 15 — Performance & Stability Baseline Report

Ngày 08-12-2026 · Môi trường đo: Windows 11 local stack (`Spring Boot + PostgreSQL + Next.js 16.5.1` trên `http://localhost:3000`, Electron `44.12.1`).

## 1. Thời gian phản hồi API thực tế (10 request tuần tự có session ADMIN)

| Endpoint | p50 Latency | Max Latency | Ghi chú |
| --- | ---: | ---: | --- |
| `GET /api/v1/auth/csrf` | 6.22 ms | 6.72 ms | Health probe & cấp CSRF |
| `GET /api/v1/parking/occupancy` | 7.26 ms | 13.67 ms | Dùng chung giữa Dashboard, Parking Monitor, Reports |
| `GET /api/v1/admin/devices` | 6.64 ms | 12.17 ms | Danh sách thiết bị IoT |
| `GET /api/v1/cards?page=0&size=20` | 11.61 ms | 12.80 ms | Danh sách thẻ phân trang |
| `GET /api/v1/admin/users?page=0&size=20` | 7.59 ms | 9.51 ms | Danh sách người dùng phân trang |

## 2. Hiệu năng & Độ ổn định bộ nhớ Electron Desktop

| Chỉ số đo | Kết quả thực tế | Phương pháp đo |
| --- | ---: | --- |
| Cold Startup (`electron.launch` → render `<h1>` đầu tiên) | **1,581.0 ms** | Playwright `_electron.launch` (`out/main/index.js`) |
| `usedJSHeapSize` trước chu kỳ chuyển màn hình | **11.35 MB** | `performance.memory` sau khi đăng nhập Dashboard |
| `usedJSHeapSize` sau **14 lần** chuyển màn hình qua 7 route | **11.35 MB** | Lặp 2 vòng × 7 route (`Bãi đỗ xe` → `Tổng quan`) |
| `totalJSHeapSize` trước / sau 14 lần chuyển màn | **15.35 MB / 15.35 MB** | Không phát hiện rò rỉ bộ nhớ Renderer |
| Shared Occupancy Query (Parking Monitor → Reports) | **≤ 1 request** | Kiểm chứng tự động trong `desktop-app.spec.ts` |

## 3. Lưu ý về kiến trúc Polling & Giới hạn

- Desktop dùng HTTP Polling qua TanStack Query (mặc định `3.000 ms` cho bãi đỗ, `10.000 ms` cho thiết bị/hoạt động, tối thiểu `15.000 ms` khi bật Background Monitoring lúc cửa sổ ẩn). Hệ thống **không** tuyên bố real-time push tức thời; độ trễ đầu-cuối phụ thuộc chu kỳ heartbeat ESP32 (`5s` định kỳ / `1s` khi đổi slot) + chu kỳ polling Desktop + RTT mạng.
- Chưa thực hiện stress/load testing tải cao bằng k6 trên đa kết nối đồng thời (**NOT TESTED**; chỉ đo baseline trên stack local đơn máy).
