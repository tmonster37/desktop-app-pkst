# Tổng quan MAIN Smart Parking

Hệ thống quản lý bãi đỗ mô hình ba vị trí và hai cổng, có website cho khách gửi xe và quản trị viên. Desktop Windows đang ở giai đoạn khởi tạo cho nhân viên vận hành và quản trị viên. Vai trò backend hiện có là USER và ADMIN.

| Actor | Nghiệp vụ hiện có |
| --- | --- |
| Khách/USER | Đăng ký, đăng nhập, xem vị trí đỗ, thẻ của mình, phiên gửi xe, gia hạn. |
| ADMIN | Quản lý tài khoản/thẻ, giám sát thiết bị và lượt quét, điều chỉnh phiên, xem thanh toán và audit. |
| ESP32 | Báo trạng thái cảm biến, gửi lượt quét RFID, thực thi lệnh cổng trên mô hình. |
| payOS | Nguồn sự kiện thanh toán có chữ ký trong chế độ payOS. Chế độ mock dành cho demo/kiểm thử. |

Web Next.js và backend Spring Boot hoạt động với PostgreSQL. ESP32 dùng HTTP/JSON qua Wi-Fi. Electron có renderer React riêng và mục tiêu dùng chung backend. Xem [kiến trúc](ARCHITECTURE.md), [nghiệp vụ](BUSINESS_RULES.md) và [tiến độ](PROJECT_STATUS.md).
