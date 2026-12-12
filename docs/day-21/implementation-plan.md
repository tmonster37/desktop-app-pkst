# Day 21 — Kiến trúc Server

1. Khóa baseline và lập sơ đồ ranh giới auth, cards, parking, devices, payments và audit từ code Spring Boot dự kiến modular monolith.
2. Kiểm controller/DTO validation, quyền theo owner và site, traceId, API v1 compatibility, phiên/CSRF và credentials thiết bị.
3. Rà transaction, constraints PostgreSQL và Flyway. Chuẩn bị test concurrency và migration trên DB cô lập, backup/restore trước staging.
4. Hợp nhất event sau commit, schema version, snapshot và reconnect cho WebSocket; thiết kế MQTT adapter, ACL/TLS và replay nếu cần.
5. Kiểm readiness/liveness, cấu hình theo môi trường, log và secret. Tách HTTPS/WSS staging khỏi production, xác minh quyền trước deploy.
6. Nghiệm thu bằng Maven verify, contract, test HTTP/WS và Compose riêng. Chuyển các release blockers Windows còn mở vào backlog có chủ sở hữu.
