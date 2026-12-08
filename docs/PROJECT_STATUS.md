# Tiến độ và bàn giao

## Current Phase / Current Task

**Day 09 — Parking Visualization.** Nhánh Day 09 kế thừa [Dashboard Day 08](https://github.com/tmonster37/desktop-app-pkst/pull/9). Sơ đồ, danh sách và Dashboard dùng chung snapshot occupancy từ Spring Boot.

## Completed Tasks / Verified Results

- Day 01: repo cá nhân có main/develop/feature/desktop, origin/upstream đã được thiết lập, tài liệu khảo sát và API smoke trước đó đã có. Compose chạy Web/DB/backend/proxy và 9/9 nhóm API admin smoke trả 200 trong phiên ngày 03-12-2026.
- Day 01 còn mở: đã xóa nhánh cũ khỏi repo cá nhân, đổi device key backend và mật khẩu OTA trong cấu hình local. Chưa có bằng chứng đổi Wi-Fi router, nạp lại ESP32 hoặc kiểm tra mọi màn hình Web. Chưa xác nhận quyền phân phối upstream.
- **Day 02.1 — AI Agent Context and Architecture Verification.** Đã đối chiếu sáu AGENTS và Project Knowledge Base với Web, Backend, PostgreSQL, Firmware và Desktop. Kiểm tra liên kết nguồn, 32 thao tác controller và 13 bảng migration.
- **Day 02.2 — Electron Application Initialization.** TypeScript và build main/preload/renderer thành công. Electron Windows với bundle local xác minh cửa sổ, kích thước tối thiểu 1024 × 700, sandbox, bridge phiên bản và chặn điều hướng/popup ngoài.
- **Day 02.3 — Testing and GitHub Integration.** Ngày 04-12-2026 chạy lại build và smoke Windows thành công. Lint thoát 0, vẫn có 60 cảnh báo CRLF. Tự review diff và ranh giới BrowserWindow/preload. Roadmap đã kiểm đủ 21 ngày, 23 phần và bảy trường mỗi phần. Đã đẩy commit triển khai `85bcd5e` và mở [PR #2](https://github.com/tmonster37/desktop-app-pkst/pull/2).
- **Day 03.** Đã xác minh lại smoke Day 02 trước khi làm. Hoàn thành semantic tokens, theme Sáng/Tối/Hệ thống với lưu cục bộ, 12 component P0, 8 component P1 và Showcase dev tách khỏi bản mặc định. Build, lint và smoke Windows có bằng chứng trong [TESTING](TESTING.md). Review độc lập xác nhận ranh giới Electron và nêu hai điểm đã sửa ở theme root và màu hover Danger.
- **Day 04.** HashRouter, MainLayout, AuthLayout, menu theo nhóm, các placeholder, Settings và trạng thái kết nối đã qua smoke test Windows. Review độc lập phát hiện và đã sửa đồng bộ active menu/breadcrumb với URL mã hóa. Đã xác minh lại smoke bảo mật Day 02, Showcase Day 03 và routing cơ bản từ bản Windows unpacked. Xem [TESTING](TESTING.md).

- **Day 05.** Đã đối chiếu route và DTO với Spring Boot, tích hợp host cấu hình trong Main, bridge đọc có giới hạn, TanStack Query, probe CSRF và nút kiểm tra trong Settings. Smoke Windows với fixture qua các trạng thái lỗi và phục hồi. Smoke thật và bản Windows unpacked xác minh probe 200 và `/me` trả 401 khi chưa đăng nhập. Xem [TESTING](TESTING.md).

- **Day 06.** Login qua session cookie và CSRF đã qua các ca fixture trên Windows và Spring Boot thật trong bản local và unpacked. App xác minh `/me` rồi mới mở Dashboard. Reload document quay về Login, thao tác đọc nghiệp vụ yêu cầu phiên xác minh. Review độc lập đã giúp sửa race khi đổi hash và reset chế độ hiện mật khẩu. Kiểm thử Spring DEBUG xác nhận DTO đăng nhập và CSRF đã che dữ liệu. Xem [TESTING](TESTING.md).

- **Day 07.** Đã kiểm tra khôi phục phiên qua `/me`, đăng xuất, quản lý cache và phân quyền theo `ADMIN`/`USER`. Fixture Windows bao phủ 401, 403, hết phiên và đăng xuất khi mất mạng. Smoke trên Spring Boot và kiểm tra bản Windows unpacked đã qua. Xem [AUTHENTICATION](../desktop/docs/AUTHENTICATION.md), [PERMISSIONS](PERMISSIONS.md) và [TESTING](TESTING.md).

- **Day 08.** Dashboard hiển thị chỗ đỗ, phiên đang mở, thẻ ACTIVE, trạng thái thiết bị và hoạt động gần đây theo vai trò. Nút làm mới gọi các query riêng để lỗi một nguồn không làm mất dữ liệu nguồn khác. Build, typecheck, lint và smoke Electron Windows với fixture USER và Spring Boot ADMIN đã chạy. Xem [TESTING](TESTING.md).
- Bổ sung donut với chú giải ba trạng thái và liên kết **Xem tất cả** tới Xe vào/ra trong [PR #9](https://github.com/tmonster37/desktop-app-pkst/pull/9). Fixture kiểm tra làm mới liên tiếp, lỗi kết nối và phục hồi dữ liệu.

## Modified Files

Cập nhật main, preload, renderer, metadata ứng dụng, cấu hình Electron Builder và smoke test trong `desktop/`. Cập nhật hướng dẫn chạy, kiến trúc và bằng chứng kiểm thử. Nhánh `feature/desktop-day-02` bắt đầu từ commit tài liệu `19047c5`.

Đợt rà soát kiến trúc cập nhật [ARCHITECTURE](ARCHITECTURE.md), chỉ dẫn AGENTS ở root và năm module, cùng trang tiến độ này. Git diff của phần mã đã có từ Day 02 khớp trước và sau khi rà soát. Roadmap v2 cập nhật [DEVELOPMENT_PLAN](DEVELOPMENT_PLAN.md) và bảng bàn giao này.

Day 03 thay đổi renderer Desktop và thêm smoke script riêng. Cập nhật [Design System](../desktop/docs/DESIGN_SYSTEM.md), Desktop README/AGENTS, ADR và hướng dẫn kiểm thử. Commit triển khai `f8efef9` đã được đưa lên nhánh `feature/desktop-day-03-design-system` và mở [PR #3](https://github.com/tmonster37/desktop-app-pkst/pull/3) vào nhánh Day 02.

Day 04 dùng nhánh `feature/desktop-day-04-layout-routing` từ commit merge Day 03 `3950593`. Thay đổi tập trung vào `desktop/src/renderer`, manifest/lockfile Desktop, smoke scripts và tài liệu [layout](../desktop/docs/APP_LAYOUT.md), [routing](../desktop/docs/ROUTING.md).

Day 05 thêm `desktop/src/main/api`, `src/shared`, preload bridge, `src/renderer/src/api`, thẻ kết nối và smoke scripts. Đã cập nhật [hướng dẫn tích hợp](../desktop/docs/API_INTEGRATION.md), [API Reference](API_REFERENCE.md), kiến trúc và ADR 006.

Day 06 thêm LoginPage, LoginForm, PasswordInput và AuthProvider/Store. Cập nhật IPC/HTTP, guard điều hướng, API smoke, [hướng dẫn xác thực](../desktop/docs/AUTHENTICATION.md) và ADR 007. Backend chỉ chỉnh biểu diễn log của Login/CsrfView và thêm hồi quy hợp đồng JSON.

## Pending Tasks / Known Issues / Blockers

- Day 08 chưa có nguồn xác nhận lượt xe vật lý theo ngày. Biểu đồ 7 ngày hiển thị trạng thái chưa có dữ liệu. Xem [Dashboard](../desktop/docs/DASHBOARD.md).
- Các màn nghiệp vụ riêng vẫn theo roadmap. Kiểm tra ký mã, cài và gỡ bộ cài Windows thuộc Day 20.
- Contract check đang đỏ vì OpenAPI thiếu route mock chủ đơn. Đối chiếu [API_REFERENCE](API_REFERENCE.md) trước khi dùng generator cho Desktop.
- Thiếu bằng chứng Wi-Fi/flash phần cứng. Không dùng thông tin đã lộ; không đọc hoặc commit cấu hình riêng tư.
- Chưa kiểm thử trình đọc màn hình toàn diện. Showcase dùng dữ liệu minh họa và ký hiệu UI cục bộ, theo [Design System](../desktop/docs/DESIGN_SYSTEM.md).
- npm audit báo 7 mục trong cây dependency đóng gói Electron Builder hiện có. Cần rà soát riêng trước khi phát hành bộ cài.

## Next Task / Handoff Notes

PR #2 lấy `docs/agent-context` làm đích để review phần tăng thêm của Day 02 trong khi [PR #1](https://github.com/tmonster37/desktop-app-pkst/pull/1) còn mở. Sau khi PR #1 vào `feature/desktop`, kiểm tra hoặc chuyển đích PR #2 về `feature/desktop` trước khi tích hợp. Khi nhận phản hồi PR, xử lý trong phạm vi Day 02.

[PR #3](https://github.com/tmonster37/desktop-app-pkst/pull/3) đã merge vào `feature/desktop-day-02`. Nhánh này là nền Day 04.

[PR #4](https://github.com/tmonster37/desktop-app-pkst/pull/4) chứa commit triển khai Day 04 1bd2ee7 và đang mở để review vào feature/desktop-day-02.

Day 05 phát triển từ commit Day 04 `2d1c365`. Commit triển khai `95df3ff` có trong [PR #5](https://github.com/tmonster37/desktop-app-pkst/pull/5), đang mở vào `feature/desktop-day-04-layout-routing`.

Day 06 bắt đầu từ commit Day 05 `f36cd9f`. Commit triển khai `35c3cba` có trong [PR #6](https://github.com/tmonster37/desktop-app-pkst/pull/6), đang mở vào `feature/desktop-day-05-api-integration`.

Day 09 đã có màn Bãi đỗ xe với làm mới thủ công, chọn vị trí và chi tiết cảm biến. Sơ đồ dùng bố trí lưới minh họa theo mã vị trí vì backend chưa cung cấp mặt bằng. Day 10 có thể mở rộng query dùng chung để cập nhật định kỳ. Xem [Parking Monitor](../desktop/docs/PARKING_MONITOR.md).
