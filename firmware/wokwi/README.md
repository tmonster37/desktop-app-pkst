# MAIN Smart Parking trên Wokwi for VS Code

Bản mô phỏng gồm ESP32, đầu đọc RFID ở cổng IN và OUT, hai barrier, ba cảm biến ô đỗ và hai cảm biến IR mô phỏng. Sơ đồ được điều chỉnh từ [dự án Wokwi tham chiếu](https://wokwi.com/projects/482852473277604865). Mã trong `SmartParking/` là bản dùng cho mô phỏng. Sketch nạp cho board thật nằm ở [firmware chính](../SPS_24_Doi_Cong/).

## 1. Chạy backend trên cùng máy

Tại thư mục gốc repo, làm theo [hướng dẫn chạy Windows](../../README.md#chạy-local-trên-windows). Nếu chưa có `.env`, chạy `scripts/init-env.ps1` một lần rồi chạy `scripts/start-local.ps1`. Trước khi mở mô phỏng, kiểm tra endpoint sau trả HTTP 200.

```powershell
curl.exe -fsS -o NUL -w "%{http_code}" http://127.0.0.1:3000/api/v1/auth/csrf
```

## 2. Cấu hình và build firmware

Cài Arduino CLI và [Wokwi Simulator cho VS Code](https://marketplace.visualstudio.com/items?itemName=Wokwi.wokwi-vscode). Chạy lệnh dưới đây trong thư mục `firmware/wokwi`.

```powershell
arduino-cli core update-index --additional-urls https://espressif.github.io/arduino-esp32/package_esp32_index.json
arduino-cli core install esp32:esp32@2.0.17 --additional-urls https://espressif.github.io/arduino-esp32/package_esp32_index.json
Get-Content libraries.txt | ForEach-Object { arduino-cli lib install $_ }
if (!(Test-Path SmartParking/parking_config.h)) {
    Copy-Item SmartParking/parking_config.example.h SmartParking/parking_config.h
}
```

Trong `SmartParking/parking_config.h`, thay giá trị `PARKING_DEVICE_KEY` bằng `DEVICE_KEY` từ `.env` của backend đang chạy. Giữ mã thiết bị `ESP32-01` và tạo mật khẩu OTA riêng cho bản chạy local. Nếu đã có `parking_config.h`, chỉnh tệp đang có để giữ cấu hình của bạn.

| Từ đâu | Kết nối tới |
|---|---|
| Trình duyệt trên máy | `http://127.0.0.1:3000` |
| ESP32 mô phỏng | `host.wokwi.internal:3000` qua gateway tích hợp của Wokwi for VS Code |
| Trang chẩn đoán ESP32 | `http://127.0.0.1:8180/occupancy` qua cổng chuyển tiếp trong `wokwi.toml` |

Mạng Wi-Fi của mô phỏng là `Wokwi-GUEST`. Sau khi cấu hình, chạy lại lệnh build mỗi lần đổi khóa hoặc địa chỉ backend.

```powershell
.\build.ps1
```

Lệnh tạo `build/SmartParking.ino.merged.bin` và `build/SmartParking.ino.elf`. Giữ `.env`, `parking_config.h` và toàn bộ `build/` trên máy. Firmware đã build có thể chứa khóa thiết bị và thông tin OTA.

## 3. Mở Wokwi và kiểm tra

1. Mở thư mục `firmware/wokwi` trong VS Code, nhấn **F1** và chọn **Wokwi: Start Simulator**. Nếu đã mở cả repo, chọn **Wokwi: Select Config File** rồi trỏ tới `firmware/wokwi/wokwi.toml`.
2. Mở trang **Thiết bị** trên Web bằng tài khoản quản trị và kiểm tra `ESP32-01` chuyển sang **ONLINE**. Nếu kết nối thất bại, kiểm tra HTTP 200 ở bước 1, cổng 3000 và device key, rồi build và khởi động lại mô phỏng.
3. Trên môi trường thử, gán UID `01020304` cho Blue Card và `11223344` cho Green Card. Kích hoạt mỗi thẻ cho một tài xế khác nhau trước khi quét. Chọn đầu đọc IN, chọn thẻ và bấm **TAP**. Quét ở đầu đọc OUT để đóng phiên của thẻ đó.
4. Đổi khoảng cách trên một cảm biến HC-SR04 và xem trạng thái ô tương ứng trên Web. Thành phần IR có thanh **Obstacle** để mô phỏng vật cản.

Tệp WASM trong repo là linh kiện IR mô phỏng. Nếu sửa mã C, có thể build lại bằng `wokwi-cli chip compile ir-obstacle.chip.c -o ir-obstacle.chip.wasm`. [Cấu hình Wokwi for VS Code](https://docs.wokwi.com/vscode/project-config#iot-gateway-esp32-wifi) · [Biên dịch linh kiện Wokwi](https://docs.wokwi.com/guides/custom-chips-to-wasm).
