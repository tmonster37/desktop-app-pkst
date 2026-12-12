# Ranh giới module

| Package | Trách nhiệm |
|---|---|
| auth | Session, CSRF, SecurityConfig, Actor, giới hạn đăng ký, trace |
| users / cards | Identity người dùng, sở hữu, cấp và vô hiệu thẻ |
| parking | Capacity, projection occupancy, hiệu chỉnh phiên |
| devices | Khóa thiết bị, heartbeat, thứ tự boot/sequence, quyết định lượt IN/OUT |
| payments | Đơn gia hạn, gateway mock/PayOS, receipt và đối soát |
| audit | Nhật ký thao tác nghiệp vụ |
| realtime | Handshake theo session, giới hạn socket, heartbeat và invalidation |
| common / model | DTO đọc và persistence dùng chung. WebController còn điều phối nhiều nhóm |

```mermaid
flowchart LR
  WebController --> CardService --> Store
  WebController --> QueryService --> Store
  DeviceController --> DeviceService --> Store
  DeviceController --> ParkingRealtime
  PaymentController --> PaymentService --> Store
```

Booking, pricing theo phiên, phương tiện, đa site, notification và AI là ranh giới dự kiến. Tách dần controller theo nhu cầu. Chưa đánh giá N+1 bằng query trace hoặc thực hiện kiểm tra cycle tự động.
