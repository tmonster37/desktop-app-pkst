# Design System MAIN Smart Parking Desktop

## Nguyên tắc và nhận diện

Ưu tiên đọc nhanh và thao tác bằng bàn phím. Sử dụng chữ MAIN từ nhận diện Web và tông indigo cho thao tác chính trên Desktop. Giữ xanh, vàng, đỏ và xanh dương theo ý nghĩa trạng thái. Thanh bên đậm và khu vực làm việc trung tính thuộc Showcase. Bố cục điều hướng sản phẩm sẽ được xây ở Day 04.

Tham khảo cách Web trình bày nhãn trạng thái, trường nhập và trạng thái trống trong [ParkingApp](../../frontend/src/components/ParkingApp.tsx). Desktop tự triển khai component trong renderer và dùng CSS hiện có của stack. Web tiếp tục sử dụng CSS và các component riêng.

## Tokens và theme

| Phần | Quy ước |
| --- | --- |
| Nhận diện | Indigo #4F46E5, slate #64748B, sidebar #111827, success #16A34A, warning #D97706, danger #DC2626, info #2563EB. |
| Màu theo theme | Dùng các biến semantic như `--canvas`, `--surface`, `--text`, `--muted`, `--primary`, `--border`, `--control-border`, các cặp nền/chữ theo trạng thái. Màu chữ trạng thái được chọn riêng để giữ tương phản. |
| Chữ | Inter, Segoe UI rồi sans-serif. Dùng font hệ thống khi Inter chưa có. Chữ 12/13/14/17/36 px, trọng lượng 500/600/700, mã dùng font mono. |
| Khoảng cách | 4/8/12/16/24/32/48/64 px. Bo góc 4/8/12/16 px. |
| Tương tác | Viền 1 px, vòng focus 2 px, chuyển trạng thái 150 ms, tôn trọng reduced motion. Dùng tokens cho bóng đổ, lớp sticky và tooltip. Dialog native nằm trên các lớp tài liệu. |

`tokens.css` định nghĩa thang đo và màu thương hiệu. `themes.css` ánh xạ màu semantic. `global.css` nạp tokens, theme và kiểu component. Bố cục demo nằm riêng trong `showcase.css`.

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

Từ `desktop`, chạy `npm.cmd run dev` để mở Showcase. Nút Sáng, Tối, Hệ thống ở thanh trên đổi theme. Có thể thử nút, form, hộp thoại, và các trạng thái bảng trong cửa sổ. Dữ liệu Showcase là minh họa. Bản production mặc định khởi động màn hình giới thiệu Day 02. Biến `VITE_COMPONENT_SHOWCASE=true` chỉ dùng để build bản thử phục vụ smoke Windows. Sau khi kiểm thử, xóa biến ở terminal và build lại bản mặc định.

Phông Inter lấy từ máy khi đã cài. Các ký hiệu minh họa dùng CSS/chữ, chưa có bộ icon là dependency. Kiểm tra cùng dữ liệu API, Windows installer và kiểm thử trình đọc màn hình toàn diện thuộc các công việc tiếp theo.
