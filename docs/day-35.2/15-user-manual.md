# Hướng Dẫn Sử Dụng Hệ Thống MAIN Smart Parking (Day 35.2)

Tài liệu hướng dẫn thao tác đầy đủ 15 bước dành cho quản trị viên, nhân viên trực bãi và người dùng thử nghiệm trên môi trường Windows + Docker + Wokwi.

## 1. Cách mở hệ thống (One-Click)
1. Đảm bảo **Docker Desktop** đang mở và hiển thị trạng thái *Engine running*.
2. Tại thư mục gốc dự án, chạy **`START-DAY-35.2.cmd`**.
3. Script tự động bật cụm `parking-ui35` (PostgreSQL, Spring Boot, Next.js Web, Nginx TLS, Mosquitto MQTT Broker, MQTT Gateway), chờ `http://127.0.0.1:18300` sẵn sàng rồi mở **MAIN Smart Parking Preview** (`MainSmartParking.exe`).
4. Có thể kiểm tra sức khỏe toàn hệ thống bất kỳ lúc nào bằng **`CHECK-DAY-35.2.cmd`**.

## 2. Cách đăng nhập & lấy tài khoản thử nghiệm
- Tại cửa sổ lệnh `START-DAY-35.2.cmd`, màn hình hiển thị tên tài khoản Admin thử nghiệm (mật khẩu lưu an toàn trong `.runtime/iot.env`, không in ra màn hình).
- Nhấn `Y` rồi `Enter` để sao chép mật khẩu vào Clipboard, dán (`Ctrl+V`) vào Desktop App hoặc Web (`https://localhost:18443`), sau đó nhấn `Enter` tại cửa sổ lệnh để tự xóa Clipboard.
- Người dùng mới có thể tự tạo tài khoản role `USER` ngay tại nút **Đăng ký tài khoản** (`/register`).

## 3. Cách mở Wokwi Simulator
1. Nếu chưa biên dịch firmware hoặc mới đổi cấu hình thiết bị, chạy **`BUILD-FIRMWARE.cmd`** (dùng `DEVICE_KEY` thử nghiệm cục bộ).
2. Chạy **`OPEN-WOKWI.cmd`** để mở thư mục `firmware/wokwi` trong VS Code.
3. Trong VS Code, nhấn `F1` → gõ và chọn **`Wokwi: Start Simulator`**.

## 4. Cách đăng ký & quản lý thẻ RFID (Admin)
- Trên Desktop App, vào mục **Quản lý → Thẻ RFID** (`Ctrl+4`).
- Nhấn **Cấp thẻ mới**, nhập mã **UID** (ví dụ `01020304` cho Blue Card trên Wokwi) và chọn **Chủ thẻ**.
- Có thể khóa (`BLOCKED`), mở lại (`ENABLED`), tạo đơn gia hạn gói và bấm thanh toán thử nghiệm / tra soát (`OrderPaymentPanel`).

## 5. Cách quản lý loại phương tiện
- Hệ thống hiện phân loại trực tiếp phương tiện theo 2 nhóm chuẩn Backend: **Ô tô (`CAR`)** và **Xe máy (`MOTORCYCLE`)**.
- Người dùng chọn loại xe ngay trong biểu mẫu **Đặt chỗ đỗ xe**; Admin chọn loại xe khi **Tính hoặc tra cứu phí gửi xe** trong **Báo cáo**.

## 6. Cách đặt chỗ đỗ xe (`USER` & `ADMIN`)
- Mở mục **Tổng quan → Đặt chỗ đỗ xe** (`/bookings` trên cả Desktop và Web).
- Nhập khung giờ **Bắt đầu** (ở tương lai) và **Kết thúc**, bấm **Kiểm tra chỗ trống**.
- Chọn vị trí còn trống (`S1` / `S2` / `S3`), chọn **Loại xe**, bấm **Giữ chỗ**.
- Bấm **Xác nhận** trước khi hết hạn giữ chỗ (`CONFIRMED`), hoặc bấm **Hủy** nếu đổi kế hoạch.

