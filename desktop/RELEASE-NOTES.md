# MAIN Smart Parking 1.0.0 — Ứng viên Windows nội bộ

Ứng viên dành cho kiểm thử Windows x64 với Backend MAIN Smart Parking. Desktop hỗ trợ cấu hình server khi chưa đăng nhập, lưu origin/timeout vào AppData và khởi tạo kết nối mới khi mở lại. Windows packaging gồm NSIS và Portable nếu lệnh build thành công. Dùng HTTPS/WSS cho máy chủ từ xa.

Cần kiểm trạng thái Authenticode và SHA-256 theo artifact thực tế. Không phân phối rộng khi chưa xử lý audit build, quyền phân phối, ký số và ca Windows sạch. Hỗ trợ bãi cố định ở baseline, một phần realtime occupancy qua WebSocket với REST fallback; không thay hệ thống điều khiển barrier.

[Hướng dẫn](../docs/user-guide/desktop-user-manual.md) · [Kết quả Day 20](../docs/day-20/14-test-results.md)
