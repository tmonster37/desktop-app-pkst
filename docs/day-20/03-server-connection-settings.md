# Cấu hình kết nối trên Desktop

1. Đăng xuất nếu đang sử dụng tài khoản.
2. Mở **Cấu hình máy chủ** ở màn đăng nhập, nhập origin và timeout 250–30000 ms. Để trống URL để đặt lại.
3. Bấm **Lưu và thoát**, mở lại ứng dụng và dùng **Kiểm tra lại**. Main gọi endpoint CSRF hiện có qua partition probe, không đọc dữ liệu nghiệp vụ.
4. Đăng nhập lại. Quản trị hệ thống có thể quản lý URL theo biến runtime. Khi override đang được dùng, giao diện báo cấu hình do môi trường quản lý.

Main giới hạn request IPC theo trusted frame và chỉ ghi lúc chưa xác thực hoặc chưa xử lý login/logout. Khi lưu, Main đặt cờ chuyển cấu hình, hủy request, đóng socket, xóa cookie của các partition rồi thoát. Process sau khởi tạo client/cache mới. Cấu hình origin tách khỏi credential.
