# MAIN Smart Parking Desktop — Roadmap UI first

Áp dụng từ 05-12-2026 trên nhánh Day 09. Day 01–08 giữ nguyên kết quả và giới hạn đã ghi trong [PROJECT_STATUS](PROJECT_STATUS.md) và [TESTING](TESTING.md); Day 09 đã có Parking Monitor. Web, Spring Boot, PostgreSQL và ESP32 tiếp tục dùng chung kiến trúc hiện tại. Desktop có UI riêng; không tạo backend thứ hai, truy cập DB/ESP32 trực tiếp hay chuyển nghiệp vụ backend vào renderer. Xem [feature mapping](FEATURE_MAPPING.md), [API](API_REFERENCE.md) và [ADR](DECISIONS.md).

Các “Day” là mốc công việc, không cam kết mỗi mốc hoàn tất trong một ngày lịch. Mốc 10–11 dồn nhiều màn; UI và API có thể nối theo từng màn, nhưng nghiệm thu Backend thật thuộc phần kiểm tra còn mở. Mỗi mốc cần review diff, build/typecheck, kiểm loading/empty/error và quyền; cập nhật PROJECT_STATUS bằng kết quả thật.

| Mốc | Phạm vi và tiêu chí nghiệm thu | Kiểm tra chính |
| --- | --- | --- |
| Day 01–08 | Nền tảng, design system, layout, API client đọc, login, session/role và Dashboard; giữ kết quả đã nghiệm thu | Bằng chứng lịch sử trong TESTING |
| Day 09 — Parking Monitor | Đã có map/list, tìm/lọc, chi tiết slot, UNKNOWN/stale và làm mới từ occupancy thật; chưa có mặt bằng vật lý | Build, test API và smoke Windows đã ghi |
| Day 10 — Entry/Exit, RFID, Users UI | Màn riêng dùng shared components: header, filter, table, chi tiết, form validation và quyền. Các API hiện có được nối theo từng màn; nghiệm thu mutation phải dùng Backend thử nghiệm | Fixture theo vai trò, dữ liệu rỗng, lỗi, bàn phím, CSRF và mutation |
| Day 11 — IoT, Reports, Settings, Transactions, Logs UI | IoT/logs theo API đọc; transactions phân biệt mock/pending/paid; Reports chỉ có số liệu truy vết được; Settings là cấu hình local | Quyền ADMIN, dữ liệu thiếu, tiền/ngày, báo cáo phân trang |
| Day 12 — Existing API Integration | Đã kiểm toán 11 màn và sửa query occupancy trùng; phần API/CRUD còn phải nghiệm thu với Backend thử nghiệm | Backend thử nghiệm cho 200/400/401/403/409, ghi/audit, Web regression; hiện Partially Completed |
| Day 13 — Live Monitoring | Poll occupancy/device tuần tự; hủy khi rời màn; hiển thị thời điểm cuối và offline/stale | Thay đổi, request chậm, mất mạng/phục hồi |
| Day 14 — Native Desktop Features | Tray, thông báo Windows theo nhu cầu vận hành; export chỉ dữ liệu có quyền và phạm vi rõ | Smoke cửa sổ, IPC, thông báo trùng, file/hủy/lỗi ghi |
| Day 15 — Functional Testing | Luồng USER/ADMIN, form, filter, paging, quyền, lỗi, theme, keyboard | Bộ ca Windows và backend cô lập; triage |
| Day 16 — System Integration Testing | Web + Desktop cùng backend/DB; RFID, cảm biến, mất kết nối ESP32 nếu có mô hình | So hai client; tách fixture khỏi phần cứng |
| Day 17 — Windows Packaging & Release | Installer, cài/mở/login/gỡ, tài liệu vận hành, quyền phân phối | Smoke installer, hash/version, giới hạn |

## Điều kiện chuyển mốc

- Day 10–11 chỉ xong khi mỗi màn có trạng thái phù hợp, không dùng mock production và API ghi được xác minh trên môi trường thử nghiệm. Tích hợp theo từng màn được ưu tiên; Day 12 xử lý các phần còn lại.
- Day 12 chỉ xong khi chức năng được chọn gọi endpoint hiện có trên backend thật. Bridge đã có query động cho các màn Day 10–11 và bốn mutation Day 10, nhưng cần kiểm tích hợp thật và rà chức năng chưa nối.
- Báo cáo toàn kỳ, export server, quản trị thiết bị và cấu hình hệ thống là đề xuất backend trong FEATURE_MAPPING, chưa được tự sửa.
- Day 16–17 phụ thuộc phần cứng, môi trường thử và quyền phân phối; thiếu bằng chứng thì giữ mốc mở.

## Day 36 — Mobile PWA

Nghiệm thu bản Web có thể cài trên Chrome Android và Safari iPhone qua HTTPS. Kiểm tra màn hình chính, phiên đăng nhập, trạng thái bãi xe, đặt chỗ và phục hồi sau khi mất mạng. Xem [hướng dẫn PWA](MOBILE_PWA.md).

Bản cài Android dùng Bubblewrap. Sau khi có origin HTTPS, build APK ký, xuất bản Digital Asset Links và kiểm tra TWA trên điện thoại. Xem [quy trình Android](ANDROID_TWA.md).
