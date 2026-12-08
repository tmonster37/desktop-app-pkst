# Roadmap Desktop 21 ngày

Các ngày là mốc nghiệm thu. Kiểm tra [tiến độ](PROJECT_STATUS.md) để biết công việc hiện tại. Các thao tác ghi và hiển thị dữ liệu tuân theo quyền backend.

| Ngày | Mục tiêu và nhiệm vụ | Phụ thuộc | Đầu ra | Nghiệm thu |
| --- | --- | --- | --- | --- |
| 01 | Khảo sát monorepo, chuẩn bị máy và Git, chạy Web/API | Node, Docker, Git | Repo, danh mục API và hướng dẫn vận hành | Web/API chạy, nhánh rõ ràng, việc còn mở ghi có bằng chứng |
| 02 | Khởi tạo và gia cố main/preload/renderer Electron | 01, Node/npm | Cửa sổ scaffold và IPC tối thiểu | Build thành công, chạy trên Windows, đáp ứng baseline bảo mật |
| 03 | Tạo tokens và component chung cho trạng thái, form, bảng | 02 | Design system React | Kiểm tra focus, tương phản và loading/empty/error |
| 04 | Dựng shell và routing phù hợp khi đóng gói | 03 | Sidebar, header, routes | Điều hướng, back/reload, trang lỗi hoạt động |
| 05 | Tích hợp transport, cookie/CSRF và lỗi API | 02, API chạy | API client có cấu hình | Request qua đường chạy đóng gói, không bỏ bảo vệ Electron |
| 06 | Làm form đăng nhập tiếng Việt | 03, 05 | Màn hình đăng nhập | Kiểm tra nhập, phản hồi lỗi và submit trùng |
| 07 | Thêm restore session, logout, route guards, hiển thị theo quyền | 04–06 | Luồng xác thực | USER/ADMIN đúng quyền, hết phiên quay lại login |
| 08 | Làm snapshot Dashboard theo dữ liệu thật | 05, 07 | Tổng quan occupancy/thiết bị | Loading/empty/error đúng, số liệu khớp API |
| 09 | Trực quan hóa ba slot | 03, 08 | Sơ đồ S1–S3 | FREE/OCCUPIED/UNKNOWN phân biệt bằng chữ và màu |
| 10 | Poll dữ liệu đỗ xe và trạng thái thiết bị | 08–09 | Cập nhật live | Không chồng request, mất tín hiệu hiện unknown/offline |
| 11 | Tra cứu ra/vào, phiên, filter và hiệu chỉnh có quyền | 05, 07 | Màn hình phiên và lượt quét | Phân trang, lỗi quyền, xác nhận audit khi sửa |
| 12 | Tra cứu, gán, bật/khóa thẻ | 05, 07 | Màn hình RFID | Quyền ADMIN và phản hồi xung đột khớp backend |
| 13 | Tra cứu/tạo/sửa tài khoản | 05, 07 | Màn hình người dùng | Trạng thái, dữ liệu lỗi và quyền được kiểm tra |
| 14 | Theo dõi thiết bị, thời gian báo cuối | 07, 10 | Màn hình IoT | Online/offline/chưa từng kết nối thể hiện đúng |
| 15 | Đọc đơn, biên nhận, báo cáo theo dữ liệu hỗ trợ | 07, 11–14 | Giao diện giao dịch/báo cáo | Filter và tổng số kiểm tra được, trạng thái mock phân biệt |
| 16 | Thêm Windows notifications và system tray | 02, 10 | Tích hợp Electron main | Click, đóng cửa sổ, thoát và chống thông báo lặp |
| 17 | Cài đặt URL, tùy chọn và xuất file | 05, 15 | Settings/export | Đường dẫn/định dạng kiểm tra được, lỗi file có phản hồi |
| 18 | Kiểm thử các thao tác theo vai trò | 07–17 | Biên bản kiểm thử chức năng | Ca chính và lỗi được ghi nhận cùng kết quả |
| 19 | Thử Web/Desktop/backend/ESP32 cùng stack | 18, phần cứng sẵn sàng | Biên bản tích hợp | RFID, kết nối lại, offline và trạng thái bãi được đối chiếu |
| 20 | Tạo bộ cài trên Windows bằng Electron Builder | 18–19 | Installer | Cài, mở, đăng nhập, gỡ trên máy Windows thử nghiệm |
| 21 | Hoàn thiện hướng dẫn và chuẩn bị release | 20 | README vận hành, changelog, release candidate | Người khác làm theo được, giới hạn và quyền phát hành rõ ràng |
