# Quyết định kỹ thuật

## Địa chỉ API của Desktop

Electron Main dùng origin Render `https://main-parking-api.onrender.com` mặc định để người dùng mở ứng dụng và đăng nhập trực tiếp. Tệp `server-settings.json` từ bản cũ được bỏ qua. Các lệnh chạy local và kiểm thử vẫn có thể chọn backend thông qua biến môi trường lúc khởi chạy. [Cấu hình API Desktop](../desktop/docs/API_INTEGRATION.md)

## Triển khai demo Render và Neon

Blueprint dùng hai Web Service Free cho Next.js và Spring Boot. Neon giữ dữ liệu PostgreSQL qua các lần redeploy vì dịch vụ Render Free dùng hệ thống tệp tạm thời. Web giữ các yêu cầu `/api/*` cùng origin qua Next.js rewrite; webhook payOS đi trực tiếp vào Spring Boot. [Cấu hình và cách kiểm tra](RENDER_DEPLOY.md).

## Day 36 — PWA cho mobile

Đóng gói Web Next.js hiện tại dưới dạng PWA cùng origin để dùng chung UI responsive, phiên đăng nhập và `/api/v1`. Service worker chỉ lưu trang thông báo mất kết nối. Xem [phạm vi và cách cài PWA](MOBILE_PWA.md).

Gói cài Android dùng Bubblewrap và Trusted Web Activity trên cùng origin HTTPS. Xác minh liên kết APK với tên miền bằng Digital Asset Links theo [quy trình build Android](ANDROID_TWA.md).

## ADR 014 — Day 14 Native Windows Features & Data Export (08-12-2026)

**Đã áp dụng:** Triển khai đầy đủ tính năng native Windows trực tiếp bằng Electron 44 APIs sẵn có (không thêm runtime dependency mới): `app.requestSingleInstanceLock()`, `Tray` (menu bám theo role/session), `Notification` (cooldown + deduplication theo chuyển trạng thái), `dialog.showSaveDialog` CSV Export (UTF-8 BOM, chống formula injection), khôi phục vị trí/kích thước cửa sổ đa màn hình (`validateWindowBounds`), `ApplicationLogger` xoay vòng 1 MB kèm redaction và phím tắt nội bộ (`Ctrl+1..5`, `Ctrl+R/F/E/,`). `backgroundMonitoring` mặc định tắt và chỉ làm chậm tần suất polling hiện tại của Renderer khi cửa sổ ẩn (`>= 15.000 ms`), dừng ngay trên `401/403`/đăng xuất/thoát. Excel XLSX chưa triển khai (**OPTIONAL / NOT STARTED**). Giữ nguyên `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true` và Zod validation trên mọi kênh IPC `native:*`.

## ADR 013 — Day 13 Live Monitoring, Adaptive Polling & Connection Recovery (08-12-2026)

**Đã áp dụng:** Desktop sử dụng HTTP Polling tuần tự qua TanStack Query (`refetchIntervalInBackground: false`) thay vì mở thêm MQTT Broker hoặc WebSocket server nhằm giữ nguyên kiến trúc Backend/Firmware. Dựa trên chu kỳ heartbeat thực tế của ESP32 (`5.000 ms` định kỳ, tối đa `1.000 ms` khi đổi slot, timeout Backend `15.000 ms`), chu kỳ mặc định đặt ở `3.000 ms` cho occupancy (dùng chung cache giữa Dashboard, Parking Monitor và Reports) và `10.000 ms` cho thiết bị/hoạt động gần đây; các tùy chọn Settings hỗ trợ `2s/3s/5s/10s/30s/60s` (occupancy) và `10s/15s/30s/60s` (thiết bị/hoạt động) có kiểm tra hợp lệ từ `localStorage`. [HTTP client](../desktop/src/main/api/client.ts) parse `Retry-After` (`1.000–120.000 ms`), [pollingPolicy.ts](../desktop/src/renderer/src/api/pollingPolicy.ts) áp dụng backoff có trần (`30.000 ms`) cho lỗi tạm thời, dừng ngay khi `401/403` hoặc hết phiên/đăng xuất, giữ snapshot cuối đánh dấu stale và tự phục hồi chu kỳ bình thường kèm thông báo `restored` khi API hoạt động trở lại.

