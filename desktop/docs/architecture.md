# Khảo sát kiến trúc hiện tại

Ngày khảo sát: 2026-12-03. Đây là kết quả đọc mã nguồn trong repository, không phải xác nhận hệ thống đã chạy.

## Các thành phần

| Thành phần | Vị trí | Ghi nhận |
| --- | --- | --- |
| Web | `frontend/` | Next.js, React, TypeScript. Giao diện chính ở `src/components/ParkingApp.tsx`; API client ở `src/lib/api.ts`. |
| Backend | `backend/` | Spring Boot, Java 21 theo `pom.xml` và README; REST API tại `/api/v1`; PostgreSQL qua JPA/Flyway. |
| Firmware | `firmware/SPS_24_Doi_Cong/` | ESP32 đọc RFID/cảm biến, gửi heartbeat và access event tới backend qua HTTP. |
| Desktop | `desktop/` | Bộ khung Electron + React + TypeScript + electron-vite; chưa tích hợp backend. |

## Luồng hiện tại

Web gọi đường dẫn tương đối `/api/v1/...` với `credentials: include`. Next.js rewrite tới backend qua `API_INTERNAL_URL` (mặc định `http://127.0.0.1:8080`); Docker dùng Nginx proxy. Đăng nhập dùng session cookie của Spring Security. Các request thay đổi dữ liệu lấy token từ `GET /api/v1/auth/csrf` và gửi lại bằng tên header do API trả về. Không tìm thấy cơ chế Bearer token trong Web. Vì vậy Desktop cần thiết kế rõ cách quản lý cookie, CSRF và địa chỉ backend trước khi tích hợp; không thể sao chép API client Web nguyên trạng sang `file://`.

Backend có các nhóm auth, users, cards, parking, devices, payments. `SecurityConfig` yêu cầu quyền ADMIN cho `/api/v1/admin/**`. Firmware dùng `/api/v1/device/heartbeats` và `/api/v1/device/access-events`; đây là giao diện dành cho thiết bị, không phải Desktop.

## Tái sử dụng

Có thể tham khảo UI, nhãn trạng thái và cách trình bày dữ liệu ở `ParkingApp.tsx`, các kiểu dữ liệu qua `docs/openapi.yaml`, cùng quy tắc API/CSRF ở `frontend/src/lib/api.ts`. Cần xác minh contract thực tế trước khi chuyển mã sang Desktop. Desktop chỉ gọi backend qua API, không truy cập database hay điều khiển cổng trực tiếp.
