# Day 10 — Quản lý RFID

Màn `/cards` đọc `GET /api/v1/cards` với search UID, effectiveStatus và paging. ADMIN có form gán thẻ qua `POST /api/v1/admin/cards` và khóa/mở qua `PATCH /api/v1/admin/cards/{id}/status`. Main xác minh IPC, dùng CSRF theo phiên và kiểm DTO phản hồi. Form kiểm UID 4/7/10 byte hex, UUID chủ thẻ, lý do 10–500 ký tự; backend quyết định cuối cùng về UID trùng, thẻ ENABLED và phiên đang mở.

Backend không có endpoint sửa UID/chủ thẻ sau khi tạo. Gia hạn dùng luồng đơn hàng/thanh toán riêng và chưa nối trong màn Day 10. Trạng thái hiệu lực khác trạng thái ENABLED/BLOCKED lưu trên thẻ. Không tự đổi trạng thái UI trước phản hồi backend.
