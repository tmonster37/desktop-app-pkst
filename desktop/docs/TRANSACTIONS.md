# Day 11 — Giao dịch

Màn `/transactions` đọc `GET /renewal-orders` cho USER/ADMIN với phân trang, trạng thái và khoảng ngày; ADMIN xem thêm `GET /admin/payment-receipts`. Đơn được lọc theo `createdAt`, biên nhận theo `receivedAt`. Modal chi tiết chỉ hiển thị các trường đã xác minh trong DTO. Số tiền định dạng theo `amountVnd` và `currency` từ Backend.

`PENDING` chưa phải thanh toán; `PAID` và `renewalAppliedAt` là hai trạng thái khác nhau. Màn hình không tạo đơn, đối soát, kích hoạt thanh toán hoặc thử tiền thật. Backend không có search text tự do cho đơn/biên nhận; các filter hỗ trợ là ID, trạng thái và ngày theo [QueryService](../../backend/src/main/java/vn/parking/common/QueryService.java).
