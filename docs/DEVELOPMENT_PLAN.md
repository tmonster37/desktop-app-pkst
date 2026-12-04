# MAIN Smart Parking Desktop — Kế hoạch phát triển 2.0

Roadmap 21 ngày giữ nguyên Electron + React + TypeScript + Electron Vite cho Windows. Desktop và website dùng chung Spring Boot REST API và dữ liệu PostgreSQL do backend quản lý. Các nhiệm vụ Desktop giữ website và firmware hiện hành. Nếu một vấn đề tích hợp cần sửa Web, backend API, schema hay firmware, xác minh lý do, kiểm tra tương thích và chốt phạm vi trước khi sửa. Xem [kiến trúc](ARCHITECTURE.md) và [ADR](DECISIONS.md).

## Quy trình cho mỗi nhiệm vụ

1. Đọc [AGENTS gốc](../AGENTS.md), AGENTS module liên quan, [PROJECT_STATUS](PROJECT_STATUS.md) và kiến trúc. Dùng [tổng quan](SYSTEM_OVERVIEW.md), [nghiệp vụ](BUSINESS_RULES.md), [API](API_REFERENCE.md) và [schema](DATABASE_SCHEMA.md) khi nhiệm vụ chạm tới các hợp đồng đó.
2. Kiểm tra Git status, nhánh, lịch sử và mã đang chạy. Xác định phụ thuộc, ranh giới thay đổi và tiêu chí nghiệm thu trước khi sửa.
3. Triển khai trên nhánh chủ đề. Rà soát code và diff theo tiêu chí đúng nghiệp vụ, quyền, bảo mật, hồi quy, bí mật và phạm vi. Ghi người review hoặc hình thức tự review; không ghi PR đã duyệt khi chưa có bằng chứng.
4. Chạy các kiểm tra của nhiệm vụ theo [TESTING](TESTING.md). Ghi lệnh, kết quả và giới hạn. Kết quả build, smoke Windows, E2E và thử phần cứng được ghi riêng.
5. Sau **mỗi nhiệm vụ**, cập nhật PROJECT_STATUS với hạng mục, file thay đổi, lệnh và kết quả, tình trạng review, PR/commit nếu có, việc còn thiếu và bước tiếp. Cập nhật tài liệu hoặc ADR tương ứng khi có thay đổi thực tế. Chỉ đánh dấu hoàn tất khi tiêu chí nghiệm thu và Definition of Done có bằng chứng.

Các mục dưới đây là tiêu chí kế hoạch. Tình trạng đang làm và đã xác minh nằm trong PROJECT_STATUS. Ba mốc 02.1–02.3 cùng thuộc Day 02 và không kéo dài roadmap ngoài 21 ngày.

## Roadmap

### Day 01 — Repository and Environment

- **Objectives** — Chuẩn bị môi trường và xác nhận hệ thống gốc.
- **Tasks** — Thiết lập Git, Node/npm, Docker và cấu hình local. Khởi động Compose và khảo sát API.
- **Dependencies** — Quyền truy cập repo và công cụ phát triển.
- **Expected deliverables** — Checkout, nhánh Desktop, hướng dẫn môi trường và danh mục API.
- **Acceptance criteria** — Web và backend truy cập được, quyền ghi và cấu hình riêng được xử lý đúng.
- **Testing requirements** — Kiểm tra service, PostgreSQL healthy, Web HTTP và smoke API đã đăng nhập.
- **Definition of Done** — Ghi kết quả và phân biệt các việc Web, Wi-Fi hoặc phần cứng chưa xác minh.

### Day 02.1 — AI Agent Context and Architecture Verification

