# Đăng nhập Desktop

Từ cửa sổ chưa xác thực, HashRouter mở `/login` bằng AuthLayout riêng. Nhập **Tên đăng nhập** của MAIN Smart Parking và mật khẩu. Đăng nhập thành công mở Tổng quan. Ứng dụng chuyển yêu cầu mở route nghiệp vụ về Login khi chưa xác thực, và Main từ chối các thao tác đọc được bảo vệ. Spring Boot kiểm tra quyền của mỗi request.

## Hợp đồng Spring Boot

| Thao tác | Request | Kết quả kiểm tra |
| --- | --- | --- |
| `GET /api/v1/auth/csrf` | Không có body | 200 với `token` và `headerName`. Backend giữ token trong HTTP session. |
| `POST /api/v1/auth/login` | JSON `{ username, password }`, session cookie và `X-CSRF-TOKEN` | 200 với UserView gồm `id`, `username`, `fullName`, `phone`, `role`, `status`, `createdAt`. Spring Boot đổi session ID và xóa CSRF cũ sau thành công. |
| `GET /api/v1/me` | Cookie phiên đã xác thực | 200 với UserView hoặc 401. Desktop đối chiếu hồ sơ với phản hồi đăng nhập. |

Controller chuẩn hóa username và so mật khẩu BCrypt. `ADMIN` và `USER` là vai trò backend hiện có. Cả mật khẩu sai và tài khoản bị vô hiệu hóa cùng nhận 401 `INVALID_CREDENTIALS`. Spring Security dùng `JSESSIONID` với HttpOnly, SameSite=Lax và tùy chọn Secure, mặc định hết hạn sau 30 phút không hoạt động. Logout trả 204 và hủy phiên. Repository dùng session phía server và không có refresh token. Nguồn [AuthController](../../backend/src/main/java/vn/parking/auth/AuthController.java), [SecurityConfig](../../backend/src/main/java/vn/parking/auth/SecurityConfig.java), [Util](../../backend/src/main/java/vn/parking/common/Util.java), [application.yml](../../backend/src/main/resources/application.yml).

Web gọi REST cùng origin qua Nginx hoặc qua Next rewrite và dùng credentials kèm CSRF. Electron Main gọi trực tiếp origin đã cấu hình bằng client Day 05. Renderer tiếp tục dùng CSP hiện có. Nguồn [Web client](../../frontend/src/lib/api.ts), [Next rewrite](../../frontend/next.config.ts), [ADR 007](../../docs/DECISIONS.md).

## Luồng và trạng thái

1. [LoginForm](../src/renderer/src/auth/LoginForm.tsx) kiểm tra username 3–50 ký tự trong tập đã xác minh và mật khẩu có giá trị. Desktop chuyển username về chữ thường sau khi bỏ khoảng trắng ở hai đầu. Mật khẩu được truyền nguyên trạng.
2. AuthProvider sở hữu lần submit. [Login mutation](../src/renderer/src/auth/useLogin.ts) chặn submit trùng, tắt retry, không truyền credentials vào mutation variables và thu hồi mutation cache khi hết dùng. Form xóa mật khẩu và trở về chế độ ẩn khi nhận submit.
3. AuthService gọi `backend:login`. Main kiểm frame, validate DTO, giới hạn kích thước và chỉ gửi thông tin qua HTTPS hoặc HTTP loopback trong môi trường local. Origin đến từ cấu hình khi mở app. Thay địa chỉ yêu cầu khởi động lại.
4. Main dùng partition cookie trong bộ nhớ. Nó lấy CSRF, POST login, đọc `/me` bằng cookie trong cùng partition và kiểm tra runtime UserView. Probe kết nối có partition riêng để tránh tranh chấp cookie khi login và tránh đưa hoạt động probe vào phiên đã xác thực. Khi login thất bại, Main bỏ cookie của lần thử.
5. [AuthStore](../src/renderer/src/auth/authStore.ts) giữ trạng thái phiên và UserView đã xác minh. Sau đăng nhập thành công, app loại bỏ cache API nghiệp vụ cũ rồi chuyển tới Dashboard. Điều hướng hash giữ phiên trong lần chạy hiện tại. Tải lại document xác minh lại `/me` trước khi mở workspace. Form chờ bước kiểm tra phiên đầu tiên hoàn tất trước khi gửi thông tin đăng nhập.

