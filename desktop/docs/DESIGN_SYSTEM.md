# Design System MAIN Smart Parking Desktop

## Nguyên tắc và nhận diện

Ưu tiên đọc nhanh, phân cấp rõ ràng và thao tác bằng bàn phím. Sử dụng logo thương hiệu MAIN Smart Parking và hệ màu **Deep Teal & Graphite** (`#0F766E` / `#2DD4BF` trên nền Graphite). Giữ xanh, vàng, đỏ và xám theo ý nghĩa trạng thái nghiệp vụ. Thanh bên tối Graphite dùng chung cho cả Light và Dark theme để tạo neo điều hướng rõ ràng.

Tham khảo cách Web trình bày nhãn trạng thái, trường nhập và trạng thái trống trong [ParkingApp](../../frontend/src/components/ParkingApp.tsx). Desktop tự triển khai component trong renderer và dùng CSS hiện có của stack. Web tiếp tục sử dụng CSS và các component riêng.

## Tokens và theme

| Phần | Quy ước |
| --- | --- |
| Nhận diện | Light primary `#0F766E` (hover `#115E59`, soft `#D9F3F0`, on-primary `#FFFFFF`); Dark primary `#2DD4BF` (hover `#5EEAD4`, soft `#143638`, on-primary `#0C1416`); Sidebar `#1E293B` (Dark `#101C1E`, active edge `#2DD4BF`); success `#16A34A`, warning `#D97706`, danger `#DC2626`, info `#2563EB`. |
| Màu theo theme | Light: canvas `#F1F5F5`, surface `#FFFFFF`, subtle `#E7EFEF`, text `#172B2D`, muted `#475569`, border `#DCE5E5`, control border `#6B8184`. Dark: canvas `#0C1416`, surface `#162326`, subtle `#1D2E32`, text `#F0F7F7`, muted `#94A8AA`, border `#26383B`, control border `#5A7478`. |
| Chữ | **Be Vietnam Pro** (bundled offline WOFF2 `400/500/600/700`, `vietnamese/latin-ext/latin` + `OFL.txt` trong `src/renderer/src/assets/fonts/`), fallback `'Segoe UI', system-ui, sans-serif`. Tiêu đề trang `26px`, tiêu đề display landing `38px`, số KPI `30px`, `line-height` tiêu đề `1.25` / body `1.5`, `tabular-nums` cho số liệu bảng. |
| Khoảng cách | 4/8/12/16/24/32/48/64 px. Bo góc `6/8/12/14 px` (`--radius-1..4`). |
| Tương tác | Viền 1 px, vòng focus 2 px (`--focus` trên nền sáng/tối, `--sidebar-active-edge` trong sidebar tối), chuyển trạng thái 150 ms, tôn trọng reduced motion. Dùng tokens cho bóng đổ, lớp sticky và tooltip. Dialog native nằm trên các lớp tài liệu. |

`fonts.css` khai báo `@font-face` cục bộ (kèm `font-src 'self'` trong CSP). `tokens.css` định nghĩa thang đo và màu thương hiệu. `themes.css` ánh xạ màu semantic. `global.css` nạp fonts, tokens, theme và kiểu component. Bố cục demo nằm riêng trong `showcase.css`.

Gọi `useTheme()` một lần tại root cần quản lý theme. Hook trả `theme` và `setTheme`, đặt `data-theme` trên HTML, theo dõi hệ điều hành khi chọn Hệ thống và lưu tùy chọn vào `localStorage` với khóa `main-parking-theme`. Chỉ các giá trị theme được lưu. Nếu storage bị chặn, chuyển theme vẫn hoạt động trong phiên.

## Component P0

| Component | Props chính và cách dùng |
| --- | --- |
| Button | Native button props, `variant` primary/secondary/outline/ghost/danger, `size` sm/md/lg, `icon`, `loading`. Loading chặn thao tác và đặt aria-busy. |
| Input | Native input props, `label`, `hint`, `error`, `prefix`, `suffix`. Label, hint và lỗi liên kết bằng ID. Prefix/suffix dành cho ký hiệu trang trí. |
| Select | Native select props, `label`, `options`, `placeholder`, `hint`, `error`. Hỗ trợ `value` hoặc `defaultValue`. |
| Card | `title`, `description`, `header` bổ sung, children và `footer`. |
| Badge | `tone` success/warning/danger/info/neutral và nội dung chữ. |
| Modal | `open`, `title`, `description`, children, `footer`, `onClose`. Dùng dialog native, giới hạn focus, Escape và trả focus khi đóng. |
| DataTable | `caption`, `columns: Column<T>[]`, `rows`, `rowKey`, `state`, `empty`. Tự render cell theo kiểu hàng, hỗ trợ căn dữ liệu và các trạng thái tải/trống/lỗi. Sort và phân trang do caller chuẩn bị rồi truyền lát dữ liệu. |
| LoadingSpinner | `size` và `label` cho công nghệ hỗ trợ. |
| EmptyState | `title`, `description`, `icon`, `action`. |
| ErrorState | `title`, `description`, `icon`, `onRetry`. Chỉ truyền nội dung đã lọc cho người dùng. |
| StatCard | `title`, `value`, `icon`, `tone`, `description`, `loading`. |
| StatusIndicator | `status: DisplayStatus`. Có chữ đi kèm dấu tròn. Map từ contract backend ở tầng tính năng sau khi đã đối chiếu enum thực tế. |

