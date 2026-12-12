# Booking theo vị trí — Day 23

Giữ theo vị trí vật lý thuộc bãi MAIN, ba slot đã có. V3 thêm biên `booking_enabled` tách lịch đặt khỏi FREE/OCCUPIED/UNKNOWN cảm biến. Mỗi user có tối đa một lịch chồng lấn. Khoảng [start,end) cho phép lịch liền kề. API chấp nhận CAR, MOTORCYCLE; hiện chưa có registry phương tiện. Thời gian tối đa hiện tại 90 ngày. PENDING giữ đến mốc sớm hơn giữa start và thời hạn hold. Xác nhận chuyển CONFIRMED đến mốc sớm hơn giữa end và start + grace. Mặc định kiểm thử hold 10 phút, grace 15 phút; cấu hình bằng `PARKING_BOOKING_HOLD`, `PARKING_BOOKING_GRACE` (ISO-8601). Không thanh toán trước trong luồng này.

Service khóa user rồi slot ở PostgreSQL trước khi kiểm chồng lấn. Request key unique theo owner, trả booking cũ nếu payload khớp. Hai instance dùng cùng row locks; áp dụng mọi thao tác tạo qua service. Các lần update trạng thái dùng lock theo reservation; tác vụ hết hạn là UPDATE có điều kiện. Truy vấn đọc nhận biết EXPIRED ngay khi qua deadline nên không chờ scheduler.

Luồng hiện chưa nối vào RFID check-in. Booking diễn tả lịch trong backend. Gate hiện tại vẫn dùng điều kiện phiên, thẻ, capacity và cảm biến; vì vậy lịch chưa bảo đảm chỗ vật lý tại lúc xe đến.