Mật khẩu chỉ ở trường nhập và đường đi tới Main trong lúc gửi. Cookie HttpOnly và CSRF ở Main và không được sao chép vào Renderer, storage hoặc log. Main từ chối redirect của HTTP client. Electron giữ sandbox, context isolation, Node integration tắt và chính sách TLS mặc định. Hai DTO Spring dùng cho login và CSRF che dữ liệu khi Spring MVC ghi DEBUG, đồng thời giữ nguyên hợp đồng JSON.

Login hiển thị thông báo riêng cho sai thông tin, phiên/CSRF, 403, giới hạn thử, timeout, lỗi mạng, 5xx và response không hợp lệ. Banner backend dùng probe Day 05 và có nút kiểm tra thủ công. Khi chưa cấu hình, đặt `PARKING_API_BASE_URL` rồi khởi động lại. HTTP LAN có thể dùng để chẩn đoán trong dev theo Day 05, còn đăng nhập từ xa yêu cầu HTTPS.

## Kiểm thử và Day 07

Chạy Spring Boot theo [hướng dẫn API](API_INTEGRATION.md), đặt origin rồi chạy `npm.cmd run dev` từ thư mục Desktop. Dùng tài khoản kiểm thử có quyền. Sau khi build, `npm.cmd exec -- electron scripts/login-smoke.mjs` chạy giao diện và HTTP fixture. Để chạy với Spring Boot tạm, cung cấp `PARKING_REAL_API_URL`, `PARKING_TEST_USERNAME` và `PARKING_TEST_PASSWORD` trong môi trường thử riêng. Xóa biến credentials sau khi chạy. Xem [TESTING](../../docs/TESTING.md).

## Day 07: vòng đời phiên

Main giữ cookie `JSESSIONID` trong partition bộ nhớ `parking-api`; không persist mật khẩu, token hay cookie vào Renderer. Khi tải lại document trong cùng tiến trình, Renderer ở trạng thái `initializing`, Main xác minh `/me` rồi mới mở route nghiệp vụ. Khi khởi động ứng dụng mới, partition bộ nhớ rỗng nên cần đăng nhập lại. Lỗi mạng khi xác minh chuyển sang `unavailable`; HTTP 401 chuyển về trạng thái chưa đăng nhập. Không có refresh token và Remember Me không áp dụng.

Logout ngắt các request IPC đang chạy, xóa cache API nghiệp vụ, gọi `GET /auth/csrf` và `POST /auth/logout` nếu phiên còn xác thực, rồi xóa cookie cục bộ. Nếu server không phản hồi, logout cục bộ vẫn có hiệu lực; không coi đó là bằng chứng server đã thu hồi phiên. HTTP 401 của request nghiệp vụ khóa workspace và báo phiên hết hạn; HTTP 403 chỉ báo thiếu quyền. Kết quả request từ phiên cũ bị bỏ qua bằng thế hệ phiên trong Main.

Route và Sidebar dùng cùng `canAccessRoute`. `/users`, `/devices`, `/logs` chỉ dành cho `ADMIN` theo endpoint `/admin/**` thực tế; các placeholder khác cần phiên `USER` hoặc `ADMIN`. Backend vẫn thực thi phân quyền và quyền sở hữu đối với từng API. Xem [ma trận quyền](../../docs/PERMISSIONS.md).

Nhấn tên tài khoản trên Header để mở hộp thoại **Tài khoản**. Hộp thoại đọc họ tên, tên đăng nhập và vai trò từ hồ sơ `/me` đã xác minh. Nút **Đăng xuất** trong hộp thoại dùng luồng kết thúc phiên hiện có.
