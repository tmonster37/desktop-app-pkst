# Kiểm thử Day 24

`backend/mvnw.cmd -o verify` chạy PostgreSQL thật. Ca mới gửi sáu event OUT khác nhau cùng lúc vào một phiên OPEN. Kết quả một EXIT_ALLOWED, năm NO_ACTIVE_SESSION, đúng một CLOSED và không còn OPEN cho thẻ. Suite đầy đủ 36/36, exit 0. Ca physical passage, gate failure, booking-to-entry và Console mới chưa được kiểm thử.
