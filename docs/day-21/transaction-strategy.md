# Transaction và realtime

DeviceService giữ transaction cho lượt quét/heartbeat, lấy khóa bãi và kiểm tra thứ tự boot/event trước ghi. Partial unique index bảo vệ phiên OPEN theo thẻ và owner. ParkingService.correct lấy khóa bãi → owner → thẻ → phiên. PaymentService và constraints bảo vệ retry theo idempotency key và receipt. Không gán slot vào phiên. Capacity là số phiên và tín hiệu cảm biến theo quy tắc backend.

```mermaid
flowchart LR
  R[Request] --> L[Khóa và kiểm tra] --> W[Ghi dữ liệu và audit] --> C[Commit]
  W --> X[Rollback khi lỗi]
  C --> H[Heartbeat accepted] --> I[Coalesce invalidation] --> S[WebSocket] --> G[REST snapshot]
```

DeviceController gọi realtime sau khi transactional service trả về. Envelope v1 gồm event ID, time, sequence và event type. Giữ invalidate theo trạng thái, client refresh bằng REST. Chưa dùng outbox cho tín hiệu phục hồi được bằng snapshot. Cân nhắc outbox khi booking/thanh toán yêu cầu delivery bền, idempotency và replay.
