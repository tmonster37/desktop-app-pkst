# Application Layout

```text
src/renderer/src/
  App.tsx                     Khởi tạo theme và AppRouter
  layout/
    MainLayout.tsx            Sidebar, Header, Outlet và StatusBar
    AuthLayout.tsx            Khung đăng nhập độc lập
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

Day 04 hiển thị **Backend: Chưa cấu hình** vì chưa có cấu hình kết nối trong UI. Khi triển khai Day 05, dùng **Chưa kết nối** khi đã cấu hình nhưng chưa kết nối được, **Đã kết nối** khi có phản hồi xác nhận và **Chưa rõ** khi không có đủ dữ kiện. Thanh trạng thái hiện mô tả ứng dụng cục bộ, không gọi backend.

Showcase dev dùng chung khung ứng dụng. MainLayout vẫn dùng Card, Badge, EmptyState, Button, PageHeader, ThemeToggle và CSS tokens Day 03. Day 05 sẽ nối client API vào từng tính năng thông qua các lớp đã tách, đồng thời giữ UI preferences độc lập với trạng thái máy chủ.
