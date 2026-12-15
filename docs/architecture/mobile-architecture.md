# Kiến trúc Mobile đề xuất

Expo + TypeScript dùng HTTPS với Spring Boot qua cùng reverse proxy. Tách API client, trạng thái phiên, cache theo người dùng và điều hướng theo quyền. Thử khả năng duy trì session cookie và CSRF trên iOS/Android trước khi chốt cách khôi phục phiên. Chỉ lưu thông tin xác thực phù hợp trong SecureStore, không lưu mật khẩu. Xóa phiên và cache khi đăng xuất.

Dùng WSS operations để yêu cầu đọc lại dữ liệu, polling khi gián đoạn. Không kết nối trực tiếp broker hoặc PostgreSQL. Gợi ý đỗ xe không giữ chỗ. Backend xác nhận booking với requestKey. QR cần hợp đồng phát hành, thời hạn và chống phát lại. Chưa triển khai app.
