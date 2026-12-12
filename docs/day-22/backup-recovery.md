# Backup và phục hồi

Runbook dự kiến: ghi phiên bản DB/Flyway, tạo pg_dump custom vào kho mã hóa, ghi checksum, test pg_restore vào DB mới, chạy Flyway validate, đếm bảng nghiệp vụ và smoke CRUD trên DB phục hồi. Giữ backup tách khỏi Git và tránh ghi đè DB đang dùng.

## Kết quả kiểm thử

PostgreSQL 16.15 trong container riêng. Chạy pg_dump -Fc, lưu SHA-256 và pg_restore --exit-on-error sang database trống. So sánh user, slot, renewal packages, Flyway history và trạng thái constraint bằng truy vấn read-only. Spring Boot trên DB restore validate cả hai migrations, schema ở V2 và Actuator trả UP. Lần đầu mô phỏng thất bại vì JVM Windows gửi alias Asia/Saigon; chạy lại với -Duser.timezone=UTC đạt. Chưa đo RPO/RTO hoặc chạy restore cho dữ liệu thật.
