# Quyết định kỹ thuật

| ADR | Trạng thái | Bối cảnh và quyết định | Phương án đã cân nhắc | Lý do và hệ quả |
| --- | --- | --- | --- | --- |
| 001 | Đã thống nhất, có bộ khung | Electron + React + TypeScript dùng Electron Vite cho Desktop Windows. Electron Builder đã có cấu hình mẫu. | Web-only, bọc website, viết UI native mới. | Dùng kỹ năng React và có khả năng tích hợp Windows. Phải bảo mật các process, IPC và thử bản đóng gói. |
| 002 | Đã thống nhất, Desktop chưa kết nối | Web và Desktop dùng chung Spring Boot/PostgreSQL qua REST. Backend sở hữu xác thực và state. | Desktop có backend/database riêng hoặc truy cập PostgreSQL trực tiếp. | Dùng chung dữ liệu và quy tắc. Desktop cần chọn giải pháp session/CSRF phù hợp renderer đóng gói và xác minh mọi vai trò. |
| 003 | Định hướng | React Router, Axios, TanStack Query, Zustand, Lucide React và Recharts chỉ thêm khi công việc tương ứng cần chúng. | Dùng khả năng sẵn có cho từng bước hoặc thay thư viện khi có lý do. | Hạn chế dependency và tách server state khỏi client state. Các thư viện này chưa có trong manifest Desktop tại lần khảo sát. |
| 004 | Đã áp dụng | Design System dùng CSS variables, React và phần tử native. Theme lưu một tùy chọn trong renderer. | Thêm framework styling hoặc store cho riêng theme. | Dùng stack hiện có, giữ keyboard semantics và hỗ trợ Sáng/Tối/Hệ thống. Mã Showcase chỉ được tải trong dev hoặc build thử có bật cờ. |
| 005 | Đã áp dụng | Renderer dùng React Router `HashRouter` với MainLayout và AuthLayout. Showcase chỉ được tải trong dev. | BrowserRouter hoặc thêm IPC để điều hướng. | Hash giữ URL local khi reload và theo dõi lịch sử chuẩn. Có thể tách giao diện auth và module mà không đổi Main/Preload. |
