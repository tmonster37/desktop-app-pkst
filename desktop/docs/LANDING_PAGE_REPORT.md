# Báo cáo triển khai Landing Page — MAIN Smart Parking Desktop

**Nhánh làm việc:** `feature/desktop-branding` (nền `28f86e4`, đồng bộ `origin/main` PR #21)  
**Worktree:** `D:\desktop app\parking-main-latest`  
**Thư mục đóng gói:** `desktop/release/landing-page-01/`  
**Ngày hoàn thiện:** 22/12/2026  
**Kết luận:** **PARTIALLY COMPLETED** (đã hoàn tất Landing Page độc lập, minh họa 3D Isometric SVG offline, luồng điều hướng `Splash → Landing → Login/Register → Dashboard`, kiểm tra tĩnh, 36/36 unit test, 12/12 API test, build production, xác minh offline 5 độ phân giải, khởi chạy dev, đóng gói & smoke test chạy thật Portable EXE kèm ảnh chụp; chưa ký mã số `NotSigned`, và 2 ca kiểm thử E2E không liên quan Landing Page (`Entry/Exit` & `Parking Monitor reconnect`) bị chuyển route ngoài dự kiến trong lượt chạy trên màn hình).

---

## 1. Phân tích giao diện trước khi thay đổi

- Trước đây, route gốc `#/` (trong [AppRouter.tsx](../src/renderer/src/routes/AppRouter.tsx)) hiển thị thẳng `<LoginPage />` bên trong `<AuthLayout />` khi người dùng chưa đăng nhập.
- Chưa có màn hình giới thiệu/chào mừng độc lập tách biệt khỏi biểu mẫu đăng nhập.
- Khi người dùng đăng xuất hoặc mở ứng dụng lần đầu, ứng dụng lập tức đưa vào form nhập tài khoản/mật khẩu (và kích hoạt `useBackendConnection` trong `LoginPage`).
- Chưa có nút quay lại trang giới thiệu từ màn hình đăng nhập/đăng ký.

---

## 2. Skills thiết kế đã đọc và giới hạn môi trường

| Skill | Trạng thái | Ghi chú áp dụng |
| --- | --- | --- |
| `ui-ux-pro-max` | Đã đọc `SKILL.md` | Áp dụng quy tắc tương phản, phân cấp typography, spacing và reduced-motion (script `search.py` không có sẵn). |
| `design-taste-frontend` | Đã đọc & áp dụng | Design Read tối giản enterprise, khóa bảng màu Deep Teal & Graphite, tiêu đề 2 dòng gọn, không lạm dụng card/gradient/eyebrow. |
| `taste-style-workspace` | Không có trong môi trường | Không cài đặt trong catalog local. |
| `taste-illustrate` | Không có trong môi trường | Không cài đặt trong catalog local; tự thiết kế vector SVG 3D Isometric 30° thuần offline. |
| `web-design-engineer` | Không có trong môi trường | Không cài đặt trong catalog local. |

---

## 3. Cấu trúc component & Danh sách tệp

```text
desktop/src/renderer/src/
├── pages/
│   └── LandingPage.tsx
├── components/
│   └── landing/
│       ├── LandingHeader.tsx
│       ├── LandingHero.tsx
│       ├── ParkingIllustration.tsx
│       └── LandingFooter.tsx
└── styles/
    └── landing.css
```

### Tệp mới tạo
- `desktop/src/renderer/src/pages/LandingPage.tsx`
- `desktop/src/renderer/src/components/landing/LandingHeader.tsx`
- `desktop/src/renderer/src/components/landing/LandingHero.tsx`
- `desktop/src/renderer/src/components/landing/ParkingIllustration.tsx` *(SVG 3D Isometric 30° thuần vector, offline, đáp ứng Light/Dark)*
- `desktop/src/renderer/src/components/landing/LandingFooter.tsx`
- `desktop/src/renderer/src/styles/landing.css`
- `desktop/docs/landing-evidence/*` (8 ảnh chụp + `landing-metrics.json`)
- `desktop/docs/LANDING_PAGE_REPORT.md`

### Tệp chỉnh sửa
- `desktop/src/renderer/src/routes/routeConfig.ts` *(thêm entry `routes.landing` tại `'/'`; giữ nguyên `getRoute('/')` trả `routes.dashboard` cho không gian làm việc)*
- `desktop/src/renderer/src/routes/AppRouter.tsx` *(thêm `PublicLandingRoute`, cập nhật `RequireSession` tách biệt `expired` → `/login` và `unauthenticated`/`unavailable` → `/`)*
- `desktop/src/renderer/src/layout/AuthLayout.tsx` *(chỉ thêm liên kết `<Link to="/">← Quay lại</Link>` trong `.auth-workspace-tools`, không redesign form đăng nhập)*
- `desktop/src/renderer/src/styles/auth.css` *(style `.auth-back-link`, căn chỉnh `.auth-workspace-tools` và fade-in `220ms`)*
- `desktop/tests/unit/authAndPermissions.test.tsx` *(cập nhật test `#/` và thêm kiểm thử chuyển hướng Landing / Login / Register / Dashboard / Expired / Offline)*
- `desktop/tests/e2e/mock/desktop-app.spec.ts` *(cập nhật `loginAs`, kiểm thử luồng Landing + Theme + Back + Logout về Landing + 5 độ phân giải + khôi phục phiên vào thẳng Dashboard)*

### Ràng buộc đã bảo toàn
- **Không** chỉnh sửa Dashboard, Sidebar, Workspace Header, StatusBar, các màn quản lý/vận hành, form đăng nhập (`LoginForm`), `BrandLogo.tsx`, tài nguyên ảnh logo, `backend/`, `frontend/`, `firmware/`, `infra/`, `appId`, `version` (`1.0.0`) hoặc cờ bảo mật Electron (`contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`).
- **Không** cài thêm dependency npm nào.
- **Không** gọi API nghiệp vụ được bảo vệ hay `useBackendConnection()` trên Landing Page.
- **Không** commit, push, publish hoặc ghi đè các thư mục release cũ.

---

## 4. Luồng điều hướng mới

```text
Mở ứng dụng Portable
        ↓
StartupScreen (kiểm tra phiên qua /me)
        ├── Phiên hợp lệ (authenticated)     ──→ #/dashboard (không chớp Landing/Login)
        ├── Phiên hết hạn (expired)          ──→ #/login (hiển thị cảnh báo hết hạn)
        └── Chưa đăng nhập / Backend offline ──→ #/ (Landing Page độc lập)
                                                    ├── Nhấn "Đăng nhập"     ──→ #/login (có nút "← Quay lại")
                                                    └── Nhấn "Tạo tài khoản" ──→ #/register (có nút "← Quay lại")
Đăng xuất từ Dashboard / Workspace           ──→ #/ (Landing Page)
Truy cập trực tiếp route cần xác thực        ──→ #/ (Landing Page) nếu chưa đăng nhập
```

- Không tự động chuyển sang đăng nhập theo thời gian.
- Không mở trình duyệt ngoài, không tạo cửa sổ Electron phụ, không dùng popup đăng nhập.
- Giữ nguyên `HashRouter` để tương thích đóng gói Electron ASAR.

---

## 5. Điểm nhấn thiết kế & Minh họa 3D Isometric

- **Bảng màu Deep Teal & Graphite:** Đồng bộ Light Mode (`#0F766E` / `#115E59` / `#F1F5F5` / `#FFFFFF` / `#172B2D` / `#475569` / `#DCE5E5`) và Dark Mode (`#2DD4BF` / `#5EEAD4` / `#0C1416` / `#162326` / `#F0F7F7` / `#94A8AA` / `#26383B`).
- **Font `Be Vietnam Pro` offline:** Sử dụng 12 tệp WOFF2 đã đóng gói cục bộ (`font-src 'self'`), không CDN. Kiểm chứng CDP: `.landing-title` dùng `BeVietnamPro-Bold` (`isCustomFont: true`, `38` glyphs); nút `Đăng nhập` dùng `BeVietnamPro-SemiBold` (`isCustomFont: true`, `9` glyphs).
- **Minh họa `ParkingIllustration.tsx`:** Hình vector SVG 3D Isometric góc 30° thuần offline, có nền chấm blueprint mảnh, gồm: mặt sàn bãi đỗ nổi có đổ bóng, 4 ô đỗ với 1 ô trống Deep Teal nổi bật, 3 xe đang đỗ + 1 xe tiến vào cổng, barrier vào/ra tự động (cần barrier cổng vào nâng nhẹ mượt mà), làn vào/ra có mũi tên dẫn hướng, trạm kiểm soát RFID kèm sóng quét, cảm biến siêu âm từng ô (1 trống xanh ngọc, 3 có xe đỏ san hô), đường dẫn nét đứt động vào ô trống, cây xanh và đèn trụ tối giản. Không dữ liệu giả, không biển số giả, không ảnh stock/watermark.
- **Animation & Accessibility:** Fade-in `240ms`, slide-in trái `360ms`, slide-in phải `390ms`, tôn trọng `prefers-reduced-motion`. Tương phản đo thực tế (nguồn [landing-metrics.json](landing-evidence/landing-metrics.json)):
  - Light: Title/Canvas `13.47:1`, Accent `4.98:1`, Description `6.90:1`, Primary CTA `5.47:1`, Secondary CTA `14.79:1` (border `4.12:1`).
  - Dark: Title/Canvas `17.17:1`, Accent `10.01:1`, Description `7.49:1`, Primary CTA `10.01:1`, Secondary CTA `14.86:1` (border `3.23:1`).

---

## 6. Kết quả kiểm thử (PASS / FAIL / NOT TESTED)

| Hạng mục | Lệnh / Cách kiểm | Kết quả | Ghi chú |
| --- | --- | --- | --- |
| TypeScript | `npm run typecheck` | **PASS** | `typecheck:node` và `typecheck:web` đạt. |
| ESLint | `npm run lint -- --quiet` | **PASS** | `0` lỗi. |
| Unit tests | `npm run test:unit` | **PASS** | **9/9 file, 36/36 test** (phủ Splash, Landing, Login, Register, Back, Expired, Offline, Authenticated → Dashboard). |
| API tests | `npm run test:api` | **PASS** | **12/12 test**. |
| Production build | `npm run build` | **PASS** | Build main/preload/renderer thành công. |
| Electron dev launch | `npm run dev` | **PASS** | Mở cửa sổ `MAIN Smart Parking` (`pid=7484`, `handle=14222574`). |
| Electron prod offline launch (`win-unpacked`) | `capture_landing.mjs` (chặn HTTP/HTTPS) | **PASS** | `blockedUrls: []`, 10 face WOFF2 nạp trên Landing, `overflowX: false` và `overflowY: false` trên cả 5 độ phân giải (`1024×700`, `1366×768`, `1536×864`, `1920×1080`, `2560×1440`), toàn bộ 7 phần tử hiển thị gọn trong màn hình `1366×768`. |
| Mock E2E — Landing, Auth, Theme, Back, Logout về Landing, Session Restore, Responsive 5 kích thước | `npm run test:e2e:mock` | **PASS** | Test 1 (`4.5s`), Test 2 (`2.8s`), Test 3 rerun (`17.9s`), Test 5 (`3.8s`), Test 7 (`3.8s`), Test 8 (`2.5s`), Test 9 (`3.5s`), Test 10 (`8.9s`) đều **PASS**. |
| Mock E2E — Test 4 (`Entry/Exit CLOSED`) & Test 6 (`Parking Monitor reconnect`) | `npm run test:e2e:mock` | **FAIL** | Trong ảnh lỗi, cửa sổ test bị chuyển sang `Thẻ RFID` / `Báo cáo` ngoài kịch bản (nghi nhiễu tương tác cửa sổ khi chạy hiển thị trên máy). Không phải lỗi của Landing Page; cần chạy lại trên máy rảnh/CI headless. |
| Portable EXE build | `npx electron-builder --win portable --x64 --publish never --config.directories.output=release/landing-page-01` | **PASS** | Tạo `MAIN-Smart-Parking-Portable-1.0.0-x64.exe` thành công (mã thoát `0`). |
| Portable EXE smoke test & ảnh thực tế | Chạy file Portable thật với `--user-data-dir` tạm | **PASS** | Mở đúng Landing Page trước Login (`pid=25304`, `wrapperPid=7040`, `printOk=True`, tự nhận Dark Mode theo OS qua `Hệ thống`). |
| Kiểm thử DPI Windows thực tế (`100%` / `150%`) | — | **NOT TESTED** | Bản Portable chạy trên màn hình OS thật đang ở mức scale mặc định của máy (`125%`, ảnh `PrintWindow` bị cắt góc phải/dưới do `GetWindowRect` trả kích thước logic); chưa kiểm riêng `100%` và `150%`. |
| Chữ ký số Authenticode | `Get-AuthenticodeSignature` | **NOT TESTED / NotSigned** | Chưa cấu hình chứng chỉ ký số trên môi trường local. |

---

## 7. Artifact Portable & Checksum SHA-256

Thư mục đầu ra riêng: `D:\desktop app\parking-main-latest\desktop\release\landing-page-01\`

| Tệp | Kích thước | SHA-256 | Chữ ký |
| --- | --- | --- | --- |
| `MAIN-Smart-Parking-Portable-1.0.0-x64.exe` | `113,945,743 B` | `7d4853f690bdcc4db6eb2b24cf7e3a0cd6548ec217ee557d67a08cedce309e6f` | `NotSigned` |
| `win-unpacked/MainSmartParking.exe` | `247,796,224 B` | `345758fceecbe1c1751f18efe7e3dd086e74fef81e2a030e7a4e5e74cb218bde` | `NotSigned` |
| `SHA256SUMS.txt` | — | Đã xuất cùng thư mục | — |

---

## 8. Ảnh chụp giao diện

- **Landing Page Light Mode (`1366×768`):** [landing-light-1366.png](landing-evidence/landing-light-1366.png)
- **Landing Page Dark Mode (`1366×768`):** [landing-dark-1366.png](landing-evidence/landing-dark-1366.png)
- **Landing Page `1024×700`:** [landing-light-1024.png](landing-evidence/landing-light-1024.png)
- **Landing Page `1536×864`:** [landing-light-1536.png](landing-evidence/landing-light-1536.png)
- **Landing Page `1920×1080`:** [landing-light-1920.png](landing-evidence/landing-light-1920.png)
- **Landing Page `2560×1440`:** [landing-light-2560.png](landing-evidence/landing-light-2560.png)
- **Login Screen (có nút `← Quay lại`):** [login-light-1366.png](landing-evidence/login-light-1366.png)
- **Cửa sổ bản Portable thực tế:** [portable-actual.png](landing-evidence/portable-actual.png)

---

## 9. Vấn đề còn tồn tại & Bước tiếp theo

1. **2 ca Mock E2E cũ bị fail khi chạy hiển thị** (`Entry/Exit CLOSED` & `Parking Monitor reconnect`) do cửa sổ Electron chuyển route sang `Thẻ RFID`/`Báo cáo` ngoài luồng test; nên chạy lại trọn bộ `test:e2e:mock` trên CI hoặc khi không tương tác chuột vào cửa sổ test.
2. **Ảnh `portable-actual.png` chụp qua `PrintWindow` trên Windows có DPI scaling** nên chỉ thu được một phần logical rect (`1550×830`); nội dung thực tế hiển thị rõ nét Landing Page Dark Mode. Cần kiểm thêm thủ công ở các mức `100%`, `125%`, `150%`.
3. **File Portable chưa ký mã số (`NotSigned`)**, Windows SmartScreen có thể cảnh báo khi chạy trên máy khác.
4. **3 skill (`taste-style-workspace`, `taste-illustrate`, `web-design-engineer`) và script `search.py` của `ui-ux-pro-max` không có trong môi trường.**
5. Toàn bộ thay đổi đang giữ ở local chưa commit/push để chủ dự án duyệt.
