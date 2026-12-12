# Spring Boot modular monolith

Giữ package theo nghiệp vụ hiện tại. Bổ sung một boundary cụ thể: `GET /cards/{id}` đi qua `CardService.details` với transaction chỉ đọc, xác minh owner trước khi chiếu DTO. Luồng list tiếp tục dùng `QueryService`. Giữ các thao tác payment và firmware riêng qua controller chuyên trách.

```mermaid
flowchart LR
  W[Web] --> A[Spring Security và REST]
  D[Electron Main] --> A
  E[ESP32] --> B[Device REST]
  A --> S[Services nghiệp vụ]
  B --> S
  S --> P[(PostgreSQL)]
  B --> R[Realtime invalidation]
  R --> D
```

Health Actuator chỉ bind loopback cổng quản trị mặc định 8081, exposure health, details never. Server dùng Hikari lock timeout 5 giây, JPA validate, Flyway migration. [Ranh giới module](module-boundaries.md) · [Quyết định realtime](transaction-strategy.md)