## 7. Cách mô phỏng xe vào (Wokwi + Desktop)
1. Đảm bảo thẻ RFID của tài khoản đang trạng thái `ACTIVE` (hoặc có booking hợp lệ).
2. Trên Wokwi: chọn đầu đọc **RC522 cổng Vào** (bên trái), chọn **Blue Card (`01020304`)**, bấm **TAP**.
3. Khi Backend trả `ENTRY_ALLOWED` (`ALLOW`), servo cổng vào mở, kích hoạt cảm biến qua cổng tuần tự (IR ngoài → IR xác nhận `irInConfirm` trên chân 2) để firmware gửi passage ACK.
4. Lái xe vào vị trí (kéo thanh trượt siêu âm `HC-SR04` ô `S1`/`S2`/`S3` xuống `< 20 cm`).

## 8. Cách mô phỏng xe ra
1. Kéo thanh trượt cảm biến ô đỗ lên lại mức trống (`> 30 cm`).
2. Trên Wokwi: chọn **RC522 cổng Ra** (bên phải), bấm **TAP** thẻ đã dùng lúc vào.
3. Cổng ra mở khi hợp lệ; kích hoạt cảm biến IR cổng ra cho xe đi qua để đóng barie và kết thúc phiên (`CLOSED`).

## 9. Cách kiểm tra thanh toán & thu phí
- **Gia hạn thẻ RFID**: Vào **Thẻ RFID** hoặc **Phân tích → Giao dịch**, chọn đơn `PENDING`, quét QR mẫu / mở link thanh toán / bấm mô phỏng thanh toán (`SUCCESS`, `FAILURE`, `LATE`…).
- **Phí đỗ xe & tiền mặt (Admin)**: Vào **Phân tích → Báo cáo** → nhập UUID phiên gửi xe → chọn loại xe → **Tính hoặc tra cứu phí**, sau đó ghi nhận thu tiền mặt nếu áp dụng.

## 10. Cách xem báo cáo & xuất CSV
- Vào **Phân tích → Báo cáo**, chọn khoảng **Từ ngày / Đến ngày** (theo múi giờ `Asia/Ho_Chi_Minh`).
- Xem biểu đồ doanh thu tiền mặt, số lượt vào/ra, tỷ lệ lấp đầy, và bấm **Xuất CSV** để lưu tệp UTF-8 (có BOM, mở chuẩn tiếng Việt trong Excel).

## 11. Cách kiểm tra thiết bị IoT
- Vào **Quản lý → Thiết bị IoT**: theo dõi `ESP32-01`, trạng thái `ONLINE` / `OFFLINE` / `UNKNOWN`, lần heartbeat cuối, và nhật ký quét ở tab **Lượt quét RFID** trong **Xe vào / ra**.

## 12. Cách xử lý khi mất kết nối
- Nếu Backend tạm ngưng hoặc mất mạng: Header/StatusBar chuyển cảnh báo đỏ, Desktop giữ nguyên snapshot cuối kèm nhãn *dữ liệu cũ (stale)* và không báo trống giả.
- Nhấn **Làm mới** hoặc nút **Live** trên Header sau khi Backend hoạt động lại để khôi phục ngay.

## 13. Cách dừng hệ thống
- Đóng Desktop App (hoặc chọn **Thoát ứng dụng** trong System Tray).
- Dừng mô phỏng Wokwi trên VS Code.
- Chạy **`STOP-DAY-35.2.cmd`** (lệnh chỉ dừng các container `parking-ui35`, bảo toàn 100% dữ liệu PostgreSQL).

## 14. Cách cài đặt Desktop bằng Installer / Portable
- **Bản Portable**: Chạy trực tiếp `MAIN-Smart-Parking-Portable-1.0.1-preview.35.2-x64.exe` trong `desktop/release/day35.2/`.
- **Bản Cài đặt NSIS**: Chạy `MAIN-Smart-Parking-Setup-1.0.1-preview.35.2-x64.exe` (lần đầu mở chọn *Cấu hình máy chủ* và trỏ về `http://127.0.0.1:18300`).

## 15. Cách khởi động lại vào lần sau
- Mở Docker Desktop → nhấp đúp **`START-DAY-35.2.cmd`** → nếu cần chạy mô phỏng phần cứng, chạy thêm **`OPEN-WOKWI.cmd`**.
