# Day 26 — Realtime vận hành

Giữ nguyên `/api/v1/realtime/parking` cho Desktop 1.0.0. Thêm `/api/v1/realtime/operations` trong cùng handler. Khi transaction commit, listener đánh dấu bit thay đổi trên mỗi peer đủ quyền. Scheduler gộp các loại thay đổi thành batch, tối đa một batch mỗi tick mỗi kết nối. Không có hàng đợi vô hạn. Vượt 32 kết nối hoặc gửi chậm bị áp dụng giới hạn hiện có. Một socket trên mỗi session và endpoint. Connection có xác thực session, kiểm tra idle/logout, giới hạn message và kiểm Origin.

Booking, phiên và thanh toán phát sau commit. Slot/device invalidation dùng heartbeat đã được backend ghi nhận. Gate passage và guidance chưa có nguồn dữ liệu đáng tin cậy. Socket chỉ gợi ý tải lại REST, không phát lệnh mở cổng.

Không có replay bền hay outbox. Các sự kiện cùng loại trong một tick có thể được gộp. Cân nhắc transactional outbox khi triển khai nhiều instance hoặc khi nghiệp vụ cần xử lý event bền.
