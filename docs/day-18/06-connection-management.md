# Lifecycle và fallback

Kết nối được xem là sẵn sàng sau message hợp lệ. Watchdog handshake 8 giây, heartbeat 22 giây. Retry có jitter và giới hạn delay 30 giây, mã policy 1008 dừng reconnect. Poll theo interval đã lưu khi socket đóng, giảm còn tối thiểu 10 giây giữa các lần poll khi socket khỏe. Pause giữ chính sách người dùng. Không tự gửi các lệnh ghi khi socket mở lại.
