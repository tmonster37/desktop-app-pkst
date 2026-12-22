# MAIN Smart Parking Desktop — Báo cáo tích hợp bộ nhận diện MP Deep Teal & Graphite

Ngày thực hiện: 22/12/2026 · Nhánh: `feature/desktop-branding` (HEAD gốc `28f86e4`) · Phiên bản ứng dụng: `1.0.0` · `appId`: `vn.parking.desktop`

**Kết luận tổng thể:** **`PARTIALLY COMPLETED`**
Bộ nhận diện thương hiệu **MP Deep Teal & Graphite** đã được trích xuất sạch (nền trong suốt, khử viền trắng trên Dark Mode), tích hợp đồng bộ vào toàn bộ màn hình chính, Main Process, System Tray, Notification, Favicon và đóng gói thành công Windows Portable x64 + NSIS Setup x64 (`release/branding-teal-01/`). Chưa đánh dấu `COMPLETED` do: cả 3 file EXE chưa ký số (`NotSigned`), chưa cài đặt/gỡ thử `Setup.exe`, chưa đổi Windows OS DPI thực tế `125%/150%`, còn 2 ca E2E mock cũ không liên quan branding bị FAIL khi chạy gộp cửa sổ hiển thị, và 4 skill tùy chọn không có sẵn trong môi trường cục bộ.

---

## 1. Danh sách logo gốc đã sử dụng

Toàn bộ ảnh đính kèm được bảo tồn nguyên vẹn trong `desktop/resources/branding/original/`:

| Tệp gốc lưu trữ | Nguồn ảnh đính kèm | Kích thước / định dạng | Mục đích |
| --- | --- | --- | --- |
| `resources/branding/original/app-icon-source.png` | `media_1797942478162_a019b2e5.png` | `2000×2000` RGBA PNG | Biểu tượng ứng dụng Windows MP Deep Teal squircle (tách bỏ lề trong suốt thừa và nhiễu góc). |
| `resources/branding/original/logo-concepts-sheet.jpg` | `media_1797942478483_7aa489b8.jpg` | `2000×2000` RGB JPEG | Bảng 4 concept; trích riêng **Concept 1 (góc trên trái)** `x:156..878, y:525..727` là mẫu MP Deep Teal & Graphite đã duyệt. |
| `resources/branding/original/brand-identity-sheet.jpg` | `media_1797942478651_d7f38256.jpg` | `2000×1125` RGB JPEG | Tài liệu tham chiếu quy chuẩn màu, tỷ lệ, dark/light và typography (`Be Vietnam Pro`). Không dùng trực tiếp trong runtime. |

Logo cũ (`logo-original.webp`, `options.webp`, `logo-horizontal.png`) và tài nguyên template không dùng (`electron.svg`, `wavy-lines.svg`) đã được di chuyển sang `desktop/resources/branding/archive/` (không xóa, không đóng gói vào `app.asar`).

---

## 2. Vai trò từng phiên bản logo

