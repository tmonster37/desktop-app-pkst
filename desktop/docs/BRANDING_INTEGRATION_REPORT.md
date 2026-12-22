# MAIN Smart Parking · Tích hợp thương hiệu Desktop

Ngày 20/12/2026 · feature/desktop-branding · HEAD gốc 28f86e4 · phiên bản 1.0.0

## Phạm vi

Electron 44.12.1, React, TypeScript, Electron Vite và CSS theo token. Giữ nguyên vn.parking.desktop, cơ chế IPC, bảo mật, phiên đăng nhập, dữ liệu, tên tệp và kiến trúc x64. Không sửa Web, backend, MQTT, DB hoặc firmware. Không commit, push, publish hay cài đặt. Mọi đường dẫn dưới đây tính từ desktop/.

## Tệp mới

- resources/branding/ chứa logo-original.webp (P), options.webp (4 phương án MP) và logo-horizontal.png (chọn góc trên bên phải). Giữ nền trắng của MP để đọc được chữ navy trong chế độ tối.
- resources/icons/icon-{16,24,32,48,64,128,256,512,1024}.png. Tray dùng bản 32, dịch vụ hiện tại thu về 16.
- scripts/branding.mts tạo PNG, ICO và ICNS từ WebP bằng Sharp có sẵn trong frontend. Không cần chạy script này khi build thường.
- src/renderer/src/components/ gồm BrandLogo.tsx, brand.css, StartupScreen.tsx.
- docs/BRANDING_INTEGRATION_REPORT.md và các ảnh trong docs/branding/ được liên kết bên dưới.

## Tệp sửa

- build/icon.ico, build/icon.icns, build/icon.png, resources/icon.png và electron-builder.yml. Windows dùng cùng ICO cho ứng dụng, Setup, header và trình gỡ. Hai PNG native nằm trong resources bên trong app.asar. Electron Vite giải quyết đường dẫn tương đối với out/main, renderer dùng asset đã băm tên.
- src/main/index.ts và src/main/native/notifications.ts dùng icon mới cho BrowserWindow, tray và thông báo. Giữ title bar Windows, tên cửa sổ và các nút hệ thống.
- src/renderer/index.html thêm favicon. Trong src/renderer/src/ đã sửa layout/AuthLayout.tsx, layout/Header.tsx, layout/Sidebar.tsx, pages/LoginPage.tsx, pages/SettingsPage.tsx, styles/layout.css và routes/AppRouter.tsx. Dùng một biểu tượng P trong suốt và đổi màu chữ theo theme. Trang lỗi thừa hưởng nhận diện từ khung ứng dụng, giữ nguyên biểu tượng báo lỗi.
- Splash 112 px dùng phiên bản qua preload trong lúc khôi phục phiên. Khi API trả kết quả hoặc báo lỗi, router đi tiếp. Nếu chờ quá 15 giây người dùng có thể tải lại. Không thêm thời gian chờ tối thiểu. Không có thông tin tác giả trong package.json.

## Kiểm tra

| Hạng mục | Kết quả | Bằng chứng |
| --- | --- | --- |
| TypeScript main và web, production build | PASS | npm run build:win, electron-vite build |
| Vitest và test API cục bộ | PASS | 33/33 và 12/12 |
| Electron + Vite trên loopback, Electron với file build, EXE unpacked | PASS | [Dev](branding/development.png), [ASAR](branding/packaged.png). Hai ảnh đăng nhập có naturalWidth 512, hiển thị 36 và 80 px |
| Đăng nhập mock, chủ đề và kích thước | PASS | [1366×768](branding/login1366.png), [1920×1080](branding/login1920.png), [2560×1440](branding/login2560.png), [tối](branding/dark.png). CDP mô phỏng DPR 1 / 1,25 / 1,5 tương ứng. Không tràn viewport |
| Kiểm tra phiên với mock phản hồi chậm | PASS | [Splash](branding/splash.png) chuyển sang đăng nhập |
| Điều hướng và giới thiệu | PASS | [Mở](branding/dashboard.png), [thu gọn](branding/toggle.png), [Giới thiệu](branding/about.png). Logo 36, 22 và MP rộng 200 px. Không ghi nhận lỗi tải ảnh trong luồng mock |
| ICO | PASS | Đọc 7 khung PNG với chiều rộng 16, 24, 32, 48, 64, 128, 256 |
| Windows scaling thật, taskbar, Alt+Tab, tray và toast trực quan, shortcut Desktop/Start Menu, gỡ cài đặt | NOT TESTED | Không cài đặt hay thay đổi cấu hình Windows |
| macOS và Linux, toàn bộ E2E nghiệp vụ, lỗi timeout 15 giây | NOT TESTED | Ưu tiên Windows, kiểm thử giao diện có mục tiêu |

