# Danh mục API cho Desktop

Nguồn: `backend/src/main/java/vn/parking/{auth,common,payments,devices}` và `frontend/src/lib/api.ts`, khảo sát 2026-12-03. Base URL Web: `/api/v1`; backend local mặc định `http://127.0.0.1:8080/api/v1`. Kiểm thử live qua Docker Compose và proxy `http://127.0.0.1:3000/api/v1`: đăng nhập admin bằng session cookie và CSRF thành công. **Số nhóm API kiểm thử thành công: 9/9 (HTTP 200).**

| Nghiệp vụ trong kế hoạch | Method và endpoint tìm thấy | Quyền | Kiểm thử live |
| --- | --- | --- | --- |
| Đăng nhập | `POST /auth/login` (trước đó `GET /auth/csrf`) | Công khai | 200, 200 |
| Người dùng hiện tại | `GET /me` | Đăng nhập | 200 |
| Vị trí đỗ xe | `GET /parking/occupancy` | Đăng nhập | 200 |
| Lịch sử xe ra/vào | `GET /parking/sessions` | Đăng nhập | 200 |
| Thẻ RFID | `GET /cards` | Đăng nhập | 200 |
| Người dùng | `GET /admin/users` | ADMIN | 200 |
| Thiết bị IoT | `GET /admin/devices`; `GET /devices/summary` | ADMIN; đăng nhập | 200, 200 |
| Nhật ký quét thẻ | `GET /admin/access-events` | ADMIN | 200 |
| Lịch sử thanh toán | `GET /admin/payment-receipts`; `GET /renewal-orders` | ADMIN; đăng nhập | 200, 200 |

API còn có `POST /auth/logout`, cập nhật hồ sơ, quản lý thẻ/người dùng, gia hạn và đối soát thanh toán. Xem `docs/openapi.yaml` ở gốc repository để biết schema; cần đối chiếu với response live trước khi triển khai Desktop.

## Cách kiểm thử khi backend chạy

1. Gọi `GET /api/v1/auth/csrf`, giữ cookie phiên và token/header trả về.
2. `POST /api/v1/auth/login` với JSON `{ "username": "...", "password": "..." }`, cookie và header CSRF.
3. Gọi 8 nhóm GET còn lại với cùng cookie. Dùng tài khoản ADMIN cho endpoint `/admin/**`.
4. Ghi HTTP status, response JSON (không lưu dữ liệu nhạy cảm), lỗi và thời điểm thử vào bảng trên. Không đánh dấu thành công chỉ vì endpoint tồn tại trong mã.

Trong lần kiểm tra đầu, đường chạy local dừng ở Maven Wrapper vì thiếu `.mvn/wrapper/maven-wrapper.properties`. Sau khi Docker Desktop hoạt động, `docker compose up -d --build` hoàn tất; `db` healthy, `backend`, `frontend`, `proxy` đều Up. Web trả HTTP 200. Các kiểm tra trên chỉ xác nhận phản hồi của API với tài khoản admin; chưa kiểm tra nội dung từng response hoặc luồng thao tác giao diện.
