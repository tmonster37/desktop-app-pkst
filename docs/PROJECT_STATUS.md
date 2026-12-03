# Tiến độ và bàn giao

## Current Phase / Current Task

Giai đoạn nền tảng. [Roadmap 2.0](DEVELOPMENT_PLAN.md) tách Day 02 thành ba mốc. Day 02.1 và 02.2 đã xác minh. Day 02.3 đã kiểm thử và tự review, đang chuẩn bị bàn giao qua GitHub.

## Completed Tasks / Verified Results

- Day 01: repo cá nhân có main/develop/feature/desktop, origin/upstream đã được thiết lập, tài liệu khảo sát và API smoke trước đó đã có. Compose chạy Web/DB/backend/proxy và 9/9 nhóm API admin smoke trả 200 trong phiên ngày 03-12-2026.
- Day 01 còn mở: đã xóa nhánh cũ khỏi repo cá nhân, đổi device key backend và mật khẩu OTA trong cấu hình local. Chưa có bằng chứng đổi Wi-Fi router, nạp lại ESP32 hoặc kiểm tra mọi màn hình Web. Chưa xác nhận quyền phân phối upstream.
- **Day 02.1 — AI Agent Context and Architecture Verification.** Đã đối chiếu sáu AGENTS và Project Knowledge Base với Web, Backend, PostgreSQL, Firmware và Desktop. Kiểm tra liên kết nguồn, 32 thao tác controller và 13 bảng migration.
- **Day 02.2 — Electron Application Initialization.** TypeScript và build main/preload/renderer thành công. Electron Windows với bundle local xác minh cửa sổ, kích thước tối thiểu 1024 × 700, sandbox, bridge phiên bản và chặn điều hướng/popup ngoài.
- **Day 02.3 — Testing and GitHub Integration.** Ngày 04-12-2026 chạy lại build và smoke Windows thành công. Lint thoát 0, vẫn có 60 cảnh báo CRLF. Tự review diff và ranh giới BrowserWindow/preload. Roadmap đã kiểm đủ 21 ngày, 23 phần và bảy trường mỗi phần. Review trên GitHub sẽ theo PR.
- [TESTING](TESTING.md) có kết quả và giới hạn. [DEVELOPMENT_PLAN](DEVELOPMENT_PLAN.md) liệt kê Day 03–21, hiện chưa nghiệm thu.

## Modified Files

Cập nhật main, preload, renderer, metadata ứng dụng, cấu hình Electron Builder và smoke test trong `desktop/`. Cập nhật hướng dẫn chạy, kiến trúc và bằng chứng kiểm thử. Nhánh `feature/desktop-day-02` bắt đầu từ commit tài liệu `19047c5`.

Đợt rà soát kiến trúc cập nhật [ARCHITECTURE](ARCHITECTURE.md), chỉ dẫn AGENTS ở root và năm module, cùng trang tiến độ này. Git diff của phần mã đã có từ Day 02 khớp trước và sau khi rà soát. Roadmap v2 cập nhật [DEVELOPMENT_PLAN](DEVELOPMENT_PLAN.md) và bảng bàn giao này.

## Pending Tasks / Known Issues / Blockers

- Chưa có client API, routing hay trạng thái nghiệp vụ Desktop. Kiểm tra cài/gỡ bộ cài Windows thuộc Day 20.
- Contract check đang đỏ vì OpenAPI thiếu route mock chủ đơn. Đối chiếu [API_REFERENCE](API_REFERENCE.md) trước khi dùng generator cho Desktop.
- Thiếu bằng chứng Wi-Fi/flash phần cứng. Không dùng thông tin đã lộ; không đọc hoặc commit cấu hình riêng tư.

## Next Task / Handoff Notes

Đọc AGENTS root, Desktop AGENTS, tiến độ, roadmap và kiến trúc. Khi nhận phản hồi PR, xử lý trong phạm vi Day 02. Công việc kế tiếp theo roadmap là Day 03 với tokens, component dùng chung, focus, tương phản và trạng thái loading/empty/error.
