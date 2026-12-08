# Day 16 — Hardware Integration & Tabletop Verification Guide

Ngày 08-12-2026 · Dựa trên mã nguồn thực tế [SPS_24_Doi_Cong.ino](../firmware/SPS_24_Doi_Cong/SPS_24_Doi_Cong.ino) và [ARCHITECTURE.md](ARCHITECTURE.md).

## 1. Cấu hình Phần cứng & GPIO đã đối chiếu mã nguồn

- **Vi điều khiển:** ESP32-WROOM (`FIRMWARE_VERSION = "sps24-backend-1.0.0"`), không có local whitelist offline.
- **Đọc thẻ RFID (2x RC522 SPI):** Shared `SCK=18, MISO=19, MOSI=23`; Cổng vào (RIGHT): `SS=5, RST=16`; Cổng ra (LEFT): `SS=17, RST=33`.
- **Cảm biến siêu âm (3x HC-SR04):** `S1` (`TRIG=27, ECHO=36`), `S2` (`TRIG=26, ECHO=39`), `S3` (`TRIG=25, ECHO=13`). Ngưỡng nhận xe đỗ: `2.0 cm <= distance <= 15.0 cm` (cần `3` lần đọc ổn định; lỗi/timeout `30.000 us` giữ trạng thái `UNKNOWN`).
- **Servo SG90 & IR & Buzzer:** Servo IN=`GPIO 4`, OUT=`GPIO 32` (`0°` đóng ↔ `90°` mở, giữ tối thiểu `3.000 ms`, clear `1.500 ms`); IR IN=`GPIO 34`, OUT=`GPIO 35`; Buzzer IN=`GPIO 15`, OUT=`GPIO 14` (`LOW` kêu).
- **LCD 16x2 I2C:** `SDA=21, SCL=22`, địa chỉ `0x27`.
- **Giao tiếp mạng ESP32:** Kết nối tới `http://<Computer-LAN-IPv4>:3000` (Nginx Proxy), gửi `POST /api/v1/device/heartbeats` định kỳ `5.000 ms` (hoặc `1.000 ms` sau debounce `300 ms` khi đổi slot).

## 2. Kết quả kiểm thử Firmware trên máy Host

- `firmware/test/access_controller_test.cpp` (biên dịch bằng `g++ 12.1.0 -std=c++17`): **SIMULATION PASS** (`Firmware policy: deadline, retries, correlation, open-once, boot, denial, presence and wrap passed`).
- `firmware/test/protocol_test.cpp`: **NOT TESTED** do thiếu thư viện header `ArduinoJson.h` trong đường dẫn MinGW host.

## 3. Quy trình nghiệm thu phần cứng vật lý dành cho Chủ dự án

1. **Khởi động Backend LAN:** Chạy `docker compose up -d` (hoặc `.\scripts\start-local.ps1 -Lan -SkipBuild`) và mở cổng `3000` trên Windows Firewall cho mạng LAN nội bộ.
2. **Nạp cấu hình Firmware:** Kiểm tra `firmware/SPS_24_Doi_Cong/parking_config.h` khớp SSID Wi-Fi, IP LAN máy chủ, cổng `3000`, `PARKING_DEVICE_ID="ESP32-01"`, và `PARKING_DEVICE_KEY` trùng `DEVICE_KEY` trong `.env`.
3. **Verify Online:** Mở Serial Monitor (`115200`) → xác nhận `ESP32-01` chuyển sang `ONLINE` trên Website `/admin/devices` và Desktop **Thiết bị IoT**.
4. **Thử Cảm biến HC-SR04 (S1–S3):** Đặt vật cản cách cảm biến `5–10 cm` → kiểm tra đổi sang `OCCUPIED` trên Web/Desktop trong vòng `~5–8s`; rút dây Echo S1 → kiểm tra trạng thái giữ `UNKNOWN`, **không** báo trống giả.
5. **Thử Luồng Xe Vào / Ra thật:** Quét thẻ chưa kích hoạt (barrier không mở, buzzer báo) → kích hoạt thẻ trên Website → quét thẻ tại RC522 IN (barrier mở `90°`, hiện trên Desktop Xe vào/ra) → đặt xe vào S1 → rời S1 → quét tại RC522 OUT (phiên chuyển `CLOSED`).
6. **Thử Mất Wi-Fi / Tắt Backend:** Tắt Backend/Wi-Fi, quét thẻ hợp lệ → xác nhận barrier **không** tự mở khi ngoại tuyến; bật lại → xác nhận ESP32 tự tái kết nối heartbeat.
