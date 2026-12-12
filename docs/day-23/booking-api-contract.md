# Booking API v1

| Method và đường dẫn | Quyền | Ý nghĩa |
|---|---|---|
| GET /parking/availability | Phiên đăng nhập | lot=MAIN, startAt/endAt ISO 8601, trả slot và available |
| POST /bookings | Phiên + CSRF | slotId, vehicleType, startAt, endAt, requestKey UUID. 201 kể cả replay hợp lệ |
| GET /bookings/me | Phiên đăng nhập | Phân trang từ 0, size 1–100, chỉ owner |
| GET /bookings/{id} | Owner hoặc ADMIN | Chi tiết và deadline |
| POST /bookings/{id}/confirm | Owner hoặc ADMIN + CSRF | Xác nhận PENDING còn hạn |
| POST /bookings/{id}/cancel | Owner hoặc ADMIN + CSRF | Hủy PENDING/CONFIRMED còn hạn |
| GET /admin/bookings | ADMIN | Danh sách phân trang |

Prefix `/api/v1`. Dùng `Errors` hiện có với 400 dữ liệu sai, 404 không thấy/owner khác, 409 slot bị vô hiệu hóa, khoảng bị giữ, xung đột trạng thái hoặc request key tái dùng với payload khác. [Kiến trúc và giới hạn](booking-architecture.md).
