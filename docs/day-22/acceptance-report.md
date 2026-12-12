# Nghiệm thu Day 22

| Tiêu chí | Trạng thái | Bằng chứng |
|---|---|---|
| Schema, Flyway, mapping và drift trong DB thử | PASS | Fresh, upgrade và JPA validate |
| Integrity, duplicate OPEN, check-in race và rollback | PASS | Suite PostgreSQL và CHECK V2 |
| Concurrent assignment của một slot | NOT APPLICABLE | Phiên chưa tham chiếu slot |
| Migration mới, upgrade, không sửa V1 và không mất dữ liệu | PASS | Test V1 → V2 với dữ liệu legacy |
| Backend integration, REST/WS, Desktop 1.0.0 và Web | PASS | 33 Java, 3 Desktop thực, 4 Web |
| Multi-site, booking, payment, IoT, AI | PASS | Thiết kế và các điều kiện triển khai |
| ERD và Data Dictionary | PASS | [Schema](schema-inventory.md) |
| Backup/recovery concept | PASS | [Runbook](backup-recovery.md) |
| Backup và restore thử | PASS | PostgreSQL 16.15, Flyway validate, đối chiếu dữ liệu mẫu, Actuator UP |
| Benchmark đại diện | NOT TESTED | EXPLAIN đã chạy trên DB test nhỏ; chưa có workload đại diện |
| Dữ liệu legacy ngoài môi trường test | NOT TESTED | Cần preflight read-only trước khi chạy migration |

**PARTIALLY COMPLETED.** Migration và tương thích cục bộ đạt. Backup/restore test đạt. Còn thiếu benchmark đại diện và đối soát môi trường ngoài test.