| Tệp tài nguyên | Kích thước | Nền | Vai trò |
| --- | --- | --- | --- |
| `resources/branding/logo-horizontal-light.png` | `722×202` | Trong suốt | Logo ngang đầy đủ cho nền sáng (`#F1F5F5`, `#FFFFFF`). Biểu tượng MP Deep Teal/Turquoise + chữ Graphite `#1E293B`. |
| `resources/branding/logo-horizontal-dark.png` | `722×202` | Trong suốt | Logo ngang đầy đủ cho nền tối (`#0C1416`, `#101C1E`, `#162326`). Giữ nguyên hình học & màu MP, chữ đổi `#F0F7F7`. |
| `resources/branding/logo-symbol.png` | `326×202` | Trong suốt | Biểu tượng MP độc lập (dùng cho Login `80px`, Register `48px`). |
| `resources/branding/app-icon.png` | `1024×1024` | Trong suốt (lề `24px`) | App icon squircle cho Splash (`112px`), Sidebar thu gọn (`36px`). |
| `resources/branding/logo-monochrome-dark.png` | `722×202` | Trong suốt | Logo ngang đơn sắc `#172B2D` (nền sáng). |
| `resources/branding/logo-monochrome-light.png` | `722×202` | Trong suốt | Logo ngang đơn sắc `#F0F7F7` (nền tối). |
| `resources/icons/icon-{16,20,24,32,40,48,64,96,128,256,512,1024}.png` | `16`–`1024` | Trong suốt | Bộ PNG đa độ phân giải; các cỡ `16, 20, 24, 32` cắt sát squircle để chữ MP rõ nét ở kích thước nhỏ. |
| `resources/icons/tray-icon.png` | `32×32` | Trong suốt | Icon chuyên dụng cho System Tray Windows (không ép thu về `16×16`). |
| `resources/icon.png` | `512×512` | Trong suốt | Icon `BrowserWindow` và `NotificationService`. |
| `build/icon.ico` (+ `installerIcon.ico`, `uninstallerIcon.ico`) | 7 khung | Trong suốt | Multi-resolution ICO chứa đủ 7 khung PNG: `16, 24, 32, 48, 64, 128, 256` (`77,458` bytes). |
| `build/icon.png`, `build/icon.icns` | `1024×1024` / ICNS | Trong suốt | Tài nguyên đóng gói đa nền tảng. |

---

## 3. Danh sách file đã tạo

- `desktop/resources/branding/original/app-icon-source.png`
- `desktop/resources/branding/original/logo-concepts-sheet.jpg`
- `desktop/resources/branding/original/brand-identity-sheet.jpg`
- `desktop/resources/branding/logo-horizontal-light.png`
- `desktop/resources/branding/logo-horizontal-dark.png`
- `desktop/resources/branding/logo-symbol.png`
- `desktop/resources/branding/logo-monochrome-dark.png`
- `desktop/resources/branding/logo-monochrome-light.png`
- `desktop/resources/branding/app-icon.png`
- `desktop/resources/icons/icon-{20,40,96}.png` và `desktop/resources/icons/tray-icon.png` (cùng tái tạo `16, 24, 32, 48, 64, 128, 256, 512, 1024`)
- `desktop/build/installerIcon.ico`, `desktop/build/uninstallerIcon.ico`
- `desktop/tests/unit/brandLogo.test.tsx`
- `desktop/docs/branding-teal-evidence/` (`before/`, `after/`, `portable/`, `after/windows-exe-icons.png`)
- `desktop/docs/BRANDING_TEAL_INTEGRATION_REPORT.md`
- `desktop/release/branding-teal-01/` (gói Portable, Setup, `win-unpacked`, `SHA256SUMS.txt`)

---

## 4. Danh sách file đã chỉnh sửa

