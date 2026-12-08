# Application Layout

```text
src/renderer/src/
  App.tsx                     Khởi tạo theme và AppRouter
  layout/
    MainLayout.tsx            Sidebar, Header, Outlet và StatusBar
    AuthLayout.tsx            Khung đăng nhập riêng, có theme và phiên bản
    Sidebar.tsx               Menu nhóm, nhãn thu gọn và phiên bản
    Header.tsx                Breadcrumb, theme, trạng thái kết nối
    StatusBar.tsx             Runtime cục bộ, backend và phiên bản
    layoutPreferences.ts      Tùy chọn thanh bên và Outlet context
  routes/                     AppRouter, routeConfig, navigationConfig
  pages/                      WorkspacePages, SettingsPage, UtilityPages
  styles/layout.css           Khung và kiểu bố cục dùng design tokens
```

Workspace dùng grid với hàng header, vùng cuộn nội dung và status bar. Sidebar rộng 208 px ở kích thước Desktop mục tiêu và thu xuống 68 px. Menu sidebar tự cuộn khi thiếu chiều cao. Main nhận focus và cuộn về đầu mỗi khi đổi đường dẫn. Biểu tượng thu gọn giữ nhãn truy cập và tooltip native.

Header và Settings dùng chung ThemeToggle và hook Day 03. Lựa chọn theme và sidebar lưu cục bộ dưới khóa `main-parking-theme` và `main-parking-sidebar`. Không có dữ liệu xác thực trong các khóa này. Phiên bản lấy từ `parkingDesktop.getAppVersion()`, fallback hiển thị chưa rõ.

Từ Day 05, Header, Status Bar, Tổng quan và Settings chia sẻ kết quả từ [probe backend](API_INTEGRATION.md). Cấu hình thiếu hiển thị **Chưa cấu hình**. **Đã kết nối** yêu cầu phản hồi đúng schema của API.

Login dùng [AuthLayout và LoginForm](AUTHENTICATION.md) với trạng thái backend trước xác thực. Showcase dev dùng chung khung ứng dụng. MainLayout vẫn dùng Card, Badge, EmptyState, Button, PageHeader, ThemeToggle và CSS tokens Day 03. Các trang nghiệp vụ sẽ gọi các service đã xác minh theo từng mốc của roadmap. UI preferences và trạng thái máy chủ được quản lý độc lập.
