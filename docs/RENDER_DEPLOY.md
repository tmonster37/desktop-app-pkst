# Triển khai demo trên Render và Neon

[Render Blueprint](../render.yaml) tạo hai Docker Web Service Free ở Singapore. Next.js chuyển tiếp `/api/*` đến URL HTTPS của Spring Boot. Spring Boot kết nối PostgreSQL tại Neon và chạy Flyway khi khởi động. Xem [Render Blueprints](https://render.com/docs/blueprint-spec) và [gói Neon Free](https://neon.com/docs/introduction/plans).

1. Dùng project Neon đã liên kết hoặc tạo project Neon Free ở Singapore nếu còn khả dụng. Lấy thông tin **Direct connection** từ hộp thoại **Connect** của Neon. Nếu đã kiểm tra JDBC trên máy này, dùng các biến Render trong `.runtime/neon-render.env`. Git bỏ qua tệp đó.
2. Trong Render, tạo **Blueprint** từ repository GitHub và chọn nhánh chứa `render.yaml`. Điền các biến sau trong màn hình cấu hình. Với tên service mặc định, thử `https://main-parking-api.onrender.com` và `https://main-parking-web.onrender.com`, rồi đối chiếu tên miền Render cấp sau khi tạo.

| Service | Biến | Giá trị |
| --- | --- | --- |
| API | `DATABASE_URL` | `jdbc:postgresql://<neon-host>/<database>?sslmode=require` |
| API | `DB_USER` và `DB_PASSWORD` | Role và mật khẩu Neon |
| API | `ADMIN_PASSWORD` | Mật khẩu riêng cho tài khoản `admin`, dài 10–72 byte UTF-8 |
| API | `PUBLIC_URL` | Origin HTTPS của Web, bỏ dấu `/` cuối |
| Web | `API_INTERNAL_URL` | Origin HTTPS của API, bỏ dấu `/` cuối |

3. Nếu Render cấp tên miền khác, sửa biến theo URL thực tế. Chọn **Save, rebuild, and deploy** khi sửa `API_INTERNAL_URL`, vì Next.js ghi rewrite vào bản build. Mở Web, đăng nhập và xác nhận `/api/v1/me` trả về tài khoản hiện tại. Kiểm tra kết nối WebSocket tại `/api/v1/realtime/operations` trên trình duyệt.

Blueprint dùng profile `dev` và `PAYMENT_MODE=mock` để kiểm thử. Nếu cấu hình payOS thật, đổi `SPRING_PROFILES_ACTIVE` thành `production` và `PAYMENT_MODE` thành `payos` trong Blueprint trước khi đồng bộ. Thêm ba biến `PAYOS_CLIENT_ID`, `PAYOS_API_KEY`, `PAYOS_CHECKSUM_KEY` trong môi trường API, rồi đăng ký `https://<api-host>/api/v1/payments/webhooks/payos` trên payOS. Web Service Free có thể ngủ sau 15 phút và thức dậy chậm, nên chỉ dùng cấu hình này để thử webhook có giám sát. [Giới hạn Render Free](https://render.com/docs/free)

## Kết nối ESP32 qua HTTPS

1. Đặt `DEVICE_KEY` cho dịch vụ API trên Render và chọn **Save and deploy**. Dùng một khóa riêng có ít nhất 24 ký tự cho bản demo. Backend đọc khóa khi khởi động và gắn với `ESP32-01`.
2. Dùng [sketch ESP32](../firmware/SPS_24_Doi_Cong/SPS_24_Doi_Cong.ino). Trong `parking_config.h` ở thư mục sketch, bật `PARKING_RENDER_BACKEND`, điền `PARKING_WIFI_SSID` và `PARKING_WIFI_PASSWORD`, giữ mã `ESP32-01` và dùng cùng khóa ở `PARKING_DEVICE_KEY`. Tệp này và các bản firmware biên dịch từ nó chứa thông tin riêng tư, chỉ lưu cục bộ.
3. Nạp firmware bằng tùy chọn board trong [README](../README.md#nạp-esp32-bằng-arduino-ide). ESP32 dùng `https://main-parking-web.onrender.com` để gửi các yêu cầu `/api/v1/device/*`. Thiết bị cần Internet để phân giải DNS, đồng bộ giờ bằng NTP và xác thực chứng chỉ HTTPS.
4. Mở màn Thiết bị trên Web để kiểm tra heartbeat mới của `ESP32-01`. Sau đó kiểm tra từng đầu đọc RFID và cảm biến trên mô hình. Nếu Render vừa thức dậy, chờ heartbeat được chấp nhận trước khi quét thẻ.
