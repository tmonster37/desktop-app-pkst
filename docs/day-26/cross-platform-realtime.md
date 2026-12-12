# Đồng bộ đa nền tảng

Web mở một socket operations theo danh tính đang đăng nhập, close khi logout, kiểm heartbeat và reconnect có exponential backoff+jitter. Các resource dùng prefix change để invalidate. Nếu fetch đang chạy, gộp thành một lần fetch tiếp. REST polling vẫn hoạt động khi socket không có. Booking/báo cáo dùng 15 giây; Parking Monitor Web giữ fallback 3 giây.

Desktop 1.0.0 tiếp tục socket parking và REST fallback. Chưa có subscriber cho booking/payment operations trên Desktop. Mobile Day 44 có thể tiêu thụ cùng contract khi có phiên được xác thực, phải đọc REST và xử lý reconnect/snapshot. Không có credential trong socket URL.
