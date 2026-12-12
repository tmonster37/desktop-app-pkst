# Kết quả kiểm thử Day 20

Kiểm thử trên Windows x64 với Electron 44.12.1 và Electron Builder 26.18.0. Backend và PostgreSQL kiểm thử chạy trên loopback với dữ liệu riêng. Các ca backend thực chạy EXE trong `win-unpacked`.

| Lệnh hoặc ca kiểm thử | Kỳ vọng | Kết quả và exit code | Trạng thái |
|---|---|---|---|
| `npm.cmd ci --offline --no-audit --no-fund` | Cài theo lockfile | 669 packages, 0 | PASS |
| `npm.cmd run lint` | ESLint thành công | Lần đầu lỗi nhánh catch rỗng trong test mới. Đã sửa, chạy lại 0 | PASS |
| `npm.cmd run test:api` | API và cấu hình server đạt | 12/12, 0 | PASS |
| `npm.cmd run test:unit` | Vitest đạt | 32/32, 0 | PASS |
| `npm.cmd run build:win` | Typecheck, build production, NSIS, Portable | Hai EXE x64, 0 | PASS |
| `scripts/verify-windows-release.ps1` | Kiểm tra PE, ASAR, SHA-256, Authenticode | 11.997 mục ASAR, cả hai NotSigned, 0 | PASS |
| `npm.cmd run test:e2e:integration` với `PARKING_TEST_PACKAGED_EXE` | EXE chạy với Backend và DB thật | Health 200 UP. 3/3, 0. Gồm lưu cấu hình/khởi động lại, API và RBAC, WebSocket, logout | PASS |
| Khởi chạy EXE Portable với hồ sơ riêng | Khởi tạo hồ sơ Chromium | Tạo được Preferences, 0 | PASS |
| `npm.cmd run test:e2e:mock -- --output test-results/day20-mock --reporter list` | 9 ca fixture đạt | 2/9, 1. Ca stale không thấy trạng thái ở Parking Monitor. Sáu ca sau timeout khi chạy tiếp từ ứng dụng chưa đăng nhập | FAIL |
| Cùng suite trên Day 19 với bộ lọc Authentication, cache và paused polling | Tái hiện lỗi stale | 2/3, 1, cùng locator và timeout. Baseline tái hiện lỗi đầu tiên | FAIL |
| `npm.cmd audit --omit=dev --audit-level=high` | Không có cảnh báo dependency production | 0 cảnh báo, 0 | PASS |
| `npm.cmd audit --audit-level=high` | Không có cảnh báo High trong tooling | 1 High thuộc tar và 11 Moderate, 1 | FAIL |
| `git diff --check` và quét dấu hiệu secret | Diff không lỗi whitespace, không thấy dấu hiệu đã kiểm tra | 0. Không thấy ba giá trị cấu hình test trong 29 logs | PASS |
| Cài mới, nâng cấp, gỡ trên Windows sạch | Xác minh shortcut, dữ liệu và hành vi Windows | Thiếu máy hoặc VM sạch | BLOCKED |
| Cross-machine HTTPS/WSS | Desktop khác máy kết nối Backend qua TLS | Chưa chạy | NOT TESTED |
| Manual GitHub Actions | Runner Windows tái tạo artifact | Workflow mới chỉ có trong worktree | NOT TESTED |

ASAR loại source map của ứng dụng và đường dẫn bí mật theo mẫu kiểm tra. Dependency đã cài vẫn chứa source map của nhà cung cấp. Smoke Portable xác nhận khởi tạo hồ sơ. Ca đăng nhập và nghiệp vụ đã chạy trên EXE unpacked.