- `desktop/scripts/branding.mts` — viết lại bộ sinh logo từ ảnh gốc với thuật toán khử nền trắng per-hue (`unmatteFromWhite`) + dọn nhiễu JPEG, sinh đầy đủ PNG, ICO 7 khung, ICNS.
- `desktop/src/renderer/src/components/BrandLogo.tsx` — nâng cấp API đầy đủ `variant` (`full | horizontal | symbol | app-icon | monochrome`), `size` (`xs | sm | md | lg | xl | 2xl | custom`), `theme` (`light | dark | auto` qua `MutationObserver` trên `data-theme`), `showText`, `width`, `height`, `alt`/`aria-hidden` chuẩn accessibility, không lặp tên thương hiệu.
- `desktop/src/renderer/src/components/brand.css` — bỏ `border-radius: 8%` chung, bổ sung style cho `.brand-wordmark`, `.brand-splash` (`#F1F5F5` Light / `#0C1416` Dark, spinner tối giản), `.shell-about-brand`.
- `desktop/src/renderer/src/components/landing/LandingHeader.tsx` — dùng `<BrandLogo variant="horizontal" size="md" theme="auto" />` (`196px`).
- `desktop/src/renderer/src/components/StartupScreen.tsx` — dùng `<BrandLogo variant="app-icon" size="xl" showText={false} />` (`112px`), `MAIN Smart Parking`, version thực tế, spinner tôn trọng `prefers-reduced-motion`.
- `desktop/src/renderer/src/layout/AuthLayout.tsx` — chuyển logo lặp ở panel trái sang nhãn văn bản gọn `auth-brand-kicker` để không trùng 2 `.brand-logo` trên cùng màn hình.
- `desktop/src/renderer/src/pages/LoginPage.tsx` — thêm `<BrandLogo variant="symbol" size="lg" theme="auto" showText className="auth-login-brand" />` (`80px`).
- `desktop/src/renderer/src/pages/RegisterPage.tsx` — thêm `<BrandLogo variant="symbol" size="sm" theme="auto" showText className="auth-register-brand" />` (`48px`).
- `desktop/src/renderer/src/layout/Sidebar.tsx` — mở rộng: `horizontal` `width={172}` `theme="dark"`; thu gọn: `app-icon` `36px` kèm `title`/`data-tooltip="MAIN Smart Parking"`.
- `desktop/src/renderer/src/pages/SettingsPage.tsx` — tab **Giới thiệu** dùng `<BrandLogo variant="horizontal" size="lg" theme="auto" />` (`228px`).
- `desktop/src/renderer/src/styles/auth.css` & `layout.css` — căn chỉnh `.auth-brand-kicker`, `.auth-login-brand`, `.auth-register-brand`, khóa chiều cao `.shell-brand` (`64px`) và tooltip khi sidebar thu gọn.
- `desktop/src/main/index.ts` — trỏ `trayIcon` sang `../../resources/icons/tray-icon.png?asset`.
- `desktop/src/main/native/tray.ts` — dùng trực tiếp `nativeImage.createFromPath(this.iconPath)` thay vì ép resize về `16×16`.
- `desktop/electron-builder.yml` — bổ sung `resources/icons/tray-icon.png` vào `files:`.

Không chỉnh sửa `backend/`, `frontend/`, `firmware/`, database, API nghiệp vụ, MQTT, cơ chế đăng nhập/phân quyền hay bố cục 10 trang nghiệp vụ.

---

## 5. Cấu trúc thư mục tài nguyên mới

```text
desktop/
├── resources/
│   ├── branding/
│   │   ├── original/
│   │   │   ├── app-icon-source.png
│   │   │   ├── brand-identity-sheet.jpg
│   │   │   └── logo-concepts-sheet.jpg
│   │   ├── archive/                    # Logo cũ & SVG template (không đóng gói)
│   │   │   ├── logo-horizontal.png
│   │   │   ├── logo-original.webp
│   │   │   ├── options.webp
│   │   │   └── template-assets/
│   │   │       ├── electron.svg
│   │   │       └── wavy-lines.svg
│   │   ├── app-icon.png
│   │   ├── logo-horizontal-dark.png
│   │   ├── logo-horizontal-light.png
│   │   ├── logo-monochrome-dark.png
│   │   ├── logo-monochrome-light.png
│   │   └── logo-symbol.png
│   ├── icons/
│   │   ├── icon-16.png ... icon-1024.png
│   │   └── tray-icon.png
│   └── icon.png
├── build/
│   ├── icon.icns
│   ├── icon.ico
│   ├── icon.png
│   ├── installerIcon.ico
│   └── uninstallerIcon.ico
└── scripts/
    └── branding.mts
```

---

## 6. Các vị trí đã thay thế logo

