# Event contract v1

`/api/v1/realtime/parking` là một stream đọc cho bãi hiện có. Spring Security xác thực JSESSIONID ở handshake. Application heartbeat có `eventType=heartbeat`, `schemaVersion=1`. Envelope invalidation có `eventType=parking.slot.updated`, schemaVersion 1, UUID eventId, occurredAt UTC và sequence tăng trong mỗi process. Payload nghiệp vụ nằm ở REST, quyền đọc tiếp tục kiểm tại server. Sequence giúp bỏ trùng/cũ trong mỗi socket. Khi kết nối lại, client tải snapshot REST. Không có durable replay hay cam kết exactly-once.

[Đối chiếu Day 16](../day-17/07-realtime-readiness.md). Các event session lifecycle, vehicle, payment, device alerts, gate, reservation và dashboard metrics riêng vẫn là đề xuất. Snapshot tổng hợp và status heartbeat có đường invalidation hiện tại. Site/resource/correlation ID cần bổ sung trước khi có nhiều bãi hoặc domain event mang dữ liệu riêng. Outbox và broker là bài toán rollout riêng.
