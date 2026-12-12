# Schema hiện tại

| Bảng | JPA | Mục đích | Tham chiếu tới | Được tham chiếu bởi |
|---|---|---|---|---|
| `users` | `User` | Danh tính người dùng và trạng thái | — | cards, renewal_orders, parking_sessions |
| `cards` | `Card` | Thẻ RFID và chủ thẻ | users | renewal_orders, card_renewals, parking_sessions, access_events |
| `renewal_packages` | `RenewalPackage` | Gói gia hạn | — | renewal_orders |
| `renewal_orders` | `RenewalOrder` | Đơn gia hạn và snapshot giá | cards, renewal_packages, users | payment_receipts, card_renewals |
| `payment_receipts` | `PaymentReceipt` | Receipt đã xác minh | renewal_orders | — |
| `card_renewals` | `CardRenewal` | Kết quả áp dụng gia hạn | cards, renewal_orders | — |
| `parking_lots` | `ParkingLot` | Cấu hình sức chứa bãi | — | parking_sessions, parking_slots |
| `parking_sessions` | `ParkingSession` | Phiên vào ra theo thẻ và bãi | cards, parking_lots, users | access_events |
| `access_events` | `AccessEvent` | Quyết định quét của thiết bị | cards, devices, parking_sessions | — |
| `devices` | `Device` | Registry, firmware và heartbeat gần nhất | — | access_events, device_boots, parking_slots |
| `device_boots` | `DeviceBoot` | Trình tự sự kiện theo boot | devices | — |
| `parking_slots` | `ParkingSlot` | Vị trí và lần cảm biến báo gần nhất | devices, parking_lots | — |
| `audit_logs` | `AuditLog` | Audit thao tác quản trị | — | — |

Flyway quản lý thêm `flyway_schema_history`. `provider_order_code_seq` cấp số đơn provider. Xem [cột, default, constraints và index](data-dictionary.md).
