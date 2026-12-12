# Xử lý mất kết nối

Probe dùng partition riêng. Trạng thái hiển thị theo tín hiệu đang kiểm tra, đã kết nối, lỗi backend, mất kết nối và chưa xác minh. 502/503/504 thống nhất vào dịch vụ không sẵn sàng. Lỗi schema là phản hồi chưa xác minh. 401 và 403 được xử lý theo auth, không biến thành offline chung. Poll có backoff, dừng khi không dùng hoặc không đủ quyền; dùng Retry-After khi phù hợp. Người dùng có thể kiểm tra lại và xem timestamp snapshot. Dữ liệu stale và UNKNOWN giữ nhãn riêng.

Mutation khi mất xác nhận hiển thị cần đối chiếu. Correction đóng chi tiết cũ và invalidate list, tạo đơn hướng đến Giao dịch, simulate/reconcile refresh các query liên quan. UI không tự xác nhận thanh toán, check-in/out hoặc barrier. Network trở lại cho phép read/refetch phục hồi. Offline queue và kết quả physical gate thuộc thiết kế/backend sau. [Test](09-test-results.md).
