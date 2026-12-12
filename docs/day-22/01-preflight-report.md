# Preflight PostgreSQL

Migration gốc `V1__initial_schema.sql`; Flyway quản lý schema, Hibernate cấu hình validate. Môi trường test dùng PostgreSQL 14.19 embedded hoặc cụm loopback dùng cùng phiên bản. Chỉ kiểm tra DB cô lập. Xem [baseline Backend](../day-21/01-preflight-report.md).
