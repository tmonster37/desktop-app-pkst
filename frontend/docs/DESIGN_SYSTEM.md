# Design System — MAIN Smart Parking Website

## 1. Bảng màu & Semantic Tokens ([globals.css](../src/app/globals.css))

- **Thương hiệu:** `--primary: #4F46E5`, `--primary-hover: #4338CA`, `--accent: #06B6D4`, `--secondary: #64748B`.
- **Light Mode:** nền `--bg: #F8FAFC`, bề mặt `--surface: #FFFFFF`, sidebar `--sidebar-bg: #111827`, chữ chính `--ink: #0F172A`, chữ phụ `--muted: #64748B`, viền `--line: #E2E8F0`.
- **Dark Mode (`[data-theme="dark"]`):** nền `--bg: #0B1120`, bề mặt `--surface: #111827`, bề mặt nổi `--surface-elevated: #1E293B`, sidebar `--sidebar-bg: #090E1A`, chữ chính `--ink: #F8FAFC`, chữ phụ `--muted: #94A3B8`, viền `--line: #334155`.
- **Ngữ nghĩa trạng thái (có cặp nền / chữ / viền riêng):**
  - Available / Online / Active (`--success`): `#16A34A`
  - Warning / Pending / Expired (`--warning`): `#D97706`
  - Occupied / Offline / Blocked / Denied (`--danger`): `#DC2626`
  - Info / Open (`--info`): `#2563EB`
  - Unknown / Never Seen (`--secondary`): `#64748B`

## 2. Typography, Spacing & Radii

- **Font:** `Inter, Geist, "Segoe UI", system-ui, sans-serif`; mã và số liệu dùng `Cascadia Mono, Consolas, monospace` kết hợp `font-variant-numeric: tabular-nums`.
- **Thang khoảng cách:** `4, 8, 12, 16, 20, 24, 32, 40, 48, 64px`.
- **Bo góc:** Button/Input `8px`, Card `12px`, Modal `16px`, Badge `999px`.
- **Chống FOUC & Hydration Mismatch:** inline script trong [layout.tsx](../src/app/layout.tsx) đọc `localStorage('main-parking-web-theme')` và `prefers-color-scheme` trước khi render đầu tiên; quản lý tại [theme.ts](../src/lib/theme.ts).

## 3. Shared Components & Visualization ([Primitives.tsx](../src/components/ui/Primitives.tsx))

- **Lucide React:** dùng đồng bộ icon cho điều hướng, nút thao tác, ẩn/hiện mật khẩu, trạng thái lỗi và bộ chọn theme (`Sun`, `Moon`, `Monitor`).
- **Recharts:** `OccupancyDonut` (`PieChart` 176×176) và `ActivityBarChart` (`ResponsiveContainer minWidth={0}` + `BarChart`).
- **UI Primitives:** `Badge` (có dấu chấm chỉ báo + nhãn chữ), `ErrorBox`, `Empty`, `SkeletonRows`, `Heading`, `Field` (hỗ trợ ẩn/hiện mật khẩu), `Form` (giữ pre-hydration disable), `Modal` (Escape/backdrop close), `DataTable` (tìm kiếm, phân trang, `SkeletonRows`, `onExport` CSV qua [exportCsv.ts](../src/lib/exportCsv.ts)), `DateFilters`, `ThemeSwitcher`.

## 4. Responsive & Accessibility (WCAG 2.2 AA)

- **Desktop (`> 1024px`):** Sidebar tối cố định có thể thu gọn (`256px` ↔ `76px`), sticky Topbar (`64px`), workspace `max-width: 1440px`.
- **Tablet & Mobile (`≤ 1024px` / `≤ 640px`):** Sidebar chuyển thành slide-over drawer kèm backdrop và nút đóng; ẩn text thừa trên Topbar để giữ `0` tràn ngang xuống tới `320×568`; kích thước chữ tối thiểu `≥ 12px` ở nội dung mobile; hỗ trợ `prefers-reduced-motion`.
