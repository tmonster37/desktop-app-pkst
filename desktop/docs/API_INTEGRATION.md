# Kết nối API Desktop

Renderer dùng TanStack Query và [các service](../src/renderer/src/api/services.ts). Preload chuyển tên thao tác đã định kiểu qua IPC. [Main](../src/main/api/ipc.ts) xác minh frame và tham số, ánh xạ thao tác sang route cố định rồi gửi request qua Chromium `Session.fetch`. Day 10–11 thêm allowlist resource/query cho màn quản lý và mutation cụ thể; Renderer không cung cấp URL tùy ý. Dữ liệu audit JSON trước/sau được xóa theo schema trước IPC. Renderer vẫn tải từ `file:` khi đóng gói. Quyết định và đánh giá phương án Renderer nằm ở [ADR 006](../../docs/DECISIONS.md).

Day 12 đã hoàn tất nghiệm thu tích hợp trên nhánh `feature/desktop-day-12-acceptance` cho cả 11 màn hình, CRUD mutation (`ADMIN` users/cards), RBAC `ADMIN`/`USER`, cache isolation và đối chiếu đồng bộ dữ liệu cùng PostgreSQL với Website qua gateway `http://localhost:3000`. Xem [kiểm toán tích hợp](INTEGRATION_AUDIT.md). Reports dùng lại query occupancy (`useParkingOccupancy`) của Dashboard/Parking Monitor để không gửi request thứ hai khi dữ liệu còn mới.

## Chạy ứng dụng và kiểm tra kết nối

Từ thư mục gốc, chạy `docker compose up --build -d` (hoặc `.\scripts\start-local.ps1` ở môi trường local). Theo [nginx.conf](../../infra/nginx.conf) và [compose.yaml](../../compose.yaml), cổng `8080` của Spring Boot là nội bộ; Nginx Proxy mở cổng `3000` trên máy host cho cả Website (`/`) và API (`/api/`), còn cổng `8088` chỉ dành cho payOS webhook. Vì vậy Desktop kết nối tới `http://localhost:3000` (hoặc `http://127.0.0.1:3000`). Nếu tự chạy Spring Boot độc lập không qua gateway, dùng cổng mà Spring Boot lắng nghe (mặc định `8080`).

```powershell
cd desktop
npm.cmd ci
$env:PARKING_API_BASE_URL = 'http://127.0.0.1:3000'
npm.cmd run dev
```

Chỉ chạy `npm.cmd ci` khi cần cài dependency và đã dừng phiên dev đang mở. Vào **Cài đặt → Kết nối backend → Kiểm tra kết nối** để xem URL, timeout, lần kiểm tra, mã HTTP và thời gian phản hồi. Không cấu hình URL thì ứng dụng hiển thị **Chưa cấu hình**.

- **Runtime** đọc `PARKING_API_BASE_URL` và `PARKING_API_TIMEOUT` từ môi trường Electron Main lúc mở ứng dụng. Đổi cấu hình cần khởi động lại. Settings chỉ hiển thị cấu hình.
- **Build-time** đọc `MAIN_VITE_API_BASE_URL` và `MAIN_VITE_API_TIMEOUT` khi Electron Vite đọc `desktop/.env`. Sao chép mẫu [.env.example](../.env.example) nếu cần. Runtime có ưu tiên cao hơn. Timeout mặc định 10.000 ms và nhận 250–30.000 ms.
- Địa chỉ chỉ nhận origin HTTP(S) và bỏ dấu slash cuối. HTTPS hỗ trợ máy chủ LAN hoặc production có chứng chỉ hợp lệ. HTTP hỗ trợ loopback và thêm IP riêng IPv4 trong `npm run dev`. Cấu hình mật khẩu, token hoặc device key ở đây sẽ bị từ chối nếu nằm trong URL. Giữ secrets ngoài các biến Vite và build.

## Probe và trạng thái

Probe gọi `GET /api/v1/auth/csrf` qua cổng API, kiểm tra response theo schema rồi bỏ token trước khi trả kết quả sang Renderer. Endpoint Actuator được cấu hình ở cổng quản trị riêng, bind loopback và không qua gateway Compose. **Đã kết nối** chỉ xác nhận API thực sự phản hồi đúng hợp đồng CSRF. Tình trạng PostgreSQL, thiết bị và quyền người dùng cần các phép kiểm riêng.

