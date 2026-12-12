# Kiểm thử Day 21–22

| Working dir và lệnh | Kỳ vọng | Exit | Bằng chứng |
|---|---|---:|---|
| backend · mvnw.cmd -o test | Spring/JPA baseline | 0 | 31 tests |
| backend · mvnw.cmd -o -Dtest=IntegrationTest#postgresRejectsIncompleteParkingSessionClosures test (trước V2) | Tái hiện thiếu constraint | 1 | JDBC insert lỗi nghiệp vụ được V1 chấp nhận |
| backend · mvnw.cmd -o clean package | Build với V2 | 0 | 32 tests và executable JAR |
| backend · mvnw.cmd -o verify | Fresh DB và upgrade V1 → V2 | 0 | 33 tests, không lỗi, PostgreSQL 14.19 |
| frontend · npm ci --offline --no-audit --no-fund và npm run build | Build Next production và typecheck | 0 | Next 16.5.1, compile và TypeScript thành công |
| frontend · npm run test:e2e -- --output test-results/day22-web --reporter list | Web qua Backend và DB thật | 0 | 4/4, có CSRF/role/firmware contract và stale heartbeat |
| desktop · npm run test:e2e:integration -- --output test-results/day22-real --reporter list | EXE Desktop Day 20 với Backend V2 | 0 | 3/3 gồm cấu hình khởi động lại, CRUD, RBAC, WS và logout |
| root · docker compose --env-file .env.example config --no-env-resolution --quiet | Cấu trúc Compose hợp lệ | 0 | VALID. Lệnh để phân giải env runtime cần file .env cục bộ |
| root · smoke HTTP backend và DB loopback | Actuator health UP | 0 | Startup tự áp dụng V1 + V2, PostgreSQL cô lập |
| root · git diff --check | Diff hợp lệ | 0 | Không có lỗi whitespace |
| Docker PostgreSQL 16.15 · pg_dump -Fc, pg_restore --exit-on-error | Backup/restore sang DB mới | 0 | Đối chiếu user, slot, package, constraint và Flyway V1/V2. Backend từ DB restore trả health UP |
| Hiệu năng PostgreSQL | EXPLAIN/P95 trên dữ liệu đại diện | — | NOT MEASURED |
| HTTPS/WSS khác máy | Nghiệm thu mạng từ xa | — | NOT TESTED |

Payment dùng mock trong môi trường test. Không giao dịch thật. [Kiểm thử Desktop fixture](../day-20/stabilization-test-results.md)