- **Objectives** — Tạo ngữ cảnh bàn giao dựa trên mã nguồn.
- **Tasks** — Đọc AGENTS, đối chiếu Web, backend, migration, firmware và Desktop. Xác minh auth, API và trạng thái hiện có.
- **Dependencies** — Checkout Day 01 cùng lịch sử Git và các tài liệu nguồn.
- **Expected deliverables** — Sáu AGENTS, Architecture và Project Knowledge Base có liên kết nguồn.
- **Acceptance criteria** — Phân biệt hành vi hiện có và dự kiến. Nêu rõ chênh lệch controller/OpenAPI.
- **Testing requirements** — Kiểm liên kết, danh sách route, bảng migration và diff tài liệu.
- **Definition of Done** — Ghi bằng chứng, chênh lệch contract và hướng bàn giao.

### Day 02.2 — Electron Application Initialization

- **Objectives** — Nghiệm thu nền tảng Desktop Windows an toàn.
- **Tasks** — Thiết lập main/preload/renderer, metadata, cửa sổ, CSP và bridge có kiểu. Kiểm tra sender, URL và đối số IPC.
- **Dependencies** — 02.1, Node/npm, Electron và Windows.
- **Expected deliverables** — Bộ khung Electron + React + TypeScript + Electron Vite, bridge đọc phiên bản và hướng dẫn chạy.
- **Acceptance criteria** — Bundle local mở đúng cửa sổ. Sandbox và context isolation bật, Node integration tắt, chặn điều hướng ngoài.
- **Testing requirements** — Chạy lint, build/typecheck và smoke Windows cho cửa sổ, IPC, popup và điều hướng.
- **Definition of Done** — Mã, cấu hình và tài liệu chạy khớp nhau, kết quả có bằng chứng.

### Day 02.3 — Testing and GitHub Integration

- **Objectives** — Đưa Day 02 lên GitHub để review.
- **Tasks** — Chạy lại kiểm thử Desktop, rà diff và secrets, commit nhánh chủ đề, push và mở PR tới nhánh Desktop hoặc nhánh tiền đề nếu PR tiền đề còn mở. Ghi PR và thứ tự tích hợp vào bàn giao.
- **Dependencies** — 02.1–02.2, quyền push và tạo PR trên origin.
- **Expected deliverables** — Kết quả kiểm thử, commit và PR mở có hướng dẫn review.
- **Acceptance criteria** — PR chỉ chứa phạm vi Day 02. Bên review xem được bằng chứng, giới hạn và vấn đề còn mở.
- **Testing requirements** — Chạy lint, build, smoke Windows, kiểm Markdown và git diff --check. Đối chiếu SHA local/remote.
- **Definition of Done** — Xác minh PR mở đúng nhánh đích và cập nhật PROJECT_STATUS. Việc phê duyệt và merge do người có quyền thực hiện.

### Day 03 — Design System and Shared Components

- **Objectives** — Tạo nền giao diện Desktop nhất quán.
- **Tasks** — Xác định tokens, typography, spacing và component form, bảng, trạng thái. Dùng Taste và UI UX Pro Max khi phù hợp.
- **Dependencies** — 02.3 và nhu cầu vận hành.
- **Expected deliverables** — Tokens, component React dùng chung và ví dụ các trạng thái.
- **Acceptance criteria** — Tương phản, focus và thông báo dễ hiểu, UI hỗ trợ bàn phím.
- **Testing requirements** — Kiểm bàn phím, zoom, tương phản và loading/empty/error ở kích thước tối thiểu.
- **Definition of Done** — Tokens và component có thể dùng lại, có bằng chứng kiểm tra.

### Day 04 — Layout and Routing

- **Objectives** — Tạo khung điều hướng cho renderer đóng gói.
- **Tasks** — Dựng sidebar, header và route chính. Chọn cách định tuyến hoạt động với HTML local.
- **Dependencies** — 03 và cấu hình Day 02.
- **Expected deliverables** — Shell và bảng route, trang lỗi.
- **Acceptance criteria** — Điều hướng, back/reload và route không tồn tại hoạt động.
- **Testing requirements** — Kiểm menu bằng chuột/bàn phím, reload và đường dẫn lạ trong bundle local.
- **Definition of Done** — Route dùng được từ cửa sổ Electron và có hướng dẫn bổ sung màn hình.

### Day 05 — Backend API Client

