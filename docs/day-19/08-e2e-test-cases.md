# 50 ca E2E Day 19

Các hàng PASS ánh xạ đến hành vi trong 9 fixture E2E và 2 E2E Backend thật; đây không phải 50 test tự động độc lập. E2E-14/42/44/45/46 là kiểm REST fallback/recovery trong fixture; Ca handshake ẩn danh và foreign origin đã chạy riêng; E2E-41 cần subscription động.

| ID | Trạng thái | Tiêu chí |
| --- | --- | --- |
| E2E-01 | PASS | Khởi động Desktop. |
| E2E-02 | PASS | Login đúng. |
| E2E-03 | PASS | Login sai. |
| E2E-04 | PASS | Protected route. |
| E2E-05 | PASS | Logout. |
| E2E-06 | PASS | Dashboard tải dữ liệu. |
| E2E-07 | PASS | Refresh dữ liệu. |
| E2E-08 | NOT TESTED | Dashboard error state. |
| E2E-09 | NOT TESTED | Dashboard empty state. |
| E2E-10 | PASS | Hiển thị danh sách vị trí. |
| E2E-11 | NOT TESTED | Lọc vị trí. |
| E2E-12 | PASS | Thay đổi trạng thái vị trí từ backend test. |
| E2E-13 | PASS | UI cập nhật realtime. |
| E2E-14 | PASS | Reconnect sau mất kết nối. |
| E2E-15 | BLOCKED | Danh sách phương tiện. |
| E2E-16 | BLOCKED | Tìm kiếm phương tiện. |
| E2E-17 | BLOCKED | Tạo phương tiện test. |
| E2E-18 | BLOCKED | Sửa phương tiện test. |
| E2E-19 | BLOCKED | Validation. |
| E2E-20 | BLOCKED | Duplicate license plate. |
| E2E-21 | PASS | Danh sách RFID. |
| E2E-22 | PASS | Đăng ký RFID test. |
| E2E-23 | PASS | Cập nhật RFID. |
| E2E-24 | NOT TESTED | RFID không hợp lệ. |
| E2E-25 | NOT TESTED | Duplicate RFID. |
| E2E-26 | PASS | Active sessions. |
| E2E-27 | NOT TESTED | Completed sessions. |
| E2E-28 | PASS | Session details. |
| E2E-29 | NOT TESTED | Check-in flow nếu backend hỗ trợ. |
| E2E-30 | NOT TESTED | Check-out flow nếu backend hỗ trợ. |
| E2E-31 | PASS | Reports page. |
| E2E-32 | NOT TESTED | Date filter. |
| E2E-33 | NOT TESTED | Empty report. |
| E2E-34 | NOT TESTED | API unavailable. |
| E2E-35 | PASS | Device list. |
| E2E-36 | NOT TESTED | Device status change nếu backend hỗ trợ. |
| E2E-37 | NOT TESTED | Device UNKNOWN state. |
| E2E-38 | PASS | Unauthorized user. |
| E2E-39 | PASS | Forbidden action. |
| E2E-40 | BLOCKED | Expired token. |
| E2E-41 | NOT TESTED | Unauthorized WebSocket subscription. |
| E2E-42 | PASS | Backend disconnect. |
| E2E-43 | BLOCKED | WebSocket disconnect. |
| E2E-44 | PASS | Polling fallback. |
| E2E-45 | PASS | Automatic reconnect. |
| E2E-46 | PASS | Data reconciliation. |
| E2E-47 | PASS | Light mode nếu hỗ trợ. |
| E2E-48 | PASS | Dark mode nếu hỗ trợ. |
| E2E-49 | NOT TESTED | Keyboard navigation. |
| E2E-50 | PASS | Responsive window layout. |

[Kết quả chạy](12-test-results.md).
