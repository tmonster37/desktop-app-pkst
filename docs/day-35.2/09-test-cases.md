# Day 35.2 — End-to-End Test Cases (E2E01–E2E40)

| ID | Kịch bản | Tiền điều kiện | Kết quả mong đợi |
|---|---|---|---|
| E2E01 | Khởi động toàn hệ thống | Docker chạy, `.runtime/iot.env` sẵn sàng | DB Healthy, Backend `18300` HTTP 200, Web `18443` HTTP 200, Broker `18883` Up, Gateway Up |
| E2E02 | Admin đăng nhập Desktop | Backend `18300` sẵn sàng | Đăng nhập thành công, hiển thị Dashboard & menu Admin đầy đủ |
| E2E03 | User đăng nhập Web | Backend/Web `18443` sẵn sàng | Đăng nhập thành công, thấy Dashboard, Đặt chỗ, Lịch sử, Thẻ của tôi; ẩn mục Admin |
| E2E04 | Đăng ký người dùng thử | Username mới hợp lệ | `POST /api/v1/auth/register` trả `201`, đăng nhập được bằng tài khoản mới (role `USER`) |
| E2E05 | Quản lý loại phương tiện (`vehicleType`) | User/Admin đã đăng nhập | Chọn `CAR`/`MOTORCYCLE` khi đặt chỗ hoặc tính phí; CRUD biển số riêng chưa có ở Backend |
| E2E06 | Đăng ký thẻ RFID | Admin đã đăng nhập, có User đích | `POST /api/v1/admin/cards` trả `201`, thẻ xuất hiện trong danh sách |
| E2E07 | Gán / Quản lý trạng thái RFID | Có thẻ RFID | Đổi trạng thái `ENABLED`/`BLOCKED` kèm lý do hoạt động |
| E2E08 | Gia hạn RFID thử nghiệm | Có thẻ + gói gia hạn | Tạo đơn (`201`/`202`), hiển thị QR & mở mock thanh toán (`PAID`), cập nhật hạn thẻ |
| E2E09 | Tạo booking (Desktop & Web) | Slot trống trong tương lai | Kiểm tra chỗ trống -> giữ chỗ (`PENDING`) -> Xác nhận (`CONFIRMED`) -> Hủy (`CANCELLED`) |
| E2E10 | Ngăn trùng booking | 2 yêu cầu đồng thời cùng slot & khung giờ | Đúng 1 yêu cầu `201`, yêu cầu còn lại `409 Conflict` |
| E2E11 | Quét RFID vào | Thẻ `ACTIVE`, bãi còn chỗ | Decision `ALLOW`, log `ACCESS_EVENTS` ghi nhận |
| E2E12 | Barrier mô phỏng mở | Decision `ALLOW` trên ESP32 | Servo cổng vào mở góc mở |
| E2E13 | Xác nhận xe qua cổng | Cảm biến hướng `irInConfirm` (`GPIO 2`) kích hoạt sau IR ngoài | `passage_tracker` xác nhận qua cổng, gửi passage ACK |
| E2E14 | Tạo phiên gửi xe | Xác nhận qua cổng / check-in hợp lệ | Tạo đúng 1 phiên `OPEN` |
| E2E15 | Cảm biến phát hiện xe | HC-SR04 `< ngưỡng` | Heartbeat báo `OCCUPIED` tại ô tương ứng |
| E2E16 | Desktop cập nhật realtime | Desktop đang mở Dashboard / Parking Monitor | Cập nhật qua WebSocket/polling không cần reload |
| E2E17 | Web cập nhật realtime | Web đang mở Dashboard / Parking | Cập nhật trạng thái ô qua WebSocket `< 3s` |
| E2E18 | Quét RFID ra | Phiên `OPEN` tồn tại | Cổng OUT cho phép `ALLOW` |
| E2E19 | Tính phí | Có phiên gửi xe + bảng giá | `POST /admin/parking/sessions/{id}/fee` trả đúng `amountVnd` |
| E2E20 | Thanh toán thử nghiệm / Tiền mặt | Phí đã tính hoặc đơn gia hạn | Thu tiền mặt (`cash`) hoặc mock payment xác nhận thành công |
| E2E21 | Xác nhận xe ra | Xe đi qua cảm biến cổng OUT | Firmware đóng barie, không đóng sớm khi IR có vật cản |
| E2E22 | Kết thúc phiên | Lượt ra hợp lệ | Phiên chuyển `CLOSED`, `exit_at >= entry_at` |
| E2E23 | Cập nhật vị trí trống | Xe rời khỏi ô (`HC-SR04 > ngưỡng`) | Trạng thái ô chuyển `FREE` trên Backend, Web, Desktop |
| E2E24 | Cập nhật báo cáo | Có phiên + giao dịch thu tiền mặt | Báo cáo ngày khớp số lượt và doanh thu tiền mặt trong DB, xuất CSV UTF-8 |
| E2E25 | Quét RFID trùng | Thẻ đang có phiên `OPEN` hoặc quét lặp cooldown | Bị chặn theo cooldown/anti-passback |
| E2E26 | RFID chưa đăng ký | UID lạ chưa có trong DB | Backend trả `DENY` (`UNKNOWN_CARD`), barrier đóng |
| E2E27 | RFID hết hạn / bị khóa | Thẻ `EXPIRED` hoặc `BLOCKED` | Backend trả `DENY`, barrier không mở |
| E2E28 | Bãi xe đầy | Tất cả slot `OCCUPIED` | Chặn lượt vào thường theo rule sức chứa |
| E2E29 | ESP32 mất kết nối | Ngừng gửi heartbeat `> 15s` | Backend/Web/Desktop chuyển thiết bị `OFFLINE`, slot sang `UNKNOWN`, ẩn gợi ý |
| E2E30 | ESP32 kết nối lại | Gửi lại heartbeat mới (`bootId`/`seq`) | Thiết bị trở lại `ONLINE`, slot cập nhật đúng |
| E2E31 | MQTT Broker restart | Tắt/bật lại Mosquitto hoặc ngắt kết nối MQTT | Gateway/client kết nối lại và gửi thành công |
| E2E32 | Backend restart | Stop/Start `backend` container | Desktop báo mất kết nối (giữ cache/stale) và tự phục hồi khi Backend lên |
| E2E33 | WebSocket reconnect | Mất kết nối WS rồi khôi phục | Polling fallback hoạt động và WS nối lại thành công |
| E2E34 | Đăng xuất & đổi tài khoản | Đang đăng nhập `ADMIN` rồi đăng xuất | Cache cũ xóa sạch, đăng nhập `USER` thấy đúng quyền `USER` |
| E2E35 | Đóng và mở lại Desktop | Bản Desktop đang chạy | Khôi phục bounds cửa sổ hợp lệ và kiểm tra phiên qua `/me` |
| E2E36 | Khởi chạy bản Desktop đã đóng gói | `release/day35.2/win-unpacked/MainSmartParking.exe` | Mở cửa sổ độc lập không cần `npm dev` |
| E2E37 | Cài đặt Desktop | `MAIN-Smart-Parking-Setup-1.0.1-preview.35.2-x64.exe` | Bộ cài NSIS được tạo; kiểm thử cài sạch cần VM riêng |
| E2E38 | Gỡ cài đặt trên môi trường test | Sau cài đặt trên VM sạch | Gỡ sạch shortcut & binary (không xóa DB server) |
| E2E39 | Backup & restore database | `parking-ui35-db-1` Healthy | `pg_dump` -> `pg_restore` sang DB mới đủ 5 migration Flyway |
| E2E40 | Kiểm thử hoạt động liên tục | Chạy liên tục >= 30 phút | Không rò rỉ bộ nhớ, không nghẽn polling/WS |