- **Objectives** — Kết nối Desktop tới backend dùng chung.
- **Tasks** — Triển khai base URL, cookie, CSRF, xử lý lỗi/hủy request. Đối chiếu controller và contract trước khi dùng schema.
- **Dependencies** — 02.2, API chạy, kiến trúc auth đã xác minh.
- **Expected deliverables** — Client REST có cấu hình và kiểu lỗi.
- **Acceptance criteria** — Gọi API qua bản build, giữ bảo vệ Electron và xử lý hết phiên rõ ràng.
- **Testing requirements** — Kiểm kết nối, cookie/CSRF, mất mạng, timeout và HTTP 401/403.
- **Definition of Done** — Transport được kiểm bằng backend thử nghiệm, giới hạn contract được ghi.

### Day 06 — Login Screen

- **Objectives** — Cung cấp màn hình đăng nhập Desktop tiếng Việt.
- **Tasks** — Dựng form, xác thực đầu vào và nối vào client auth.
- **Dependencies** — 03 và 05.
- **Expected deliverables** — Màn hình đăng nhập với trạng thái gửi và lỗi.
- **Acceptance criteria** — Hỗ trợ Enter, focus, thông báo lỗi và ngăn gửi trùng.
- **Testing requirements** — Thử thông tin đúng, sai, rỗng, tài khoản khóa và mất kết nối.
- **Definition of Done** — Luồng đăng nhập qua form có bằng chứng và giữ kín mật khẩu.

### Day 07 — Session and Authorization

- **Objectives** — Khôi phục và kết thúc phiên theo quy tắc backend.
- **Tasks** — Dùng GET /me, logout, route guard và menu theo vai trò.
- **Dependencies** — 04–06.
- **Expected deliverables** — Luồng phiên và điều hướng USER/ADMIN.
- **Acceptance criteria** — Hết phiên trở về login. Admin route được backend bảo vệ.
- **Testing requirements** — Kiểm restore, logout, cookie/CSRF và quyền ở cả hai vai trò.
- **Definition of Done** — Kết quả kiểm tra theo vai trò được ghi, dữ liệu phiên không xuất hiện trong log.

### Day 08 — Dashboard

- **Objectives** — Hiển thị tổng quan bãi xe theo dữ liệu thật.
- **Tasks** — Đọc occupancy và trạng thái thiết bị, đưa số liệu và thời điểm cập nhật lên màn hình.
- **Dependencies** — 05 và 07.
- **Expected deliverables** — Dashboard tổng quan.
- **Acceptance criteria** — Hiển thị đúng loading/empty/error và số liệu khớp API.
- **Testing requirements** — So sánh dữ liệu hiển thị với JSON trên môi trường thử nghiệm.
- **Definition of Done** — Trạng thái dashboard hiển thị đúng kể cả khi API lỗi.

### Day 09 — Parking Slot Map

- **Objectives** — Trực quan hóa ba vị trí đỗ xe.
- **Tasks** — Dựng S1–S3 và chú giải FREE/OCCUPIED/UNKNOWN.
- **Dependencies** — 03 và 08.
- **Expected deliverables** — Sơ đồ bãi đỗ và chú giải.
- **Acceptance criteria** — Mỗi trạng thái phân biệt được qua chữ và màu.
- **Testing requirements** — Kiểm ba trạng thái, dữ liệu cũ và điều hướng bàn phím nếu có tương tác.
- **Definition of Done** — Sơ đồ không diễn giải UNKNOWN thành FREE.

### Day 10 — Live Parking Updates

- **Objectives** — Cập nhật trạng thái bãi và thiết bị định kỳ.
- **Tasks** — Thêm polling có hủy, kiểm soát retry và hiển thị thời điểm báo cáo cuối.
- **Dependencies** — 08–09.
- **Expected deliverables** — Dashboard cập nhật động và trạng thái stale/offline.
- **Acceptance criteria** — Không chồng request, mất tín hiệu được thể hiện rõ.
- **Testing requirements** — Thử đổi trạng thái, request chậm, mất mạng và phục hồi.
- **Definition of Done** — Polling dừng khi rời màn hình và có bằng chứng trạng thái stale/offline.

