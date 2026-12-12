# Day 25 — Phí gửi xe

Flyway V4 thêm biểu giá theo bãi, loại phương tiện và thời điểm hiệu lực. Admin tạo phiên bản biểu giá với lý do qua API. Không có biểu giá mặc định. Tính phí chỉ cho phiên CLOSED đủ giờ ra, dựa vào biểu giá có hiệu lực khi vào bãi. Loại xe do admin xác nhận vì phiên RFID cũ chưa có vehicle registry.

Phí VND dùng số nguyên. Trừ grace period trước khi tính. Đơn vị 0 tính theo lượt, 60 theo giờ, 1440 theo khối 24 giờ. Phần lẻ làm tròn lên theo block. Trần phí áp dụng cho một phiên. Thời lượng dùng Instant, báo cáo dùng Asia/Ho_Chi_Minh. Biểu giá theo khung giờ, vé tháng theo phiên và quy trình điều chỉnh phí đã chốt còn chờ nghiệp vụ.

Snapshot giữ tariff ID, entry/exit và amount. Biểu giá mới không thay snapshot cũ. Phiên đã tính phí không thể mở lại qua correction hiện có. Chuỗi giá trên API bảo toàn precision tiền tệ trong JavaScript.