Header, Status Bar, Tổng quan và Settings dùng cùng kết quả. Màn hình đang mở kiểm ngay khi có URL hợp lệ, kiểm lại định kỳ mỗi 60 giây khi bình thường và tăng tần suất kiểm lên 15 giây khi mất kết nối (`refetchIntervalInBackground: false`), đồng thời hỗ trợ kiểm thủ công. 401 và 403 hiển thị trạng thái riêng, 5xx báo lỗi máy chủ, mạng và timeout báo mất kết nối. 404, HTML và redirect không được coi là kết nối thành công. Từ Day 13, [HTTP client](../src/main/api/client.ts) parse thêm header `Retry-After` (giới hạn `[1.000, 120.000] ms`) để tầng Renderer ([pollingPolicy.ts](../src/renderer/src/api/pollingPolicy.ts)) giãn chu kỳ polling khi gặp HTTP 429 hoặc lỗi tạm thời. Xem [LIVE_MONITORING](LIVE_MONITORING.md).

## Session và hợp đồng dữ liệu

Backend dùng `JSESSIONID` loại HttpOnly và CSRF gắn với session. Electron dùng partition không lưu ra đĩa cho cookie backend. GET bảo vệ dùng cùng partition. Từ Day 06, Main dùng thao tác login cố định để lấy CSRF, POST login và xác minh cookie qua `/me`. Probe dùng partition riêng. Bốn mutation Day 10 lấy CSRF mới trước request vì Spring Boot xóa token cũ khi đăng nhập. Xem [cơ chế đăng nhập](AUTHENTICATION.md).

Các service đọc hồ sơ hiện tại, người dùng, thẻ, occupancy, phiên xe, thiết bị, đơn gia hạn, biên nhận, lượt quét và audit. [API Reference](../../docs/API_REFERENCE.md) có quyền và tham số. [Zod schemas](../src/shared/apiContracts.ts) kiểm tra runtime, suy ra TypeScript, bỏ các field ngoài hợp đồng, giữ nullable và thời gian ISO. Danh sách phân trang trả `items/page/size/totalElements/totalPages` và service hiện đọc trang mặc định của backend. Các màn nghiệp vụ sẽ chọn khi nào truy vấn trong từng ngày tương ứng.

## HTTP, Query và mở rộng

[HTTP client](../src/main/api/client.ts) chuẩn hóa header và credentials, áp timeout, hủy qua AbortSignal, từ chối redirect và xử lý 204 cùng các loại phản hồi JSON. Lỗi trả nhóm lỗi, HTTP status và mã backend nếu có. UI dùng thông báo nội bộ. Request body, token, cookie, response thô và stack trace không hiển thị trong Settings.

Query key dùng `['api', baseUrl, resource, filters?]`. Tầng Query lưu server state trong bộ nhớ với stale time 30 giây và cache bất hoạt 5 phút. GET được retry một lần cho network, timeout hoặc HTTP 503. Probe dùng chu kỳ riêng, mutation tắt retry. Khi thêm API, đối chiếu controller và quyền, khai báo schema, thêm thao tác cố định bên Main rồi gọi service qua Query với `signal`. Day 06 dọn cache tài nguyên khi xác thực. Day 07 hoàn thiện việc đặt scope cache theo phiên.

## Bảo mật và giới hạn

IPC giới hạn ở frame chính và URL Renderer đã duyệt, danh sách thao tác, ID request và giới hạn request đang chờ. Electron giữ CSP, sandbox, context isolation và kiểm TLS. Preload expose cấu hình đã lọc, thao tác đọc, lệnh login riêng và lệnh hủy. Frontend, backend, PostgreSQL và firmware giữ nguyên giao thức. Báo cáo tổng hợp chưa có endpoint riêng. Xem [kiểm thử](../../docs/TESTING.md) cho bằng chứng Windows, Spring Boot và giới hạn phát hành.
