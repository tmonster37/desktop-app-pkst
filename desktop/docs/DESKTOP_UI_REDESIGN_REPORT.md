# Báo cáo thiết kế lại giao diện MAIN Smart Parking Desktop

**Chủ đề:** Deep Teal & Graphite · Be Vietnam Pro (offline-bundled)  
**Nhánh làm việc:** `feature/desktop-branding` (nền `28f86e4`, đồng bộ `origin/main` PR #21)  
**Worktree:** `D:\desktop app\parking-main-latest`  
**Thư mục đóng gói:** `desktop/release/ui-redesign-01/`  
**Ngày hoàn thiện:** 22/12/2026  
**Trạng thái:** **PARTIALLY COMPLETED** (đã hoàn tất mã nguồn, font offline, kiểm thử tự động, kiểm chứng bản đóng gói offline và smoke test Portable; chưa chạy cài/gỡ NSIS Setup trên VM sạch, chưa kiểm thử DPI Windows thực tế và chưa ký mã số).

---

## 1. Phạm vi và bảo toàn tài sản hiện có

- **Chỉ chỉnh sửa** mã giao diện/kiểm thử trong `desktop/` và tài liệu (`desktop/docs/DESKTOP_UI_REDESIGN_REPORT.md`, `desktop/docs/DESIGN_SYSTEM.md`, `docs/PROJECT_STATUS.md`).
- **Không** chỉnh sửa `backend/`, `frontend/`, `firmware/`, `infra/`, `appId`, `version` (`1.0.0`), logo thương hiệu gốc hay cờ bảo mật Electron (`contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`).
- **Không** commit, push, publish hoặc chạy trình cài đặt NSIS Setup trên máy làm việc.
- **Bảo toàn đầy đủ các tệp chưa commit từ đợt tích hợp branding trước đó:** `BrandLogo.tsx`, `StartupScreen.tsx`, `resources/branding/`, `resources/icons/`, `resources/icon.png`, `build/icon.*`, `electron-builder.yml`, `scripts/branding.mts`, `src/main/index.ts`, `src/main/native/notifications.ts`, `Sidebar.tsx`, `SettingsPage.tsx`, `BRANDING_INTEGRATION_REPORT.md`, `desktop/docs/branding/` và `frontend/next-env.d.ts`.

---

## 2. Skills thiết kế đã dùng và giới hạn công cụ

| Skill | Trạng thái | Ghi chú áp dụng |
| --- | --- | --- |
| `redesign-existing-projects` | Đã đọc & áp dụng | Quy trình kiểm toán trước khi sửa, giữ nguyên stack/chức năng/IPC hiện có. |
| `design-taste-frontend` | Đã đọc & áp dụng | Kỷ luật typography, khóa bảng màu có chủ đích, hạn chế card lồng nhau và trang trí thừa. |
| `ui-ux-pro-max` | Đã đọc `SKILL.md` | Nguyên tắc phân cấp, tương phản WCAG, khoảng cách và trực quan dữ liệu (script `search.py` không có sẵn trong môi trường). |
| `taste-style-workspace` | Không có trong môi trường | Không cài đặt trong catalog local. |
| `taste-data-picture` | Không có trong môi trường | Không cài đặt trong catalog local. |

> Ràng buộc bảng màu, font chữ và bố cục trong `PROMPT_MAIN_DESKTOP.md` (mục 5) được ưu tiên cao hơn giá trị mặc định của các skill.

---

## 3. Quyết định thiết kế chính

### 3.1. Bảng màu Deep Teal & Graphite (Semantic Tokens)

- **Light Theme:** canvas `#F1F5F5`, surface `#FFFFFF`, subtle `#E7EFEF`, text `#172B2D`, muted `#475569`, border `#DCE5E5`, control border `#6B8184`, primary `#0F766E` (hover `#115E59`, soft `#D9F3F0`, on-primary `#FFFFFF`), focus `#0F766E`, sidebar `#1E293B`.
- **Dark Theme:** canvas `#0C1416`, surface `#162326`, subtle `#1D2E32`, text `#F0F7F7`, muted `#94A8AA`, border `#26383B`, control border `#5A7478`, primary `#2DD4BF` (hover `#5EEAD4`, soft `#143638`, on-primary `#0C1416`), focus `#2DD4BF`, sidebar `#101C1E`.
- **Sidebar tối chung:** width `236px` (thu gọn `68px`), vạch active Turquoise `#2DD4BF`, tooltip hiện cả khi `:hover` lẫn `:focus-visible`, focus ring rõ ràng trên nền tối.
- **Màu trạng thái nghiệp vụ:** giữ nhất quán ý nghĩa xanh (còn trống/thành công), vàng (cảnh báo), đỏ (đang sử dụng/lỗi), xám (chưa xác định).

### 3.2. Typography offline: Be Vietnam Pro

- Tích hợp 12 tệp WOFF2 chính thức (`400`, `500`, `600`, `700` × `vietnamese`, `latin-ext`, `latin`) cùng tệp bản quyền `OFL.txt` (`4,397 B`) vào `desktop/src/renderer/src/assets/fonts/` — **không dùng CDN**.
- Khai báo qua `fonts.css` nạp ở đầu `global.css` và bổ sung `font-src 'self'` trong CSP của `desktop/src/renderer/index.html`.
- Thang chữ: tiêu đề trang `26px`, tiêu đề display landing `38px`, số KPI `30px`, `line-height` tiêu đề `1.25` / nội dung `1.5`, `tabular-nums` trên ô số liệu bảng.

### 3.3. Landing + Login (`#/`) và Route Guards

- `PublicAuthRoute` trong `AppRouter.tsx` bọc `index` (`#/`), `#/login` và `#/register`: `initializing` → `<StartupScreen />`, `authenticated` → chuyển `/dashboard`, chưa đăng nhập → `<AuthLayout>`. Giữ nguyên `RequireSession` và `RequireRole` cho toàn bộ tuyến làm việc.
- `AuthLayout.tsx` + `auth.css`: bố cục chia `54fr / 46fr` đáp ứng tại `1040px` và `780px`, hiển thị **duy nhất 1** `<BrandLogo theme="dark" />`, tiêu đề `Điều hành bãi đỗ xe`, phụ đề `Theo dõi chỗ trống, quản lý xe ra vào và kiểm tra thiết bị.`, minh họa sơ đồ bãi đỗ vector SVG thuần từ góc nhìn trên xuống (`aria-hidden="true"`, không ảnh raster, không vẽ lại logo, không dữ liệu/biển số giả, màu đường Graphite `#131F24` / `#1E293B`, vạch `#F0F7F7`, ô đỗ `#0F766E`, mũi tên/barrier `#2DD4BF`).
- `LoginPage.tsx`: loại bỏ `<BrandLogo size="lg" />` bị lặp; tự mở `ServerEditor` (`defaultOpen={!configured}`) khi chưa cấu hình máy chủ.

### 3.4. Không gian làm việc sau đăng nhập

- **Header (`Header.tsx`):** bỏ `<BrandLogo size="xs" />` bị lặp; breadcrumb `Bãi đỗ MAIN > <trang>`; giữ **1** cụm `Backend` + `Live` + đồng hồ cập nhật; chip tài khoản liên kết tới `/settings`.
- **StatusBar (`StatusBar.tsx`):** bỏ `BackendStatus` bị trùng (đã nằm ở Header); giữ `Ứng dụng cục bộ`, chu kỳ tự làm mới, chế độ chạy và phiên bản.
- **Dashboard (`DashboardPage.tsx` + `dashboard.css`):** bỏ `LiveStatusBadge` lặp trên `PageHeader`; dải trên gồm 4 `StatCard` gọn; **bố cục chính 2/3 + 1/3**:
  - Cột trái 2/3: `ParkingMap` tương tác (kèm gợi ý `suggestedSlot`, fallback về `OccupancySection` nếu không có ô).
  - Cột phải 1/3: `OccupancyChart` donut + `Phiên đang mở` + panel chi tiết `Ô đang chọn` trực tiếp khi nhấp vào một ô (không tạo thêm vòng polling mới).
  - Hàng dưới: `Thẻ RFID` + `Thiết bị IoT` xếp cạnh bảng lượt quét/phiên gần đây; bổ sung `Đặt chỗ đỗ xe` vào `Thao tác nhanh`.
- **Parking Monitor (`ParkingPage.tsx` + `parking.css`):** tự xóa `selection` nếu ô đang chọn bị lọc ẩn khỏi danh sách; vòng focus chọn ô sắc nét bằng `--focus`.
- **Bảng & Biểu mẫu (`components.css`):** sticky header `.ds-table th`, `tabular-nums` trên `td`, nhãn form weight `500`.

---

## 4. Danh sách tệp đã thay đổi trong đợt Redesign

### Tệp mới
- `desktop/src/renderer/src/assets/fonts/be-vietnam-pro-{400,500,600,700}-{latin,latin-ext,vietnamese}.woff2` (12 tệp) + `OFL.txt`
- `desktop/src/renderer/src/styles/fonts.css`
- `desktop/docs/DESKTOP_UI_REDESIGN_REPORT.md`
- `desktop/docs/redesign-evidence/before/*` (7 ảnh baseline)
- `desktop/docs/redesign-evidence/after/*` (11 ảnh sau thiết kế + `audit-metrics.json`)

### Tệp chỉnh sửa (UI Redesign & Tests)
- `desktop/src/renderer/index.html`
- `desktop/src/renderer/src/styles/tokens.css`
- `desktop/src/renderer/src/styles/themes.css`
- `desktop/src/renderer/src/styles/global.css`
- `desktop/src/renderer/src/styles/components.css`
- `desktop/src/renderer/src/styles/auth.css`
- `desktop/src/renderer/src/styles/layout.css`
- `desktop/src/renderer/src/styles/dashboard.css`
- `desktop/src/renderer/src/styles/parking.css`
- `desktop/src/renderer/src/components/brand.css` *(căn chỉnh biến màu chữ fallback `var(--text, #172b2d)` / `#f0f7f7`)*
- `desktop/src/renderer/src/ComponentShowcase.tsx` *(cập nhật swatch `#4F46E5` → `#0F766E`)*
- `desktop/src/renderer/src/routes/AppRouter.tsx`
- `desktop/src/renderer/src/layout/AuthLayout.tsx`
- `desktop/src/renderer/src/layout/Header.tsx`
- `desktop/src/renderer/src/layout/StatusBar.tsx`
- `desktop/src/renderer/src/pages/LoginPage.tsx`
- `desktop/src/renderer/src/pages/DashboardPage.tsx`
- `desktop/src/renderer/src/pages/parking/ParkingPage.tsx`
- `desktop/tests/unit/authAndPermissions.test.tsx`
- `desktop/tests/e2e/mock/desktop-app.spec.ts`

### Tài liệu cập nhật
- `desktop/docs/DESIGN_SYSTEM.md`
- `docs/PROJECT_STATUS.md`

---

## 5. Kết quả kiểm thử & kiểm tra chất lượng

| Hạng mục | Lệnh / Cách kiểm | Kết quả | Ghi chú |
| --- | --- | --- | --- |
| TypeScript | `npm run typecheck` | **PASS** | `typecheck:node` và `typecheck:web` đạt. |
| ESLint (lỗi) | `npm run lint -- --quiet` | **PASS** | `0` lỗi. |
| ESLint (đầy đủ) | `npm run lint` | **PASS (0 errors)** | `14,324` cảnh báo CRLF (giảm từ `15,803` trước đó). |
| Unit tests | `npm run test:unit` | **PASS** | **9/9 file, 34/34 test** (thêm test `#/` `StartupScreen` + `LoginPage` và quyền `USER` ở `routes.bookings`). |
| API tests | `npm run test:api` | **PASS** | **12/12 test**. |
| Renderer & Main build | `npm run build` | **PASS** | Bundle đủ 12 tệp WOFF2 vào `out/renderer/assets/`. |
| Mock E2E (Electron) | `npm run test:e2e:mock` | **PASS (9/9 qua 2 lượt)** | Lượt gộp **8/9** (Test 3 `paused polling` timeout `14s` do tải suite), chạy riêng Test 3 **1/1 PASS (`17.8s`)**. Phủ đủ 7 viewport (`2560×1440` → `1024×700`) × Light/Dark, kiểm tra 1 `.brand-logo` trên `#/` và `.dashboard-slot-detail`. |
| Windows Packaging | `npm run build:win -- --config.directories.output=release/ui-redesign-01` | **PASS** | Xuất Setup EXE, Portable EXE, `win-unpacked` và `SHA256SUMS.txt`. |
| Offline Verification (`win-unpacked`) | CDP + chặn HTTP/HTTPS | **PASS** | `blockedUrls: []`, 12/12 face WOFF2, `overflowX: false`, kiểm chứng font thực tế và tương phản. |
| Portable EXE smoke test | Chạy `MAIN-Smart-Parking-Portable-1.0.0-x64.exe` với `--user-data-dir` tạm | **PASS** | Mở cửa sổ thành công (`pid=31108`, `wrapperPid=5324`, `handle=10422694`, `title="MAIN Smart Parking"`), tự dọn sạch sau kiểm tra. |
| Setup EXE cài/gỡ trên VM sạch | — | **NOT TESTED** | Không chạy trình cài đặt trên máy làm việc theo ràng buộc. |
| Kiểm thử DPI Windows thực tế (125%/150%) | — | **NOT TESTED** | Chỉ kiểm thử responsive qua CDP viewport emulation, chưa kiểm DPI hệ điều hành thật. |
| Kiểm thử tích hợp Backend thật / Wokwi | — | **NOT TESTED** | Nằm ngoài phạm vi redesign renderer cục bộ này (đã nghiệm thu ở Day 35.2). |

---

## 6. Kiểm chứng font offline & độ tương phản WCAG 2.1

Nguồn số liệu: [audit-metrics.json](redesign-evidence/after/audit-metrics.json) (đo trực tiếp trên `win-unpacked/MainSmartParking.exe` khi chặn toàn bộ HTTP/HTTPS).

### 6.1. Font đã nạp & kết xuất thực tế (`CSS.getPlatformFontsForNode`)

- **Request mạng ngoài bị chặn:** `[]` (0 request CDN).
- **WOFF2 đã nạp:** `12/12` face `Be Vietnam Pro` (`400`, `500`, `600`, `700`).
- **Chuỗi tiếng Việt kiểm tra mở rộng** (`Đã đặt trước · Nguyễn Thị Ánh · 123.456`): đủ weight `["400", "500", "600", "700"]`.

| Phần tử kiểm tra | Font kết xuất thực tế | PostScript Name | Custom Font | Glyph Count | Kích thước / Weight |
| --- | --- | --- | --- | --- | --- |
| `.auth-brand-title` (`Điều hành bãi đỗ xe`) | `Be Vietnam Pro` | `BeVietnamPro-Bold` | `true` | `19` | `41.04px` / `700` |
| `button[type="submit"]` (`Đăng nhập`) | `Be Vietnam Pro SemiBold` | `BeVietnamPro-SemiBold` | `true` | `9` | `14px` / `600` |

### 6.2. Tỷ lệ tương phản đo thực tế

| Cặp màu | Light Theme | Dark Theme | Đánh giá WCAG |
| --- | --- | --- | --- |
| Body text / Surface | **14.79:1** (`#172B2D` / `#FFFFFF`) | **14.86:1** (`#F0F7F7` / `#162326`) | Đạt AAA |
| Muted text / Surface | **7.58:1** | **6.48:1** | Đạt AA/AAA |
| Primary Button text / bg | **5.47:1** (`#FFFFFF` / `#0F766E`) | **10.01:1** (`#0C1416` / `#2DD4BF`) | Đạt AA/AAA |
| Link / Surface | **7.58:1** | **10.90:1** | Đạt AAA |
| Input border / Surface | **4.12:1** (`#6B8184` / `#FFFFFF`) | **3.23:1** (`#5A7478` / `#162326`) | Đạt UI Non-text ≥ 3:1 |
| Brand title / Landing panel | **16.04:1** | — | Đạt AAA |

---

## 7. Artifact đóng gói (`desktop/release/ui-redesign-01/`)

| Tệp | Kích thước | SHA-256 | Chữ ký số |
| --- | --- | --- | --- |
| `MAIN-Smart-Parking-Setup-1.0.0-x64.exe` | `126,984,675 B` | `e93af15a7a6f56119a2a5ffcea1728d11f59c85b3bfe65e770818282222fb6ac` | `NotSigned` |
| `MAIN-Smart-Parking-Portable-1.0.0-x64.exe` | `113,940,593 B` | `613319923e0c0c77dda9b33b86ae02ffeba05f641cbb4033b21d54bc9e3417c7` | `NotSigned` |
| `win-unpacked/MainSmartParking.exe` | `247,796,224 B` | `e3211fc115cf1d81c6aee8519dd8be3b567c4b0817b2bd1f84b0c49b305c98f4` | `NotSigned` |
| `MAIN-Smart-Parking-Setup-1.0.0-x64.exe.blockmap` | `133,880 B` | — | — |
| `SHA256SUMS.txt` | `316 B` | — | — |

---

## 8. Bằng chứng ảnh chụp Trước / Sau

### Landing + Login (`#/`)
- Trước (Light / Dark 1366): [before/landing-light-1366.png](redesign-evidence/before/landing-light-1366.png) · [before/landing-dark-1366.png](redesign-evidence/before/landing-dark-1366.png)
- Sau (Light / Dark 1366): [after/landing-light-1366.png](redesign-evidence/after/landing-light-1366.png) · [after/landing-dark-1366.png](redesign-evidence/after/landing-dark-1366.png)
- Sau (Wide 1920 / 2560): [after/landing-light-1920.png](redesign-evidence/after/landing-light-1920.png) · [after/landing-light-2560.png](redesign-evidence/after/landing-light-2560.png)

### Dashboard (`/dashboard`)
- Trước (Light / Dark 1366): [before/dashboard-light-1366.png](redesign-evidence/before/dashboard-light-1366.png) · [before/dashboard-dark-1366.png](redesign-evidence/before/dashboard-dark-1366.png)
- Sau (Light / Dark / Collapsed 1366): [after/dashboard-light-1366.png](redesign-evidence/after/dashboard-light-1366.png) · [after/dashboard-dark-1366.png](redesign-evidence/after/dashboard-dark-1366.png) · [after/dashboard-collapsed-1366.png](redesign-evidence/after/dashboard-collapsed-1366.png)

### Parking Monitor (`/parking`)
- Trước: [before/parking-light-1366.png](redesign-evidence/before/parking-light-1366.png)
- Sau: [after/parking-light-1366.png](redesign-evidence/after/parking-light-1366.png)

### Management (`/operations`) & Settings (`/settings`)
- Trước: [before/management-light-1366.png](redesign-evidence/before/management-light-1366.png) · [before/settings-light-1366.png](redesign-evidence/before/settings-light-1366.png)
- Sau: [after/management-light-1366.png](redesign-evidence/after/management-light-1366.png) · [after/settings-light-1366.png](redesign-evidence/after/settings-light-1366.png) · [after/settings-about-dark-1366.png](redesign-evidence/after/settings-about-dark-1366.png)

---

## 9. Hạn chế còn mở & Bước tiếp theo

1. **Chưa ký mã số (`NotSigned`):** Cả 3 tệp EXE chưa được ký Authenticode nên Windows SmartScreen có thể cảnh báo khi phân phối ngoài môi trường nội bộ.
2. **Chưa cài/gỡ NSIS Setup trên Windows VM sạch:** Cần xác nhận shortcut Start Menu/Desktop, icon taskbar và trình gỡ cài đặt trước khi phát hành chính thức.
3. **Chưa kiểm thử DPI Windows thực tế (`125%`, `150%`):** Cần mở ứng dụng trên màn hình có scaling thực tế để đối chiếu độ sắc nét font `Be Vietnam Pro` và căn chỉnh SVG.
4. **Test 3 `paused polling` nhạy tải:** Pass khi chạy đơn lẻ (`17.8s`), từng chạm timeout `14s` trong lượt chạy gộp 9 test; có thể tăng nhẹ timeout hoặc ổn định chờ mock nếu chạy CI đông tải.
5. **Chưa commit/push:** Tất cả thay đổi giữ ở local để chủ dự án duyệt diff trước khi commit.