## ADR 009 — Multiple Clients, Shared Backend (05-12-2026)

**Đã chốt chiến lược phát triển Desktop:** Web hiện tại, Spring Boot, PostgreSQL và ESP32 giữ nguyên vai trò. Electron có UI React riêng và dùng API Spring Boot qua Main/preload với allowlist IPC; backend tiếp tục sở hữu authentication, authorization và business rules. Không có backend thứ hai, truy cập DB/ESP32 trực tiếp hoặc sao chép Server Components/Actions của Next. Tái sử dụng hợp đồng API, cách định dạng, nhãn trạng thái và thành phần Desktop đã có; xem [feature mapping](FEATURE_MAPPING.md). Roadmap UI first Day 09–17 là kế hoạch công việc, không phải bằng chứng tính năng đã hoàn tất. API còn thiếu cần đề xuất chủ dự án duyệt trước khi sửa.

## ADR 010 — Day 10 management bridge (05-12-2026)

**Đang kiểm chứng:** Main nhận resource/action theo allowlist, query theo khóa được phép, kiểm DTO phản hồi bằng schema hiện có và lấy CSRF trước mutation. Renderer không nhận URL tùy ý, cookie hoặc token. TanStack Query giữ dữ liệu từng màn và xóa cache quản lý khi phiên hết hạn/đăng xuất. Fixture Windows đã qua; cần kiểm Spring Boot thử nghiệm trước khi coi tích hợp hoàn tất.

## ADR 011 — Day 11 reports và cấu hình (05-12-2026)

**Đang kiểm chứng:** Báo cáo kỳ dùng `totalElements` của query có lọc tại Backend; không suy từ một trang dữ liệu. Occupancy chỉ là snapshot hiện tại, biểu đồ ba trạng thái dùng CSS và nhãn trợ năng nên không thêm dependency. URL Backend vẫn đọc từ môi trường lúc mở app; Settings không đổi origin runtime vì chưa có quy trình cách ly cookie và xác minh lại phiên khi chuyển server. Schema audit xóa JSON trước/sau trước khi chuyển sang Renderer. Fixture Windows đã qua, Backend thật chưa được kiểm trong phiên này.

