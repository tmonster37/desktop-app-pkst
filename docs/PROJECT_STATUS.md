# Tiến độ và bàn giao

## Current Phase / Current Task

Giai đoạn nền tảng. Mốc được yêu cầu là **Day 02 — Electron Initialization**. Phiên này hoàn thành khảo sát và bộ tài liệu handoff, với phạm vi thay đổi tài liệu.

## Completed Tasks / Verified Results

- Day 01: repo cá nhân có main/develop/feature/desktop, origin/upstream đã được thiết lập, tài liệu khảo sát và API smoke trước đó đã có. Compose chạy Web/DB/backend/proxy và 9/9 nhóm API admin smoke trả 200 trong phiên ngày 03-12-2026.
- Day 01 còn mở: đã xóa nhánh cũ khỏi repo cá nhân, đổi device key backend và mật khẩu OTA trong cấu hình local. Chưa có bằng chứng đổi Wi-Fi router, nạp lại ESP32 hoặc kiểm tra mọi màn hình Web. Chưa xác nhận quyền phân phối upstream.
- Day 02 đang làm: Electron, React, TS, Vite và Builder có trong scaffold. Build phiên này xác nhận cả ba phần. Lịch sử phiên từng quan sát cửa sổ mẫu; chưa nghiệm thu cấu hình đóng gói hoặc process/IPC an toàn.
- [TESTING](TESTING.md) có kết quả và giới hạn. [DEVELOPMENT_PLAN](DEVELOPMENT_PLAN.md) liệt kê Day 03–21, hiện chưa nghiệm thu.

## Modified Files

Sáu AGENTS.md ở root và các module, chín tài liệu kiến thức dưới docs, cùng README và các trang khảo sát Desktop cũ được chuyển sang dẫn chiếu. Nhánh bàn giao `docs/agent-context`, dựa trên `feature/desktop` tại `67705ba`.

## Pending Tasks / Known Issues / Blockers

- `desktop/src/main/index.ts` có sandbox false. Preload expose electronAPI mẫu và fallback global. Branding và kích thước cửa sổ còn là mẫu. Chưa có client API, routing hay trạng thái nghiệp vụ Desktop.
- Contract check đang đỏ vì OpenAPI thiếu route mock chủ đơn. Đối chiếu [API_REFERENCE](API_REFERENCE.md) trước khi dùng generator cho Desktop.
- Thiếu bằng chứng Wi-Fi/flash phần cứng. Không dùng thông tin đã lộ; không đọc hoặc commit cấu hình riêng tư.

## Next Task / Handoff Notes

Đọc AGENTS root, Desktop AGENTS, tài liệu này, roadmap và kiến trúc. Kiểm tra Git và mã thực tế. Công việc Day 02 tiếp theo là harden BrowserWindow và bridge theo quy tắc Desktop, thay metadata mẫu và nghiệm thu cửa sổ trên Windows. Ghi kiểm thử thực tế và điểm chưa kiểm được ngay khi bàn giao.
