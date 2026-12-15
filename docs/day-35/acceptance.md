# Nghiệm thu cục bộ Day 27–35 · 15/12/2026

Xuất phát từ fix/day-20-26-closeout 1446cec. Nhánh feature/day-27-35-iot. frontend/next-env.d.ts giữ nguyên. Playwright ghi đè hai ảnh chưa commit docs/dashboard-desktop.png và docs/dashboard-mobile.png. Không tìm thấy bản sao khớp kích thước ban đầu trong Git và các worktree. Đã chuyển nơi ghi sang test.info().outputPath và chạy lại 1/1, kiểm tra hash hai ảnh không đổi trong lần chạy lại. Không thay đổi V1–V5. [Lệnh chạy và điều kiện](operations.md).

| Ngày | Bằng chứng kiểm thử | Giới hạn |
|---|---|---|
| 27 | Mosquitto 2.1.4 TLS, gateway Node và Spring. test.mjs --integration xác nhận MQTT 5 từ chối ghi topic thiết bị khác, ACK giả và command. Payload sai thứ tự, số âm và quá hạn bị validator loại. | Một thiết bị. Chưa triển khai cấp phát khóa theo đội thiết bị, command vật lý và lịch sử trạng thái command. |
| 28 | Compose config -q, nginx -t, HTTPS đăng nhập, WSS đúng origin thành công, origin khác 403. pg_restore sang DB mới, đủ 5 migration. | Chưa có VPS, tên miền, chứng chỉ tin cậy, firewall hay kiểm thử liên máy. |
| 29 | node firmware/test/wiring.mjs đối chiếu sơ đồ Git 6773096 và sketch. | Không xác minh Wokwi đang chạy hoặc dây thật. |
| 30 | Tách gate_reader, rfid, sonar, wifi. Core ESP32 2.0.17, min_spiffs. Sửa đường dẫn include và khởi tạo Snapshot cho C++11. REST mặc định biên dịch thành công. | LiquidCrystal I2C 1.1.2 cảnh báo AVR. Chưa đo LCD, tải nguồn hoặc RAM runtime. |
| 31 | Bản có cấu hình thử riêng đã biên dịch, 1.041.081 byte flash, 47.816 byte RAM tĩnh, exit 0. ESP-MQTT tùy chọn dùng TLS, đồng bộ NTP, ACK theo bootId và seq. Node mô phỏng gửi QoS 0 qua TLS tới gateway thật. | Chưa chạy Wi-Fi/MQTT trên chip. |
| 32 | host.ps1 chạy ba chương trình C++ kiểm tra đọc RFID, chặn mở lại do thẻ giữ nguyên, thời hạn, HTTP, IR khi đóng và sonar. Maven chọn *Passage*, *Boot*, *Stale* đạt 3/3. Test booking xác nhận ACK lặp không tạo phiên thứ hai. | Firmware vẫn dùng access-events. Không lấy IR chống kẹt làm bằng chứng hướng xe. Chưa nối ACK vật lý với booking. |
| 33 | Khởi động lại broker rồi gửi lại thành công. Boot cũ và seq trùng bị từ chối. e2e.mjs kiểm tra ONLINE → OFFLINE sau 16,5 giây, 3 UNKNOWN, phục hồi ONLINE và WSS. | Chưa thử reboot thiết bị hoặc mất Wi-Fi thật. Chưa có cảnh báo ngoài ứng dụng. |
| 34 | suggestedSlot trên occupancy và heartbeat, chuyển tiếp trong ACK. Kiểm tra S1 → S2 khi vô hiệu hóa S1, bỏ gợi ý khi stale. Electron hiển thị S2 rồi tự ẩn. | Gợi ý không khóa chỗ, không gán phiên khách vãng lai. Bỏ qua mọi chỗ có booking chưa hết hạn, kể cả đặt trước tương lai. LED chưa có pin được duyệt. |
| 35 | Kiểm tra hồi quy bên dưới. | Chưa nghiệm thu vận hành thật. [Chuẩn bị Mobile](../day-36/implementation-plan.md). |

## Kết quả chạy

| Lệnh | Kết quả | Exit |
|---|---|---|
| backend/mvnw.cmd -B package trong backend | 43/43, Java 25 biên dịch release 21. JAR chạy Java 21 trên Docker với PostgreSQL 17 | 0 |
| npm --prefix desktop run typecheck, test:unit, test:api, build | đạt, 33/33 unit, 12/12 API, build thành công | 0 |
| desktop test:e2e:integration -- guidance.spec.ts closeout-operator.spec.ts --trace off | Lần đầu 1/2 vì chưa đăng nhập được lúc khởi động. Chạy lại khi API 200 đạt 2/2 | 1 → 0 |
| npm --prefix frontend run typecheck, Dockerfile npm run build | đạt | 0 |
| frontend test:e2e trên Chrome | 7/7 gồm dashboard, booking, RFID, phân quyền, báo cáo và gợi ý khi mất dữ liệu | 0 |
| npm --prefix infra/iot audit --omit=dev | 0 cảnh báo | 0 |
| node --env-file=.runtime/iot.env infra/iot/test.mjs --integration và e2e.mjs với CA thử | đạt cả ACK xác nhận S1 sau reconnect | 0 |
| ./infra/iot/restore-test.ps1 | khôi phục bản thử thành công | 0 |

## Sơ đồ và giới hạn phần cứng

SPI 18/19/23, RFID SS/RST 5/16 và 17/33, servo 4/32, IR 34/35, buzzer 15/14. TRIG 27/26/25, ECHO 36/39/13. LCD SDA/SCL 21/22. Kiểm tra chia áp ECHO, điện áp pull-up I2C, mức logic chân input-only, chân khởi động, nguồn riêng servo và GND chung trên mô hình. Không suy ra chuyển động từ góc lệnh.

## Điều kiện mở rộng

Giữ các topic điều khiển bị chặn đến khi có danh tính thiết bị, commandId, correlationId, hạn xử lý, chống lặp bền vững và xác nhận kết quả vật lý. Tách trạng thái đã gửi, thiết bị nhận và hoàn tất. Khi thiếu xác nhận cần đối soát. Chưa thử thanh toán thật, ký installer hay triển khai production.
