# Khắc phục sự cố Desktop

| Triệu chứng | Xử lý |
| --- | --- |
| Chưa có địa chỉ backend | Mở Cấu hình máy chủ, nhập origin rồi lưu/thoát và mở lại |
| HTTPS lỗi chứng chỉ | Kiểm ngày giờ và liên hệ quản trị viên về hostname/CA |
| Đăng nhập sai hoặc 403 | Xác nhận tài khoản, đúng server và quyền nghiệp vụ với quản trị viên |
| Slot chuyển UNKNOWN | Kiểm tra lần cập nhật, mạng và thiết bị; dùng Làm mới khi nguồn dữ liệu đã phục hồi |
| Không mở cửa sổ mới | Kiểm ứng dụng đang nằm ở tray; mở lại từ menu tray |
| Cảnh báo publisher/SmartScreen | Xác nhận bản được phép dùng, chữ ký và SHA-256; không tắt bảo vệ Windows |

Khi báo lỗi, ghi phiên bản, thời gian, màn hình, tình trạng kết nối và mã lỗi. Rà log trong AppData trước khi chia sẻ, tránh UID hoặc dữ liệu nhận dạng không cần thiết.
