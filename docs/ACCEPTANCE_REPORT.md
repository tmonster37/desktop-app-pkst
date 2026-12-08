# Day 16 — Acceptance Report (System Integration)

Ngày 08-12-2026 · Nhánh: `feature/day-16-system-integration`

## 1. Phạm vi nghiệm thu đã đạt (Software, Docker, DB & Simulation)

- **Kiến trúc 4 Container (`compose.yaml`):** `db` (PostgreSQL 17.6 Healthy), `backend` (Spring Boot 3.5.16), `frontend` (Next.js) và `proxy` (Nginx 1.28.0 trên cổng `3000` & `127.0.0.1:8088`) vận hành ổn định.
- **Tích hợp Desktop ↔ Backend ↔ Web ↔ DB:** Đã xác minh đồng bộ hai chiều (tạo/sửa User, cấp/gia hạn/khóa thẻ RFID, cập nhật chỗ đỗ S1–S3, khóa thẻ từ Desktop làm Website hiển thị `BLOCKED` và cổng từ chối `CARD_BLOCKED`), phục hồi thật khi dừng/bật lại container `backend`, và `0` lỗi toàn vẹn dữ liệu PostgreSQL (`dup_open_sessions=0`, `orphan_sessions=0`, `orphan_cards=0`).
- **Xử lý lỗi tích hợp (`BUG-16-01`):** Khắc phục triệt để lỗi so sánh chữ hoa/thường ổ đĩa Windows trong Electron `assertTrustedSender` và thêm unit regression test.
- **Độ trễ đo thực tế:** Sensor→Backend `35.35–47.13 ms`, Backend→Website `19.40 ms`, Backend→Desktop UI refresh `83.13 ms` (lưu ý: chu kỳ polling nền mặc định của Desktop là `3.000 ms`, ESP32 heartbeat định kỳ là `5.000 ms` hoặc `1.000 ms` khi đổi slot).

## 2. Hạng mục chưa nghiệm thu ở mức Phần cứng / Hạ tầng (Cần hoàn tất trước Go-Live)

1. **Tabletop Physical Hardware Sign-off (`NOT TESTED`):** Mạch ESP32-01 + 2 RC522 + 3 HC-SR04 + 2 SG90 + LCD 16x2 + Buzzer thực tế cần được chủ dự án thử trực tiếp theo checklist ở [HARDWARE_TESTING.md](HARDWARE_TESTING.md).
2. **Docker Image Rebuild TLS Issue:** Lệnh `docker compose up --build -d` trên máy gặp lỗi TLS `x509: certificate signed by unknown authority` khi gọi `https://auth.docker.io/token` (trong khi chạy từ cached image `docker compose up -d` thành công). Vì vậy container `main-parking-frontend` trong Docker chạy từ image build trước đó, còn bản `next@16.5.1` đã được verify trực tiếp bằng `npm run build` + `start-local.ps1` + Web E2E **4/4 PASS** ở Day 15. Cần đồng bộ chứng chỉ CA / ngày giờ hệ thống khi rebuild Docker image sạch cho Day 17.
3. **Host `protocol_test.cpp` (`NOT TESTED`):** Cần trỏ include path tới thư viện `ArduinoJson` nếu muốn biên dịch kiểm tra protocol framing trực tiếp bằng `g++`.

## 3. Kết luận nghiệm thu Day 16

- **Software & Docker Simulation Integration:** **ACCEPTED** (không còn lỗi P0/P1 phần mềm).
- **Physical Hardware Acceptance:** **PENDING OWNER BENCH VERIFICATION** (chưa ký nghiệm thu phần cứng vật lý).
