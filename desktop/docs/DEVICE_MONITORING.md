# Day 11 — Thiết bị IoT

Màn `/devices` dành ADMIN, đọc `GET /api/v1/admin/devices` qua bridge có sẵn. Backend hiện trả danh sách chi tiết với `code`, `status` (`ONLINE`, `OFFLINE`, `NEVER_SEEN`), `lastSeenAt`, `serverTime`, `firmwareVersion`, `currentBootId`, `uptimeMs`. Màn hình tìm và lọc trên danh sách nhận được, hiển thị số thiết bị theo trạng thái và modal chi tiết. Endpoint này không có phân trang hoặc API chỉnh sửa.

Trạng thái do [DeviceService](../../backend/src/main/java/vn/parking/devices/DeviceService.java) tính từ heartbeat (ngưỡng 15 giây); kết nối Backend được hiển thị riêng. Không suy diễn tình trạng từng cảm biến, không điều khiển cổng. Polling nghiệp vụ thuộc Day 13.