## Thay logo lần sau

Thay hai tệp WebP ở resources/branding, chỉnh hai vùng extract trong scripts/branding.mts nếu bố cục nguồn đổi. Giữ vùng P vuông và cập nhật tỷ lệ MP trong BrandLogo nếu cần. Dùng Node 24 với Sharp khả dụng từ frontend, chạy `node scripts/branding.mts` trong desktop. Kiểm tra lại bằng `npm run lint`, `npm run test:unit`, `npm run test:api` và `npm run build:win -- --config.directories.output=release/branding-03` với tên thư mục chưa dùng. Kiểm tra lại chữ ký, ASAR và ảnh giao diện.

## Bản Windows x64

Thư mục release/branding-02/. Lần thử đầu trong branding-01 bị chặn tải Electron. Lần sau dùng được cache và mạng. Builder cảnh báo thiếu author, tham chiếu dependency trùng và một số dependency bắc cầu không xác định đường dẫn qua junction node_modules. Bản unpacked đã mở được đến đăng nhập. Cần kiểm thử đầy đủ trước khi phân phối.

- PASS · ESLint kết thúc mã 0, còn 15.803 cảnh báo định dạng, chủ yếu CRLF. Không định dạng lại cả dự án.
- PASS · NSIS và Portable x64 tạo bằng npm run build:win với publish never. Kiểm tra cả bảy PNG bên trong từng EXE trùng byte với ICO. Hai PNG native trong ASAR cũng trùng byte với nguồn.
- PASS · Portable mở cửa sổ MAIN Smart Parking, phản hồi và đóng bình thường với hồ sơ tạm. Lần đầu FAIL mã 9 do môi trường công cụ có ELECTRON_RUN_AS_NODE=1. Đã bỏ biến này riêng cho tiến trình thử lại. Log ghi nhận khởi động và tắt v1.0.0.
- NOT TESTED · Icon uninstaller thực tế và shortcut sau cài. NSIS đã cấu hình dùng build/icon.ico chung. Không chạy Setup.
- Authenticode của cả ba EXE là NotSigned. Không có chứng thư cấu hình. SHA-256 bên dưới.

| Tệp | SHA-256 |
| --- | --- |
| [Setup](../release/branding-02/MAIN-Smart-Parking-Setup-1.0.0-x64.exe) | `6e961463d6f6cfb781b3bc18ac07808aae0643ac91a785fbfa4dd472f20f44e1` |
| [Portable](../release/branding-02/MAIN-Smart-Parking-Portable-1.0.0-x64.exe) | `10ff0837dd1769eb275fde13aac5280e050e6dc7a5a75fef0b59decdcb23be0e` |
| win-unpacked/MainSmartParking.exe | `ec81e5284ae6aaf6944b6353f98ad3284830188db4214de266672a1112622d0d` |

## Kiểm tra bổ sung trên Windows

- PASS · [Biểu tượng do Windows trả về](branding/windows-associated.png) qua ExtractAssociatedIcon cho MainSmartParking.exe, Portable và Setup đều hiển thị P trắng trên nền xanh ở 32 px. Đây là ảnh đối chiếu từ từng EXE, không phải ảnh chụp taskbar.
- PASS · Windows liệt kê cửa sổ MAIN Smart Parking từ MainSmartParking.exe trong thư mục tạm của Portable, riêng với cửa sổ electron.exe đang chạy.
- NOT TESTED · Cửa sổ Portable bị thu nhỏ và công cụ báo có thao tác người dùng khi khôi phục. Không lấy được ảnh title bar, taskbar, Alt+Tab hoặc khay hệ thống. Không chạy Setup hay gỡ ứng dụng.

## PARTIALLY COMPLETED

Đã tích hợp và build. Còn kiểm tra trực quan Windows và nghiệm thu sau cài trên máy thử riêng.

