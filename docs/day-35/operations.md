# Kiểm thử tích hợp cục bộ Day 27–35

Chạy từ gốc nhánh bằng PowerShell 7, Docker Desktop, Java 21+, Node 24 và Git for Windows. Tạo môi trường thử riêng, chỉ bind loopback. Không dùng tệp .env của bản trải nghiệm. Cần giữ riêng thư mục .runtime, bao gồm khóa, mật khẩu, dump và firmware thử. Không tải lên Git.

```powershell
npm.cmd --prefix infra/iot ci --ignore-scripts
Push-Location backend
./mvnw.cmd -B package
Pop-Location
# Chỉ tạo một lần trên môi trường mới
./infra/iot/local.ps1
./infra/iot/stage.ps1
$env:NODE_EXTRA_CA_CERTS="$PWD/.runtime/iot/server.crt"
$env:E2E_BASE_URL='https://localhost:18443'
# Chờ API trả 200 trước khi kiểm thử
curl.exe --cacert .runtime/iot/server.crt https://localhost:18443/api/v1/auth/csrf -o NUL -w "%{http_code}"
node --env-file=.runtime/iot.env infra/iot/test.mjs --integration
node --env-file=.runtime/iot.env infra/iot/e2e.mjs
npm.cmd --prefix frontend run test:e2e
./infra/iot/restore-test.ps1
```

Chạy tuần tự vì các test luân phiên mô phỏng cùng ESP32-01. Trên DB thử mới, S1 phải được bật và không có đặt chỗ còn hiệu lực. Chrome test chỉ chấp nhận khóa chứng chỉ thử cụ thể. Chứng chỉ tự ký 14 ngày, không cài vào hệ điều hành. Khi backend được thay container, restart proxy để Nginx phân giải lại địa chỉ. Restore tạo database mới cùng server và dump trong /tmp của container. Cần sao lưu mã hóa ra nơi khác trước khi dùng VPS.

### Electron riêng

```powershell
docker compose -p parking-ui35 --project-directory . --env-file .runtime/iot.env -f infra/iot/staging.yaml -f infra/iot/desktop.yaml -f infra/iot/broker.yaml up -d backend
curl.exe http://127.0.0.1:18300/api/v1/auth/csrf -o NUL -w "%{http_code}"
# Chờ HTTP 200. Ca closeout-operator cần cơ sở dữ liệu thử chưa có lịch.
npm.cmd --prefix desktop run build
$data=Get-Content .runtime/iot.env | ConvertFrom-StringData
$env:PARKING_TEST_ADMIN_USER=$data.ADMIN_USERNAME
$env:PARKING_TEST_ADMIN_PASS=$data.ADMIN_PASSWORD
$env:PARKING_TEST_DEVICE_KEY=$data.DEVICE_KEY
$env:PARKING_TEST_BACKEND_URL='http://127.0.0.1:18300'
npm.cmd --prefix desktop run test:e2e:integration -- guidance.spec.ts closeout-operator.spec.ts --trace off
```

Tắt các dịch vụ thử, giữ dữ liệu.

```powershell
docker compose -p parking-ui35 --project-directory . --env-file .runtime/iot.env -f infra/iot/staging.yaml -f infra/iot/desktop.yaml -f infra/iot/broker.yaml stop
docker compose -p parking-iot35 --project-directory . --env-file .runtime/iot.env -f infra/iot/broker.yaml -f infra/iot/staging.yaml stop
```

### MQTT v1 và firmware

- Mosquitto chỉ cho ESP32-01 gửi parking/v1/ESP32-01/heartbeat và nhận /ack cùng tiền tố. Gateway có quyền ngược lại. Không nhận dạng thiết bị từ payload. Không retained, không mở cổng qua MQTT. Broker TLS 8883 trong Docker, cổng host 18883.
- Gói dùng DTO heartbeat REST kèm sentAt theo mili giây UTC, thứ tự S1–S3, tối đa 1024 byte, lệch tối đa 5 giây. Gateway chỉ gửi một request đồng thời, cách nhau ít nhất 250 ms, hết hạn sau 1,8 giây. Backend kiểm tra bootId và seq. ACK gồm bootId, seq, accepted và suggestedSlot nếu có. ACK chỉ xác nhận dữ liệu. Không ghi nhận trạng thái servo.
- Firmware dùng QoS 0, chờ ACK tối đa 1,2 giây. Khi mất ACK chờ mẫu mới. Tự kết nối lại sau 5 giây. Heartbeat mỗi 5 giây, nhanh nhất 1 giây khi đổi trạng thái. Quá 15 giây backend coi thiết bị offline. Màn hình LCD chỉ hiển thị gợi ý dưới 5 giây nếu cảm biến còn báo trống. Thiết bị phải có giờ NTP đúng.
- Mặc định REST. Để dùng MQTT thêm PARKING_MQTT_HOST, PARKING_MQTT_PORT, PARKING_MQTT_CA (PEM), PARKING_MQTT_PASSWORD vào parking_config.h riêng. Cần broker LAN có DNS khớp chứng chỉ, cấu hình riêng cho thiết bị. RFID vẫn dùng HTTP trong LAN thử nghiệm. Không trỏ thiết bị thật vào máy chủ công khai theo cấu hình này.
- Biên dịch với Arduino CLI, ESP32 core 2.0.17 và các thư viện README. Dùng đường dẫn ngắn trên Windows. Chỉ dùng cờ kiểm tra MQTT khi không có parking_config.h. Không flash tệp thử.

```powershell
node firmware/test/wiring.mjs
./firmware/test/host.ps1 .runtime/arduino/user/libraries/ArduinoJson/src
arduino-cli compile --fqbn esp32:esp32:esp32:PartitionScheme=min_spiffs firmware/SPS_24_Doi_Cong
arduino-cli compile --fqbn esp32:esp32:esp32:PartitionScheme=min_spiffs --build-property compiler.cpp.extra_flags=-DPARKING_MQTT_COMPILE_CHECK firmware/SPS_24_Doi_Cong
```

### Trước khi triển khai

VPS cần DNS, quyền triển khai theo môi trường, chứng chỉ hợp lệ, reverse proxy HTTPS/WSS, MQTT TLS riêng, firewall, thông tin thiết bị riêng, backup ngoài máy, giám sát hết hạn chứng chỉ và kiểm thử khôi phục. Dùng cấu hình sản xuất riêng. Cấu hình hiện tại dùng dev và thanh toán mô phỏng. Khi rollback dùng image/JAR trước đã kiểm chứng tương thích Flyway, không đảo migration hay xóa volume.

Kiểm tra bàn thử với servo ngắt tải. Xác nhận nguồn, GPIO, IR, vật cản, mất Wi-Fi, mất broker và khởi động lại. Chỉ nối xác nhận passage khi có cảm biến phân biệt hướng và bằng chứng xe đi qua. Cần thử riêng trường hợp xe lùi, đi sát nhau và mất xác nhận. Không tự gửi lại lệnh vật lý.