## Cách dùng

Các component P1 gồm SearchInput với props của Input, Pagination nhận `page/pageCount/onChange` theo trang bắt đầu từ 1, ConfirmDialog nhận `open/onClose/onConfirm`, Toast nhận `message/onDismiss`, Skeleton dành cho placeholder trang trí, Tooltip nhận `label/text`, PageHeader nhận `title/description/actions` và ThemeToggle nhận `value/onChange`. Caller giữ filter, trang và dữ liệu nghiệp vụ.

```tsx
const { theme, setTheme } = useTheme()

<ThemeToggle value={theme} onChange={setTheme} />
<Button variant="outline" loading={isSaving}>Lưu</Button>
<Input label="Mã vị trí" required error={message} />
<DataTable caption="Vị trí đỗ" columns={columns} rows={rows} rowKey={(row) => row.id} />
```

Component nằm trong `desktop/src/renderer/src/components/ui/`. Giữ CSS bố cục riêng ở từng tính năng. Dùng phần tử native, role và label theo ngữ nghĩa. Giữ focus visible, hỗ trợ reduced motion và kiểm thử ở cửa sổ tối thiểu 1024 × 700. Nếu dùng icon trang trí, cung cấp chữ hoặc accessible name cho điều khiển.

## Chạy Showcase và giới hạn

Từ `desktop`, chạy `npm.cmd run dev` rồi chọn **Phát triển → Bộ giao diện**. Nút Sáng, Tối, Hệ thống ở thanh trên đổi theme. Có thể thử nút, form, hộp thoại và các trạng thái bảng trong cửa sổ. Dữ liệu Showcase là minh họa. Bản build production mở Tổng quan và loại bundle Showcase. Xem [routing](ROUTING.md).

Phông Inter lấy từ máy khi đã cài. Các ký hiệu minh họa dùng CSS/chữ, chưa có bộ icon là dependency. Kiểm tra cùng dữ liệu API, Windows installer và kiểm thử trình đọc màn hình toàn diện thuộc các công việc tiếp theo.

## Bố cục Desktop redesign (Deep Teal & Graphite)

- Dùng **Be Vietnam Pro** offline, `26px` cho tiêu đề trang, `38px` cho tiêu đề landing, `18px` cho tiêu đề panel và `30px` cho số KPI. Nội dung `14px`, nhãn phụ `12–13px`. Sidebar tối Graphite rộng `236px` (thu gọn `68px`), active bar Turquoise `#2DD4BF`, tooltip hoạt động cả `:hover` và `:focus-visible`.
- Trang Landing + Login (`#/`) chia `54fr / 46fr` với duy nhất 1 `<BrandLogo theme="dark" />` và minh họa sơ đồ bãi đỗ SVG thuần; `ServerEditor` tự mở khi chưa cấu hình backend.
- Dashboard dùng dải 4 KPI gọn + bố cục chính **2/3 + 1/3** (`ParkingMap` tương tác bên trái, `OccupancyChart` + `Phiên đang mở` + panel chi tiết ô đang chọn bên phải); không lặp `BrandLogo`, `BackendStatus` hay `LiveStatusBadge` giữa Header, PageHeader và StatusBar.
- Màu vị trí đỗ thống nhất giữa KPI, sơ đồ, badge và biểu đồ. Còn trống dùng success, đang sử dụng dùng danger, chưa xác định dùng neutral. Trạng thái dữ liệu cũ hoặc gián đoạn vẫn có cảnh báo riêng.
- DataTable giữ bảng native, `th` sticky, `tabular-nums` trên `td`, cuộn ngang trong vùng bảng, skeleton khi tải và trạng thái lỗi có thao tác thử lại. Các modal giới hạn chiều cao theo viewport.
- Sidebar sắp nhóm theo công việc và lọc mục theo quyền. Thông tin tài khoản dẫn về Cài đặt. Các tab Cài đặt hỗ trợ phím mũi tên trái/phải, Home và End.
- Hai theme tiếp tục dùng khóa lưu `main-parking-theme`. Chuyển động 150 ms và hỗ trợ reduced motion. Xem [DESKTOP_UI_REDESIGN_REPORT](DESKTOP_UI_REDESIGN_REPORT.md).
