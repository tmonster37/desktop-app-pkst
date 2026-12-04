# Quy tắc nghiệp vụ

| Nghiệp vụ hiện có | Quy tắc đã đối chiếu | Nguồn Java dưới `vn.parking` |
| --- | --- | --- |
| Tài khoản | Đăng ký là USER. Login chỉ nhận tài khoản ACTIVE và mật khẩu hợp lệ. Spring Security giữ session. ADMIN quản lý tài khoản. | auth/AuthController, auth/SecurityConfig, users/UserService |
| RFID | UID chuẩn hóa, duy nhất. ENABLED/BLOCKED là trạng thái lưu. Trạng thái hiệu lực còn phụ thuộc hạn dùng. Một chủ chỉ có một thẻ ENABLED. | cards/CardService, common/Util, migration V1 |
| Xe vào | Cần thẻ đã biết, không bị khóa, chủ ACTIVE, thẻ còn hạn, chưa có phiên mở và xác định được sức chứa còn lại. Khi cho phép, tạo OPEN và ghi access event. | devices/DeviceService |
| Xe ra | Thẻ đã biết có phiên OPEN được đóng theo SCAN. Nhánh OUT dựa vào phiên mở, kể cả thẻ đã hết hạn hoặc bị khóa sau lúc vào. | devices/DeviceService |
| Hiệu chỉnh phiên | ADMIN gửi lý do và thao tác VOID_ENTRY, CLOSE hoặc REOPEN. Backend kiểm tra trạng thái, giữ ràng buộc phiên mở và ghi audit. | parking/ParkingService |
| Chỗ đỗ | S1–S3 báo FREE/OCCUPIED/UNKNOWN. Thiếu thời điểm hoặc quá 15 giây làm trạng thái hiệu lực UNKNOWN. Khi trạng thái đầy đủ, chỗ nhận xe là max(0, 3 − max(số ô có xe, số phiên mở)). | parking/ParkingService |
| Thiết bị | Xác thực ID/key và enabled. Heartbeat xác lập boot, seq chống dữ liệu cũ. Access event trùng ID cùng nội dung dùng lại kết quả. ID trùng nhưng payload khác bị từ chối. Trạng thái thiết bị có ONLINE/OFFLINE/NEVER_SEEN. | devices/DeviceService |
| Gia hạn | Đơn lưu snapshot gói, giá và người sở hữu. Idempotency-Key và ràng buộc một đơn đang xử lý theo thẻ ngăn tạo trùng. Một đơn chỉ áp dụng gia hạn một lần. | payments/PaymentService, migration V1 |
| Thanh toán | Mock cho demo. payOS nhận webhook ký và tra soát. Khoản không khớp, đến muộn hoặc dư có nhánh xử lý/kiểm tra. Chỉ ADMIN được chấp nhận thanh toán muộn qua đối soát có lý do. | payments/PaymentService, PayosGateway |
| Lỗi | Backend trả JSON code/message/fieldErrors/traceId. Từ chối nghiệp vụ quét hợp lệ trả 200 kèm DENY. Firmware không tự mở cổng khi mất kết nối hoặc khi phản hồi không hợp lệ. | common/Errors, devices/DeviceService, firmware |

Dashboard và thao tác Desktop sẽ dựa trên các trạng thái này. Thông báo native, báo cáo xuất file và biểu đồ Desktop thuộc roadmap. Chưa có yêu cầu triển khai camera, MQTT hoặc điều khiển cổng từ Desktop.

Parking Monitor hiển thị riêng trạng thái hiệu lực và lần cảm biến báo gần nhất. Khi snapshot quá hạn, Desktop hiển thị UNKNOWN cho trạng thái hiện tại và giữ giá trị lịch sử trong chi tiết vị trí. Quy tắc áp dụng cả Dashboard và sơ đồ. Xem [Parking Monitor](../desktop/docs/PARKING_MONITOR.md).
