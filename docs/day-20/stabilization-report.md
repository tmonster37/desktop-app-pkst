# Day 20.1 — Ổn định Desktop

Nhánh `fix/day-20-1-desktop-stabilization` được tạo từ HEAD `81d63a6` và kế thừa các file đã sửa/chưa theo dõi của Day 20. Worktree Day 19 và Day 20 được giữ riêng. Windows artifacts 1.0.0 ở Day 20 vẫn giữ checksum ban đầu.

Fixture trước đó dùng chung tiến trình, hồ sơ, đăng nhập, route, cửa sổ và dữ liệu backend giả giữa các ca. Một lỗi khiến Playwright mở tiến trình mới ở ca tiếp theo và ca đó vẫn giả định đã đăng nhập. Fixture hiện khởi tạo riêng từng ca, đưa cửa sổ ra trước, xác nhận trạng thái visible và tắt thông báo hệ điều hành theo danh mục trong hồ sơ test. Stale vẫn kiểm tra dữ liệu còn mới sau mốc polling, không phát sinh HTTP và đổi thành UNKNOWN khi hết hạn. Reconnect vẫn kiểm tra HTTP tự chạy, chuyển FREE → OCCUPIED → UNKNOWN → FREE khi server phục hồi.