- **Landing Page Header**: `logo-horizontal-light/dark.png` (`196×54.8px`), tự đổi theo Light/Dark/System.
- **Splash Screen**: `app-icon.png` (`112×112px`), `MAIN Smart Parking`, phiên bản `v1.0.0` (trong bản đóng gói), nền `#F1F5F5` / `#0C1416`.
- **Login Screen**: `logo-symbol.png` (`80×49.6px`) + wordmark `MAIN` Bold / `Smart Parking` Medium.
- **Register Screen**: `logo-symbol.png` (`48×29.7px`) + wordmark gọn.
- **Sidebar mở rộng**: `logo-horizontal-dark.png` (`172×48.1px`).
- **Sidebar thu gọn**: `app-icon.png` (`36×36px`), căn giữa, có tooltip `MAIN Smart Parking`.
- **Settings → Giới thiệu**: `logo-horizontal-light/dark.png` (`228×63.8px`).
- **HTML Favicon**: `resources/icons/icon-32.png` (hash thành `icon-32-CDqY09iX.png`).
- **BrowserWindow & Native Notification**: `resources/icon.png` (`512×512`).
- **System Tray**: `resources/icons/tray-icon.png` (`32×32`).
- **Windows PE / Setup / Uninstaller / Portable EXE**: `build/icon.ico` (7 khung PNG `16..256`).
- **10 trang nghiệp vụ**: kế thừa đồng bộ qua layout dùng chung (`Sidebar` + `Header` + `MainLayout`), không thêm logo thừa vào từng card/bảng.

---

## 7. Các skill đã sử dụng

- **Đã đọc và áp dụng**:
  - `ui-ux-pro-max` (`C:\Users\ASUS\.gemini\config\plugins\antigravity-kit-plugin\skills\ui-ux-pro-max\SKILL.md`) — kiểm tra tỷ lệ logo, khoảng cách an toàn, độ tương phản Light/Dark, `alt`/ARIA tránh đọc lặp tên thương hiệu, nhất quán font `Be Vietnam Pro`.
  - `design-taste-frontend` (`C:\Users\ASUS\.gemini\config\plugins\elite-workflows-and-taste\skills\design-taste-frontend\SKILL.md`) — giữ nguyên kỷ luật bảng màu Deep Teal & Graphite, không thêm glow/card/hiệu ứng thừa.
- **Không có sẵn trong môi trường cục bộ**: `taste-brand-mark`, `ui-ux-pro-max:brand`, `taste-image-direction`, `taste-style-workspace`.

---

## 8. Kết quả kiểm thử