### Day 11 — Parking Sessions and Access Events

- **Objectives** — Hỗ trợ tra cứu xe vào/ra và hiệu chỉnh có quyền.
- **Tasks** — Dựng danh sách, lọc, phân trang. Nối các thao tác hiệu chỉnh hợp lệ cho ADMIN.
- **Dependencies** — 05 và 07.
- **Expected deliverables** — Màn hình phiên gửi xe và lượt quét.
- **Acceptance criteria** — Trạng thái phiên đúng API. Hiệu chỉnh thành công để lại audit.
- **Testing requirements** — Thử filter, trang rỗng, lỗi quyền, xung đột và audit sau thao tác.
- **Definition of Done** — Luồng đọc và ghi trong phạm vi được thử theo vai trò.

### Day 12 — RFID Card Management

- **Objectives** — Tra cứu và quản trị thẻ RFID.
- **Tasks** — Dựng danh sách, gán thẻ, bật/khóa theo API hiện hành.
- **Dependencies** — 05 và 07.
- **Expected deliverables** — Màn hình RFID.
- **Acceptance criteria** — Quyền ADMIN được kiểm, lỗi trùng và xung đột hiển thị đúng.
- **Testing requirements** — Thử UID sai, UID trùng, trạng thái/chủ sở hữu và 403.
- **Definition of Done** — Thao tác cập nhật và tải lại danh sách đã được kiểm.

### Day 13 — User Management

- **Objectives** — Tra cứu và quản trị tài khoản.
- **Tasks** — Dựng tìm kiếm, phân trang, tạo/sửa và hiển thị trạng thái hỗ trợ.
- **Dependencies** — 05 và 07.
- **Expected deliverables** — Màn hình người dùng.
- **Acceptance criteria** — Form và phản hồi lỗi phù hợp trường và quyền thực tế.
- **Testing requirements** — Thử dữ liệu sai, tên trùng, tài khoản khóa và vai trò USER.
- **Definition of Done** — Quyền và dữ liệu cập nhật được kiểm trên backend thử nghiệm.

### Day 14 — Device Monitoring

- **Objectives** — Theo dõi độ tươi và khả dụng của thiết bị.
- **Tasks** — Hiển thị ONLINE/OFFLINE/NEVER_SEEN, thời điểm báo và chi tiết có quyền.
- **Dependencies** — 07 và 10.
- **Expected deliverables** — Màn hình theo dõi IoT.
- **Acceptance criteria** — Trạng thái và thời gian phản ánh đúng backend.
- **Testing requirements** — Thử ba trạng thái, dữ liệu thiếu và lỗi quyền.
- **Definition of Done** — Ghi bằng chứng phân biệt trạng thái và giới hạn về phần cứng.

### Day 15 — Transactions and Reports

- **Objectives** — Tra cứu gia hạn, biên nhận và báo cáo theo dữ liệu hỗ trợ.
- **Tasks** — Dựng màn hình đơn/biên nhận, bộ lọc và số tổng hợp. Phân biệt mock và thanh toán thật.
- **Dependencies** — 07 và 11–14.
- **Expected deliverables** — Màn hình giao dịch và báo cáo.
- **Acceptance criteria** — Không diễn giải đơn pending thành đã thanh toán, số tổng truy vết được.
- **Testing requirements** — Đối chiếu dữ liệu mẫu, filter, ngoại lệ thanh toán và phân quyền.
- **Definition of Done** — Số tổng và trạng thái kiểm chứng được, giới hạn dữ liệu được ghi.

### Day 16 — Windows Notifications and Tray

- **Objectives** — Hỗ trợ thông báo và vận hành cửa sổ từ system tray.
- **Tasks** — Tích hợp main process, chống lặp, xử lý khôi phục cửa sổ và thoát.
- **Dependencies** — 02.2 và 10.
- **Expected deliverables** — Thông báo Windows và tray.
- **Acceptance criteria** — Thông báo trùng được lọc. Khôi phục và thoát đúng.
- **Testing requirements** — Thử click, đóng/mở, thoát, và máy tắt thông báo.
- **Definition of Done** — Luồng Windows đã chạy thử và IPC mới được review.

