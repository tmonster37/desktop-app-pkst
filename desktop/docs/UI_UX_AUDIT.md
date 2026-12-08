# Kiểm toán UI/UX MAIN Smart Parking Desktop

Bản cơ sở là mã Day 13 tại máy, dựa trên commit Day 12 `24b71c7` với các thay đổi Desktop và tài liệu đi kèm. Bản cơ sở đã build. Electron login smoke và operations smoke chạy qua với HTTP fixture (**MOCK PASS**). Chưa kiểm thử với Spring Boot, PostgreSQL hoặc ESP32 thật.

| Mức | Quan sát | Ưu tiên chỉnh sửa |
| --- | --- | --- |
| P0 | Hai bộ smoke không phát hiện lỗi chặn thao tác trong phạm vi được kiểm. | Chạy bộ regression bổ sung sau từng giai đoạn. |
| P1 | Parking Monitor ở 1024 × 700 có header hai hàng và sơ đồ nằm thấp sau KPI, tiêu đề, bộ lọc. | Thu gọn header và đưa sơ đồ lên trong vùng nhìn đầu tiên. |
| P1 | Bản đồ dùng xanh dương cho OCCUPIED và vàng cho UNKNOWN. Donut dùng đỏ và xám cho hai trạng thái tương ứng. | Dùng chung token, nhãn và chú thích cho trạng thái vị trí. |
| P1 | Dashboard có cuộn lồng và KPI nằm trong nhiều lớp panel. | Dùng một vùng cuộn chính, hàng KPI riêng và grid đặt thông tin bãi xe lên trước. |
| P2 | Trạng thái kết nối, polling và thời điểm cập nhật lặp ở header, thân trang hoặc status bar. | Giữ tín hiệu cần hành động gần điều khiển, để dữ kiện kỹ thuật ở status bar. |
| P2 | DataTable hiển thị spinner làm trạng thái tải. | Thử skeleton theo hàng với thông báo tải cho công nghệ hỗ trợ. |

Ảnh trước khi sửa được chụp từ ứng dụng Electron với fixture, lưu cục bộ trong `desktop/out`. Tên ảnh gồm `day06-login-*`, `day08-dashboard-*`, `day09-parking-*` và `day11-*`. Kích thước 1440 × 900 và 1024 × 700 là kích thước cửa sổ do smoke cấu hình.