| Hạng mục | Trạng thái | Ghi chú / bằng chứng |
| --- | --- | --- |
| `npm run typecheck` | **PASS** | `tsc --noEmit` cho `node` và `web` đều Exit `0`. |
| `npm run lint -- --quiet` | **PASS** | `0` lỗi sau khi sửa `no-useless-assignment` tại `BrandLogo.tsx`. |
| `npm run test:unit` | **PASS** | `11/11` file, `43/43` test (gồm 4 test mới trong `tests/unit/brandLogo.test.tsx`). |
| `npm run test:api` | **PASS** | `12/12` test pass (`0` fail). |
| `npm run build` | **PASS** | `main`, `preload`, `renderer` build sạch; 6 PNG branding + `icon-32.png` được hash vào `out/renderer/assets/`. |
| `npm run test:e2e:mock` | **FAIL (2/11)** | `9/11` PASS (gồm `1-2`, `3 & 8`, `10-11 & 14`, reconnect, RBAC, backend unavailable, landing viewports, redesign viewports, Test 15). 2 ca FAIL không liên quan branding: `paused polling` (timeout chờ S1 Unknown) và `4-7 & 9` (cửa sổ đổi sang `Thẻ RFID` trong lúc chạy hiển thị). |
| Đa độ phân giải & DPR mô phỏng Chromium (`1024×700`, `1366×768`, `1536×864`, `1920×1080`, `2560×1440`, DPR `1 / 1.25 / 1.5`) | **PASS** | `overflowX=false`, `ratioDiff <= 0.001`, `console errors = 0` trên cả Light & Dark. |
| Kiểm tra ASAR (`release/branding-teal-01`) | **PASS** | `7,240` entries; đủ `resources/icon.png`, `resources/icons/icon-32.png`, `resources/icons/tray-icon.png` khớp byte-for-byte; `0` logo cũ, `0` `.env`, `0` `out/*.map`. |
| Kiểm tra 7 khung ICO trong 3 EXE | **PASS** | `16, 24, 32, 48, 64, 128, 256` khớp byte-for-byte (`allMatch=true`) trong `MainSmartParking.exe`, `Setup.exe`, `Portable.exe`. |
| Trích xuất icon Windows (`ExtractAssociatedIcon`) | **PASS** | `after/windows-exe-icons.png` xác nhận cả 3 EXE hiển thị MP Deep Teal squircle. |
| Smoke test chạy trực tiếp Portable EXE | **PASS** | Profile cô lập tạm `--user-data-dir`: `PORTABLE_SMOKE_OK pid=31596 wrapperPid=34984 handle=3672942 title=MAIN Smart Parking`. |
| Windows OS Scaling thật `125% / 150%` | **NOT TESTED** | Không thay đổi cấu hình Display Scaling của Windows; mới kiểm chứng DPR mô phỏng trong Chromium. |
| Cài đặt / gỡ `Setup.exe`, shortcut Desktop/Start Menu, uninstaller icon thực tế | **NOT TESTED** | Theo quy tắc không tự ý cài đặt/gỡ ứng dụng hoặc xóa Windows icon cache/Registry. |
| Chụp ảnh Taskbar / Alt+Tab / System Tray Windows thực tế | **NOT TESTED** | Chưa chụp vùng shell hệ điều hành Windows. |
| Ký số Authenticode | **NOT TESTED** | Chưa cấu hình chứng thư (`NotSigned`). |

---

## 9. Ảnh chụp trước và sau

- **Trước (`before/`, `1366×768`)**:
  - `docs/branding-teal-evidence/before/splash-light.png`
  - `docs/branding-teal-evidence/before/landing-light.png`
  - `docs/branding-teal-evidence/before/login-light.png`
  - `docs/branding-teal-evidence/before/sidebar-expanded.png`
  - `docs/branding-teal-evidence/before/sidebar-collapsed.png`
  - `docs/branding-teal-evidence/before/about-light.png`
- **Sau (`after/`, đa độ phân giải & Light/Dark)**:
  - `docs/branding-teal-evidence/after/splash-light.png`, `splash-dark.png`
  - `docs/branding-teal-evidence/after/landing-light.png`, `landing-dark.png`, `landing-1024x700.png`, `landing-1536x864.png`, `landing-1920x1080.png`, `landing-2560x1440.png`
  - `docs/branding-teal-evidence/after/login-light.png`, `login-dark.png`, `register-light.png`
  - `docs/branding-teal-evidence/after/sidebar-expanded-light.png`, `sidebar-expanded-dark.png`, `sidebar-collapsed.png`
  - `docs/branding-teal-evidence/after/about-light.png`, `about-dark.png`
  - `docs/branding-teal-evidence/after/windows-exe-icons.png`
- **Bản đóng gói (`portable/`, ASAR `v1.0.0`)**:
  - `docs/branding-teal-evidence/portable/splash-light.png` (`v1.0.0`)
  - `docs/branding-teal-evidence/portable/landing-light.png` (`v1.0.0`)
  - `docs/branding-teal-evidence/portable/login-light.png` (`v1.0.0`)
  - `docs/branding-teal-evidence/portable/sidebar-expanded.png`, `sidebar-collapsed.png`
  - `docs/branding-teal-evidence/portable/about-light.png` (`Phiên bản: 1.0.0`, `Electron: 44.12.1`, `Ứng dụng cục bộ`)

---

## 10–13. Đường dẫn phát hành, SHA-256 & Chữ ký số (`release/branding-teal-01/`)

