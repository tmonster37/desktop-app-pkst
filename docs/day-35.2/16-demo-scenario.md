# Kịch Bản Trình Diễn Đồ Án — MAIN Smart Parking (10–15 Phút)

## Chuẩn bị trước buổi demo (3 phút)
1. Bật Docker Desktop; chạy `START-DAY-35.2.cmd` để bật Backend (`18300`), Web (`https://localhost:18443`), Broker (`18883`) và Desktop App (`MainSmartParking.exe`).
2. Đăng nhập Desktop bằng tài khoản `ADMIN`; mở trình duyệt đăng nhập Web (`https://localhost:18443`) bằng tài khoản `USER` để minh họa 2 vai trò song song.
3. Chạy `OPEN-WOKWI.cmd`, bấm **Start Simulator** trên VS Code (chờ Serial Monitor hiện `Wi-Fi OK` và `Slots T/T/T`).

## Kịch bản trình diễn trực tiếp (10–12 phút)

| Thời lượng | Màn hình / Công cụ | Thao tác trực tiếp | Điểm nhấn nghiệm thu |
|---|---|---|---|
| **00:00–02:00** | Desktop Dashboard + Web | Giới thiệu tổng quan `S1/S2/S3`, biểu đồ Recharts, trạng thái `ESP32-01 ONLINE` và badge WebSocket + Polling | Chứng minh dữ liệu thật PostgreSQL, múi giờ `Asia/Ho_Chi_Minh`, đơn vị VND |
| **02:00–04:00** | Web (`USER`) + Desktop (`USER/ADMIN`) | Vào **Đặt chỗ đỗ xe** → kiểm tra chỗ trống khung giờ +15p → đặt & xác nhận slot `S2`. Thử đặt trùng trên Desktop cùng slot/giờ | Backend trả `409 Conflict` ngăn double booking; Web & Desktop tự đồng bộ |
| **04:00–06:30** | Desktop **Thẻ RFID** + **Giao dịch** | Mở thẻ `01020304`, kiểm tra trạng thái `ACTIVE` (hoặc tạo đơn gia hạn + mô phỏng thanh toán `PAID`) | Nghiệp vụ idempotency order, QR, mô phỏng thanh toán tách biệt tiền thật |
| **06:30–09:00** | **Wokwi Simulator** + **Bãi đỗ xe** | Quét Blue Card (`01020304`) tại RC522 cổng Vào → servo mở → kích hoạt cảm biến qua cổng → kéo HC-SR04 `S2` xuống `< 10 cm` | LCD báo hướng dẫn, Desktop/Web đổi `S2` sang `OCCUPIED`, tạo đúng 1 phiên `OPEN` |
| **09:00–11:00** | **Wokwi Simulator** + **Xe vào/ra** + **Báo cáo** | Trả `S2` > 30 cm → quét thẻ cổng Ra → xe qua cổng Ra → mở **Báo cáo** kiểm tra doanh thu/lượt + bấm **Xuất CSV** | Phiên đóng `CLOSED`, tính phí chuẩn Backend, xuất CSV UTF-8 có bảo vệ công thức |
| **11:00–12:30** | Wokwi Stop / Backend Recover | Dừng mô phỏng Wokwi (> 15s) xem chuyển `OFFLINE`/`UNKNOWN`; bật lại phục hồi `ONLINE`; đóng gói & sẵn sàng Day 36 Mobile | Xử lý mất kết nối an toàn, không báo trống giả, sẵn sàng API cho Mobile Day 36 |
