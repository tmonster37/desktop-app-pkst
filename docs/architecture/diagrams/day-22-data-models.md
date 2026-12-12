# ERD PostgreSQL Day 22

## V1 và V2 — IMPLEMENTED

V2 giữ nguyên quan hệ và cột của V1, bổ sung CHECK với closure fields của parking_sessions.

```mermaid
erDiagram
 USERS ||--o{ CARDS : owns
 USERS ||--o{ PARKING_SESSIONS : owner_snapshot
 CARDS ||--o{ PARKING_SESSIONS : uses
 PARKING_LOTS ||--o{ PARKING_SESSIONS : hosts
 PARKING_LOTS ||--o{ PARKING_SLOTS : contains
 DEVICES ||--o{ PARKING_SLOTS : reports
 DEVICES ||--o{ DEVICE_BOOTS : restarts
 DEVICES ||--o{ ACCESS_EVENTS : sends
 PARKING_SESSIONS o|--o{ ACCESS_EVENTS : references
 CARDS o|--o{ ACCESS_EVENTS : references
 USERS ||--o{ RENEWAL_ORDERS : creates
 CARDS ||--o{ RENEWAL_ORDERS : renews
 RENEWAL_PACKAGES ||--o{ RENEWAL_ORDERS : selected
 RENEWAL_ORDERS o|--o{ PAYMENT_RECEIPTS : matched
 RENEWAL_ORDERS ||--o| CARD_RENEWALS : applies
```

Xem FK composite card–renewal order và audit fields trong [data dictionary](../../day-22/data-dictionary.md).

## Mô hình mục tiêu — PROPOSED

```mermaid
erDiagram
 PARKING_SITE ||--o{ PARKING_LOT : contains
 PARKING_LOT ||--o{ PARKING_ZONE : contains
 PARKING_ZONE ||--o{ PARKING_SLOT : contains
 PARKING_SITE ||--o{ MEMBERSHIP : grants
 USER ||--o{ MEMBERSHIP : holds
 USER ||--o{ VEHICLE : owns
 VEHICLE ||--o{ BOOKING : reserves
 PARKING_LOT ||--o{ BOOKING : hosts
 PARKING_SLOT o|--o{ BOOKING : optionally_assigned
 BOOKING o|--o| PARKING_SESSION : check_in
 PRICING_POLICY ||--o{ FEE_SNAPSHOT : versions
 PARKING_SESSION ||--o| FEE_SNAPSHOT : charges
 FEE_SNAPSHOT ||--o{ SESSION_PAYMENT : reconciles
 PARKING_ZONE ||--o{ DEVICE : assigned
 DEVICE ||--o{ TELEMETRY : reports
 DEVICE ||--o{ COMMAND : executes
 DEVICE ||--o{ RECOGNITION : captures
 PARKING_SESSION o|--o{ RECOGNITION : resolves
```

Bản mục tiêu cần site-scoped RBAC, quy tắc giữ capacity/slot, idempotency, giới hạn lưu telemetry và retention hình ảnh.