| Tệp | Kích thước | Product / Version | Authenticode | SHA-256 |
| --- | --- | --- | --- | --- |
| `desktop/release/branding-teal-01/MAIN-Smart-Parking-Portable-1.0.0-x64.exe` | `114,813,878 B` | `MAIN Smart Parking` / `1.0.0` | `NotSigned` | `8e4234b1aa202a199c246bae821e926f8dfdf781129cf379b990027a75090e8c` |
| `desktop/release/branding-teal-01/MAIN-Smart-Parking-Setup-1.0.0-x64.exe` | `127,485,438 B` | `MAIN Smart Parking` / `1.0.0` | `NotSigned` | `8ae167033d5240d63497aaba852f280bcc5a751f4f9521ed9c368de153180709` |
| `desktop/release/branding-teal-01/win-unpacked/MainSmartParking.exe` | `247,750,144 B` | `MAIN Smart Parking` / `1.0.0.0` | `NotSigned` | `5a015edb0200e5acb1418f73020aa8dad8967381bdc47649165d045ecbcf0b7c` |

Tệp tổng hợp checksum: `desktop/release/branding-teal-01/SHA256SUMS.txt`.

---

## 14. Các vấn đề / giới hạn còn tồn tại

1. **Chưa ký số (`NotSigned`)**: Windows SmartScreen có thể cảnh báo khi phân phối bên ngoài cho tới khi cấu hình chứng thư ký số.
2. **`app-icon.png` trong bundle renderer** (`831 KB`): là PNG `1024×1024` đóng gói offline để bảo đảm sắc nét tối đa trên HiDPI; không ảnh hưởng tốc độ khởi động cục bộ nhưng có thể tối ưu xuống `256×256`/`512×512` riêng cho renderer nếu muốn giảm dung lượng gói Portable.
3. **Bản dev/unpackaged** hiển thị `v44.12.1` (version của `electron.exe`); bản đóng gói `release/branding-teal-01` hiển thị đúng `v1.0.0`.
4. **2 ca `test:e2e:mock` cũ bị FAIL** khi chạy gộp cửa sổ hiển thị (`paused polling` và `4-7 & 9`), cần chạy lại ở chế độ không nhiễu chuột/bàn phím khi chốt nghiệm thu E2E toàn diện.
5. **Chưa kiểm thử thực tế**: Setup/Uninstall, shortcut Desktop/Start Menu, icon Windows Explorer cache sau khi ghi đè file cũ, Windows Display Scaling thật `125%/150%`.

---

## 15. Hướng dẫn thay đổi logo trong tương lai

1. Đặt các file ảnh nguồn độ phân giải cao mới vào `desktop/resources/branding/original/`:
   - `app-icon-source.png` (vuông, nền trong suốt, khuyến nghị `1024×1024` hoặc lớn hơn)
   - `logo-concepts-sheet.jpg` (hoặc file logo ngang riêng độ phân giải cao)
2. Nếu vùng cắt/tỷ lệ khác bản hiện tại, cập nhật tọa độ `crop`, `WORDMARK_SPLIT_X` trong `desktop/scripts/branding.mts` và `HORIZONTAL_RATIO`/`SYMBOL_RATIO` trong `desktop/src/renderer/src/components/BrandLogo.tsx`.
3. Chạy tại `desktop/` (yêu cầu `sharp` từ `../../frontend/package.json`):
   ```powershell
   node scripts/branding.mts
   ```
4. Kiểm thử và build lại vào thư mục release mới:
   ```powershell
   npm run typecheck
   npm run lint -- --quiet
   npm run test:unit
   npm run test:api
   npm run build:win -- --config.directories.output=release/branding-teal-02
   ```
5. Kiểm tra lại `app.asar`, 7 khung ICO trong các file EXE và chạy smoke test bản Portable mới bằng hồ sơ `--user-data-dir` tạm.
