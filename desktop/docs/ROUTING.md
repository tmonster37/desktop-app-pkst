# Routing Desktop

Renderer dùng React Router 7 ở chế độ khai báo với `HashRouter`. Main tải HTML bằng `loadFile` ở bản build. Các route nằm sau `#`, ví dụ `index.html#/parking`. Reload, back và forward giữ nguyên file HTML. Đây cũng là cách mở đường dẫn trực tiếp trên bản build. Electron Main tiếp tục chặn điều hướng ngoài và chỉ xác minh URL nền khi xử lý IPC.

| Route | Layout | Màn hình |
| --- | --- | --- |
| `/` | MainLayout | Khi có phiên, chuyển tới `/dashboard`. Khi chưa xác thực, chuyển tới `/login`. |
| `/dashboard` | MainLayout | Tổng quan và lối tắt vận hành |
| `/parking` | MainLayout | Bãi đỗ xe |
| `/parking-sessions` | MainLayout | Xe vào / ra |
| `/cards` | MainLayout | Thẻ RFID |
| `/users` | MainLayout | Người dùng |
| `/devices` | MainLayout | Thiết bị IoT |
| `/transactions` | MainLayout | Giao dịch |
| `/reports` | MainLayout | Báo cáo |
| `/logs` | MainLayout | Nhật ký hệ thống |
| `/settings` | MainLayout | Cài đặt giao diện |
| `/login` | AuthLayout | Đăng nhập. Khi đã xác thực, chuyển tới Dashboard. |
| `/403` | MainLayout | Trang lỗi quyền |
| `/dev/components` | MainLayout | Showcase tải theo yêu cầu trong dev |
| `*` | MainLayout | Không tìm thấy trang |

`routeConfig.ts` sở hữu đường dẫn, tiêu đề và mô tả. `navigationConfig.ts` quy định nhóm, thứ tự và icon bằng cách dẫn chiếu cấu hình route. `AppRouter.tsx` gắn page vào layout lồng nhau bằng Outlet. Các màn hình nghiệp vụ cùng dùng FeaturePage và metadata riêng cho đến khi có nội dung thực tế. Khi thêm màn hình, giữ tên và mô tả ở route config để menu, breadcrumbs và page header đồng bộ.

Day 07 xác minh `/me` khi tải lại document trước khi mở MainLayout. Mở ứng dụng mới yêu cầu đăng nhập vì cookie chỉ ở bộ nhớ. `/users`, `/devices`, `/logs` dùng role `ADMIN` đã xác minh; `USER` được chuyển tới `/403` và Sidebar ẩn các mục đó. Quyền tài nguyên tiếp tục do backend xác định. Bản build mặc định trả trang không tìm thấy cho `/dev/components`.
