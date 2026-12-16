# Day 35.2 — Production Backlog (Out-of-Scope for Simulation)

Các hạng mục dưới đây **không bắt buộc** cho nghiệm thu mô phỏng và phát triển Mobile Day 36, được tách riêng sang giai đoạn triển khai thực tế:

| ID | Hạng mục | Phân loại | Yêu cầu triển khai thực tế |
|---|---|---|---|
| PB-01 | Phần cứng ESP32, 2× RC522, 3× HC-SR04, 2× Servo SG90/MG996R, cảm biến hướng cổng thật | Hardware | Chia áp chân `ECHO` 5V → 3.3V, pull-up I2C LCD, nguồn 5V riêng cho Servo nối chung GND |
| PB-02 | Camera & LPR (nhận diện biển số) / Bảng quản lý biển số (`vehicles`) | Hardware / Feature | Bổ sung Flyway migration V6 (`vehicles`) và API `/api/v1/vehicles` nếu triển khai nhận diện biển số |
| PB-03 | Hạ tầng VPS, Domain, DNS & Chứng chỉ TLS tin cậy (Let's Encrypt / CA công cộng) | DevOps | Thay thế `.runtime/iot/server.crt` (self-signed 14 ngày) bằng chứng chỉ hợp lệ |
| PB-04 | Giao dịch thanh toán thật payOS (Live Merchant + Public HTTPS Webhook) | Fintech / External | Tách secret production, kiểm tra HMAC webhook trên domain công khai |
| PB-05 | Ký số Windows Desktop (Code Signing Certificate / EV) | Release | Ký bộ cài `MAIN-Smart-Parking-Setup-*.exe` để tránh cảnh báo Windows SmartScreen |
| PB-06 | Cài & gỡ cài đặt sạch trên Windows Sandbox / VM | QA | Xác minh `Setup.exe` & Uninstaller trên máy Windows chưa cài dev tools |
| PB-07 | Mosquitto Production ACL & Rotation khóa theo đội thiết bị | Security / IoT | Quản lý chứng chỉ & vòng đời `DEVICE_KEY` riêng cho từng cổng / trạm |
| PB-08 | Push Notification Mobile (FCM / APNs) | Mobile (Day 37+) | Bổ sung đăng ký device token sau khi hoàn thành khung ứng dụng Day 36 |