| ADR | Trạng thái | Bối cảnh và quyết định | Phương án đã cân nhắc | Lý do và hệ quả |
| --- | --- | --- | --- | --- |
| 001 | Đã thống nhất, có bộ khung | Electron + React + TypeScript dùng Electron Vite cho Desktop Windows. Electron Builder đã có cấu hình mẫu. | Web-only, bọc website, viết UI native mới. | Dùng kỹ năng React và có khả năng tích hợp Windows. Phải bảo mật các process, IPC và thử bản đóng gói. |
| 002 | Đã thống nhất, có client đọc | Web và Desktop dùng chung Spring Boot/PostgreSQL qua REST. Backend sở hữu xác thực và state. | Desktop có backend/database riêng hoặc truy cập PostgreSQL trực tiếp. | Dùng chung dữ liệu và quy tắc. Desktop cần chọn giải pháp session/CSRF phù hợp renderer đóng gói và xác minh mọi vai trò. |
| 003 | Định hướng | React Router, Axios, TanStack Query, Zustand, Lucide React và Recharts chỉ thêm khi công việc tương ứng cần chúng. | Dùng khả năng sẵn có cho từng bước hoặc thay thư viện khi có lý do. | Hạn chế dependency và tách server state khỏi client state. Các thư viện này chưa có trong manifest Desktop tại lần khảo sát. |
| 004 | Đã áp dụng | Design System dùng CSS variables, React và phần tử native. Theme lưu một tùy chọn trong renderer. | Thêm framework styling hoặc store cho riêng theme. | Dùng stack hiện có, giữ keyboard semantics và hỗ trợ Sáng/Tối/Hệ thống. Mã Showcase chỉ được tải trong dev hoặc build thử có bật cờ. |
| 005 | Đã áp dụng | Renderer dùng React Router `HashRouter` với MainLayout và AuthLayout. Showcase chỉ được tải trong dev. | BrowserRouter hoặc thêm IPC để điều hướng. | Hash giữ URL local khi reload và theo dõi lịch sử chuẩn. Có thể tách giao diện auth và module mà không đổi Main/Preload. |
| 006 | Đã áp dụng | Day 05 dùng `Session.fetch` trong Main với partition trong bộ nhớ, danh sách thao tác GET và xác minh sender. Probe qua `GET /api/v1/auth/csrf`. | Fetch/Axios trong Renderer cần xử lý origin file, CSP, CORS và cookie. Actuator chỉ ở loopback quản trị. | Tái sử dụng Chromium cookie jar và giữ nguyên cấu hình bảo mật Renderer/Spring. IPC nhận tên thao tác, không nhận URL. Chuẩn bị CSRF cho request ghi của Day 06. |
| 007 | Đã áp dụng | Day 06 thực hiện CSRF → login → `/me` trong Main, tách partition probe khỏi cookie xác thực. AuthProvider giữ thông tin đã xác minh trong lần chạy document. | Gọi login trực tiếp từ Renderer hoặc chỉ dựa vào HTTP 200. | Khẳng định cookie hoạt động trước khi mở workspace, giữ CSRF/HttpOnly trong Main và bảo toàn CSP. Khôi phục phiên và role guard thuộc Day 07. |
| 008 | Đang kiểm chứng | Day 07 giữ cookie trong partition bộ nhớ, xác minh `/me` sau reload, dùng logout server với CSRF và lọc route/menu bằng `ADMIN`/`USER`. | Persist cookie hoặc tạo refresh token không được backend hỗ trợ. | Không lưu bí mật trong Renderer; mở app mới yêu cầu đăng nhập. Cần kiểm tra Spring Boot thật và bản đóng gói trước khi xác nhận hoàn tất. |

## Day 23 — Lịch đặt theo vị trí

Giữ khoảng nửa mở [start,end) bằng khóa slot PostgreSQL. Độc lập trạng thái cảm biến và chưa liên kết quyết định cổng. [Booking architecture](day-23/booking-architecture.md).

## Day 25–26 — Snapshot phí và realtime sau commit

Phí được tính từ biểu giá có hiệu lực tại giờ vào và lưu snapshot, thu tiền mặt qua phiếu thu unique theo phiên. Operations socket gộp invalidation theo quyền sau commit. [Phí gửi xe](day-25/pricing-engine.md) · [Realtime server](day-26/realtime-server-architecture.md).

## Day 27–35

MQTT tùy chọn chỉ thay đường gửi heartbeat. Gateway ánh xạ ACL vào định danh cố định. Spring giữ quyền quyết định, kiểm tra boot và seq. REST vẫn xử lý RFID. Không dùng IR một điểm để đóng phiên hay xác nhận passage. [Hợp đồng](day-35/operations.md).

## Camera dùng chung cho mô phỏng
Chỉ Backend cấp quyền mở. Cổng IN và OUT dùng một nguồn ảnh qua loopback có khóa ngẫu nhiên theo lần chạy. Giữ chỗ trước giao dịch để tránh xếp hàng chụp nhầm xe. Khi bật kiểm tra mà thiếu biển, sai biển hoặc lỗi AI thì từ chối. Dịch vụ ảnh thử tách khỏi webcam. Xem [giới hạn](../ai-service/README.md).
