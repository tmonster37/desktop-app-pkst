# Hợp đồng lỗi

`Errors` xử lý Problem, JSON/DTO không hợp lệ và lỗi DB. Security xử lý 401/403 bằng cùng thân lỗi. `RequestGuard` tạo trace ID server-side và gắn `X-Trace-Id`. JSON hiện có `code`, `message`, `fieldErrors`, `traceId`; lỗi thanh toán có thể kèm `orderId`. Giữ nguyên cấu trúc client. Log metadata method, path, status, thời lượng; response lỗi DB dùng message chung. Chưa chuẩn hóa chi tiết từng field cho mọi DTO.
