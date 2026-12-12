# Kiến trúc dữ liệu

Schema hiện tại phục vụ một bãi với ba sensor slots. Đọc [inventory](schema-inventory.md), [data dictionary](data-dictionary.md) và [ERD](../architecture/diagrams/day-22-data-models.md). Luồng production cần kiểm lịch sử Flyway và chạy preflight read-only trước triển khai V2. Các mô hình [multi-site](multi-site-design.md), [booking](booking-database-design.md), [pricing/payment](payment-database-design.md), [IoT](iot-database-design.md) và [AI](ai-database-design.md) là đề xuất cho milestone sau.
