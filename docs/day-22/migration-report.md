# Flyway V2

V1 giữ nguyên. V2 chỉ thêm `ck_parking_session_closure_fields` với `NOT VALID`. PostgreSQL áp dụng cho ghi mới hoặc sửa dòng; V2 giữ nguyên mọi lịch sử. Trước khi xác thực toàn bảng, lấy số lượng và đối soát từng bản ghi với audit có quyền, rồi áp dụng migration mới cho `VALIDATE CONSTRAINT`.

```sql
SELECT status, count(*) FROM parking_sessions
WHERE (status = 'CLOSED' AND (exit_at IS NULL OR closure_type IS NULL))
   OR (status = 'VOIDED' AND closure_type IS NULL)
GROUP BY status;
```

Cần triển khai trong cửa sổ có ngân sách lock vì ALTER TABLE vẫn lấy lock. Không sửa checksum V1, không hạ cấp bằng cách xóa lịch sử Flyway.
