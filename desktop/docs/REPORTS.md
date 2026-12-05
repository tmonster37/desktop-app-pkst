# Day 11 — Báo cáo

Màn `/reports` dùng `totalElements` do Backend trả từ `GET /parking/sessions` (theo `entryAt`) và, với ADMIN, `GET /admin/access-events` (theo `receivedAt`, lọc `gate`/`decision`). Request dùng `size=1` để lấy tổng đếm đã lọc trên toàn tập, không cộng trang hiện tại. Khoảng ngày được chuyển thành [đầu ngày, đầu ngày kế tiếp) tại `Asia/Ho_Chi_Minh`.

Biểu đồ thanh hiển thị `GET /parking/occupancy` tại thời điểm hiện tại, tách FREE/OCCUPIED/UNKNOWN và kiểm tính nhất quán bằng `occupancyMetrics`. Bộ lọc ngày không áp dụng cho snapshot này. Lượt quét ALLOW là quyết định Backend, không xác nhận xe vật lý đã qua cổng. Không có API tổng doanh thu, tổng xe ra theo `exitAt` hoặc xu hướng lịch sử; màn hình không tạo những số đó. Không thêm Recharts vì biểu đồ ba trạng thái đơn giản dùng CSS và nhãn có thể đọc bằng trợ năng.