### Day 17 — Settings and Export

- **Objectives** — Cho phép cấu hình và xuất dữ liệu hỗ trợ.
- **Tasks** — Tạo cấu hình backend URL, tuỳ chọn hiển thị và xuất file theo phạm vi truy cập.
- **Dependencies** — 05 và 15.
- **Expected deliverables** — Màn hình Settings và chức năng export.
- **Acceptance criteria** — Cấu hình hợp lệ được lưu. Người dùng thấy lỗi ghi hoặc hủy.
- **Testing requirements** — Thử URL sai, hủy chọn file, lỗi quyền ghi và nội dung file.
- **Definition of Done** — Cấu hình không lưu mật khẩu, dữ liệu xuất đúng phạm vi đã kiểm.

### Day 18 — Functional Verification

- **Objectives** — Kiểm thử các luồng Desktop theo vai trò.
- **Tasks** — Lập danh sách ca thao tác chính và ngoại lệ. Chạy và triage lỗi.
- **Dependencies** — 07–17.
- **Expected deliverables** — Biên bản kiểm thử chức năng và danh sách lỗi.
- **Acceptance criteria** — Các luồng chính đạt, lỗi còn mở đánh giá được mức độ.
- **Testing requirements** — Chạy regression test liên quan, kiểm thủ công Windows theo USER/ADMIN.
- **Definition of Done** — Các lỗi chặn nghiệm thu được xử lý hoặc giữ mốc mở.

### Day 19 — System Integration Verification

- **Objectives** — Đối chiếu Web, Desktop, backend và ESP32 trên cùng stack.
- **Tasks** — Thử xe vào/ra, cảm biến, trạng thái phiên và mất/kết nối lại thiết bị.
- **Dependencies** — 18, stack thử nghiệm và ESP32 sẵn sàng.
- **Expected deliverables** — Biên bản tích hợp có kết quả phần cứng và ảnh hưởng Web.
- **Acceptance criteria** — Dữ liệu giữa hai client khớp backend; hành vi mô hình khớp nghiệp vụ.
- **Testing requirements** — Chạy Web/Desktop smoke, test RFID, cảm biến, mất mạng và phục hồi trên mô hình.
- **Definition of Done** — Tách kết quả mô phỏng khỏi phần cứng. Thiếu phần cứng thì giữ mốc mở.

### Day 20 — Windows Packaging

- **Objectives** — Tạo và nghiệm thu bộ cài Windows.
- **Tasks** — Build installer bằng Electron Builder, kiểm tra cài, mở, đăng nhập và gỡ.
- **Dependencies** — 18–19 và máy Windows thử nghiệm.
- **Expected deliverables** — Installer và hướng dẫn cài/gỡ.
- **Acceptance criteria** — Bản cài mở được, gọi backend đúng cấu hình và gỡ được.
- **Testing requirements** — Kiểm cài mới, mở, đăng nhập, cài lại/gỡ và xem log nếu lỗi.
- **Definition of Done** — Artifact kiểm chứng được trên Windows và ghi phiên bản.

### Day 21 — Documentation and Release

- **Objectives** — Chuẩn bị bàn giao và phiên bản phát hành.
- **Tasks** — Hoàn thiện README, changelog, tài liệu vận hành, giới hạn và gói release.
- **Dependencies** — 20, quyền phân phối và phê duyệt phát hành.
- **Expected deliverables** — Hướng dẫn vận hành và release candidate.
- **Acceptance criteria** — Người khác làm theo hướng dẫn, phiên bản và giới hạn rõ ràng.
- **Testing requirements** — Chạy smoke bản cài và thử lại hướng dẫn từ checkout sạch.
- **Definition of Done** — Bàn giao changelog, kết quả và phương án hỗ trợ. Chỉ phát hành sau phê duyệt.
