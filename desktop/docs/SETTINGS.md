# Day 11 — Cài đặt ứng dụng

Settings giữ theme Sáng/Tối/Hệ thống và trạng thái sidebar trong localStorage như Day 03–04. URL Backend và timeout do Main đọc từ biến môi trường lúc khởi động; Settings chỉ xem và kiểm tra kết nối qua `GET /auth/csrf`. Không cung cấp form đổi origin tại runtime vì client chưa có cơ chế chuyển cookie partition, hủy request và xác minh lại phiên an toàn. Cấu hình URL được validate ở Main theo [API integration](API_INTEGRATION.md).

Trang hiển thị lần kiểm tra, kết quả thành công hiện tại, mã HTTP, thời gian phản hồi, tên/phiên bản ứng dụng và nền tảng renderer. Auto-refresh nghiệp vụ thuộc Day 13; notifications và system tray thuộc Day 14. Các mục này hiển thị trạng thái chưa bật, không có tùy chọn lưu giả. Không lưu token, mật khẩu hoặc device key.
