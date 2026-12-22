# Báo cáo thiết kế lại 10 trang nghiệp vụ — MAIN Smart Parking Desktop

**Định hướng:** Functional-First · Task-Oriented UI · Enterprise Desktop Application  
**Nhánh làm việc:** `feature/desktop-branding` (nền `28f86e4`, đồng bộ `origin/main` PR #21)  
**Worktree:** `D:\desktop app\parking-main-latest`  
**Thư mục đóng gói:** `desktop/release/workflow-redesign-01/`  
**Ngày hoàn thiện:** 22/12/2026  
**Kết luận:** **PARTIALLY COMPLETED** (đã hoàn tất redesign chức năng 10 trang nghiệp vụ, component `DetailPane` & `DataTable` chọn dòng, sửa cô lập `placeholderData` theo tài khoản, kiểm tra tĩnh, `39/39` unit test, `12/12` API test, `build`, E2E Test 15 phủ đủ 7 luồng nghiệp vụ trọng tâm, ảnh trước/sau đầy đủ và đóng gói Portable EXE mới; còn lại 3 ca E2E polling/entry-exit cũ bị gián đoạn route ngoài luồng khi chạy hiển thị, chưa ký mã số `NotSigned` và chưa kiểm thử toàn bộ luồng ghi với Backend thật/DPI `150%`).

---

## 1. Phạm vi, bảo toàn & Skills thiết kế

- **Chỉ chỉnh sửa:** 10 trang nghiệp vụ (`/dashboard`, `/parking`, `/bookings`, `/parking-sessions`, `/cards`, `/users`, `/devices`, `/transactions`, `/reports`, `/logs`), các primitive dùng chung (`useManagementPage.ts`, `DataTable.tsx`, `DetailPane.tsx`, `workspace.css`, `components.css`, `dashboard.css`, `parking.css`, `operations.css`) và test mock/unit.
- **Bảo toàn nguyên trạng:** Menu Sidebar (thứ tự, route, phân quyền, thu gọn), Logo thương hiệu, Landing Page, Login, Register, Splash (`StartupScreen`), Settings, `backend/`, `frontend/`, `firmware/`, `infra/`, `appId`, `version` (`1.0.0`) và cờ bảo mật Electron (`contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`).
- **Skills đã sử dụng:**
  - `ui-ux-pro-max` (`SKILL.md` — mật độ bảng, focus rõ, tương phản AA/AAA, xử lý lỗi và giảm chuyển động; script `search.py` không có sẵn).
  - `design-taste-frontend` (`SKILL.md` — phân cấp thị giác, giảm card thừa, Deep Teal & Graphite, hạn chế trang trí).
- **Skills không có trong môi trường local:** `taste-style-workspace`, `taste-data-picture`.

---

## 2. Bảng đối chiếu chức năng & Nghiệm thu 10 trang (Section 5.1)

| # | Trang & Route | Vai trò | Việc chính | Cải thiện thao tác & bố cục | API thật sử dụng | Trạng thái (Mock) |
| --- | --- | --- | --- | --- | --- | --- |
| 01 | **Tổng quan** (`/dashboard`) | `ADMIN`, `USER` | Bắt đầu ca trực, thấy việc cần kiểm tra trước | Bỏ 4 `StatCard` lớn; đặt **Sơ đồ bãi đỗ + dải tóm tắt gọn** cạnh vùng **"Cần kiểm tra"** (lọc thật `UNKNOWN` → `/parking?status=UNKNOWN`, `OFFLINE`/`NEVER_SEEN` → `/devices?status=...`, `DENY` → `/parking-sessions?tab=scans&decision=DENY`); biểu đồ phân bố có nút Thu gọn/Hiện. | `occupancy`, `deviceSummary`, `activeCardCount`, `scanLogs` (`ADMIN`), `parkingSessions` (`USER`) | **PASS (Mock)** |
| 02 | **Bãi đỗ xe** (`/parking`) | `ADMIN`, `USER` | Tìm nhanh 1 ô, biết trạng thái cảm biến | Bỏ 5 `StatCard`; dùng **thanh pill lọc trạng thái bấm được** (`Tất cả/Trống/Đang dùng/Chưa rõ` + tỷ lệ), tìm mã tự cuộn & highlight, đồng bộ lựa chọn giữa `Sơ đồ`/`Danh sách`, đọc `?slot=&status=`, kèm lối `"Kiểm tra đặt chỗ khung giờ tới"`. | `occupancy` (shared cache) | **PASS (Mock)** |
| 03 | **Đặt chỗ đỗ xe** (`/bookings`) | `ADMIN`, `USER` | Hoàn tất giữ chỗ & quản lý lịch | Bố cục 2 cột liền mạch: Form khung giờ → Kiểm tra chỗ trống → **lưới chọn vị trí** → **tóm tắt xác nhận cạnh nút gửi** (`PENDING` ≠ `CONFIRMED`); đổi giờ tự hủy kết quả cũ; bảng `Đặt chỗ của tôi` ngay bên cạnh (chống gãy dòng `Ô tô`). | `bookingAvailability` (`/parking/availability`), `myBookings` (`/bookings/me`), `createBooking`, `confirmBooking`, `cancelBooking` | **PASS (Mock)** |
| 04 | **Xe vào / ra** (`/parking-sessions`) | `ADMIN`, `USER` | Tra phiên hoặc tìm lý do quét bị từ chối | Ẩn `BookingConsole` sau nút `"Lịch đặt chỗ"` để bảng hiện ngay ở `1366×768`; đọc `?tab=scans&decision=DENY`; mở **`DetailPane`** cạnh bảng (không Modal chồng); lý do `DENY` nổi bật đầu panel; hiệu chỉnh `ADMIN` có mô tả hậu quả + đếm ký tự lý do `≥ 10` + checkbox xác nhận. | `sessions`, `scans` (`ADMIN`), `correctSession` (`ADMIN`), `bookings` (`ADMIN`) | **PASS (Mock)** |
| 05 | **Thẻ RFID** (`/cards`) | `ADMIN`, `USER` | Tìm thẻ, gán mới, khóa/mở khóa, gia hạn QR | Mở **`DetailPane`** cạnh bảng; tách rõ **Gia hạn & QR** (giải thích khi thẻ `BLOCKED`, khóa bấm đúp + `idempotencyKey`, phân biệt `PENDING` với `PAID`) và **Khóa/Mở khóa (`ADMIN`)** (checkbox xác nhận UID + lý do `≥ 10` ký tự); Modal `"Gán thẻ mới"` chỉ mount khi mở. | `cards`, `renewalPackages`, `createRenewalOrder`, `simulatePayment`, `reconcileOrder`, `createCard`, `cardStatus` | **PASS (Mock)** |
| 06 | **Người dùng** (`/users`) | `ADMIN` | Tìm tài khoản và sửa trường được phép | Cột nhận dạng lên trước; chọn dòng mở **`DetailPane`** sửa trực tiếp (`Họ tên`, `Điện thoại`, `Trạng thái`), lỗi ngay cạnh trường, **giữ nguyên bản nháp khi lưu lỗi**, cảnh báo **thay đổi chưa lưu** khi đóng/đổi dòng, trả focus về dòng vừa lưu. | `users`, `createUser`, `updateUser` | **PASS (Mock)** |
| 07 | **Thiết bị IoT** (`/devices`) | `ADMIN` | Phát hiện mất kết nối heartbeat | Bỏ 4 `StatCard`; dùng **pill lọc bấm được** (`Tất cả/Trực tuyến/Ngoại tuyến/Chưa ghi nhận`), đồng bộ `?status=&device=`; **`DetailPane`** phân biệt Backend vs `OFFLINE` vs `NEVER_SEEN`; nút ghi đúng `"Tải lại danh sách thiết bị"`. | `devices` (`/admin/devices`) | **PASS (Mock)** |
| 08 | **Giao dịch** (`/transactions`) | `ADMIN`, `USER` | Tra đơn gia hạn & biên nhận | Mã đơn rút gọn, số tiền căn phải (`tabular-nums`, đơn vị `₫`); **`DetailPane`** nhúng `OrderPaymentPanel` cho đơn và nút `"Mở đơn gia hạn liên kết"` cho biên nhận chỉ khi có `orderId` khớp thật. | `orders`, `receipts` (`ADMIN`), `reconcileOrder`, `simulatePayment` | **PASS (Mock)** |
| 09 | **Báo cáo** (`/reports`) | `ADMIN`, `USER` | Trả lời số liệu theo kỳ & xuất CSV | Tách **`CashConsole`** sang tab riêng `"Tiền mặt & Thu phí (Admin)"`; thanh ngày có chọn nhanh **`Hôm nay / 7 ngày gần nhất / Tháng này / Tất cả`**, hiển thị kỳ đang áp dụng, ghép **Biểu đồ cột + bảng số liệu nguồn** song song ngay ở `1366×768`. | `sessions`, `scans` (`ADMIN`), `occupancy`, `parkingReport` (`ADMIN`), `parkingAssess`/`parkingCash` | **PASS (Mock)** |
| 10 | **Nhật ký hệ thống** (`/logs`) | `ADMIN` | Truy vết sự kiện & nguyên nhân lỗi | Chỉ đọc (`Audit` & `Lượt quét`); **`DetailPane`** giữ vị trí cuộn, đặt **Lý do/Nguyên nhân từ chối** lên đầu, có nút sao chép mã tham chiếu không nhạy cảm (`entityId`, `eventId`, `sessionId`), phân biệt rõ `"Chưa có sự kiện"` / `"Không tìm thấy kết quả"` (kèm `Xóa bộ lọc`) / lỗi tải. | `audit` (`/admin/audit-logs`), `scans` (`/admin/access-events`) | **PASS (Mock)** |

### Giới hạn API đã giữ nguyên (không bịa nút/dữ liệu giả)
- Không có nút điều khiển barrier, khởi động lại thiết bị, cấu hình MQTT/firmware từ Desktop (`DevicesPage`).
- Không có xóa tài khoản, đặt lại mật khẩu, đổi vai trò hay khóa hàng loạt (`UsersPage`).
- Không có duyệt thanh toán thủ công/hoàn tiền/sửa giao dịch ngoài `reconcileOrder` hiện hữu (`TransactionsPage`).
- Không có doanh thu tổng hợp hoặc thống kê xe ra theo thời điểm ra thực tế (`ReportsPage`); `ALLOW` chỉ là quyết định quét thẻ.

---

## 3. Danh sách tệp thay đổi

### Tệp mới tạo
- `desktop/src/renderer/src/components/ui/DetailPane.tsx`
- `desktop/src/renderer/src/styles/workspace.css`
- `desktop/tests/unit/workflowPages.test.tsx`
- `desktop/docs/workflow-redesign-evidence/before/*` (10 ảnh baseline `1366×768`)
- `desktop/docs/workflow-redesign-evidence/after/*` (10 ảnh + 2 ảnh tương tác + 2 ảnh Dark Mode)
- `desktop/docs/WORKFLOW_REDESIGN_REPORT.md`

### Tệp chỉnh sửa
- `desktop/src/renderer/src/api/useManagementPage.ts` *(thêm `placeholderData` cô lập theo `account` và `resource`)*
- `desktop/src/renderer/src/components/ui/DataTable.tsx` *(hỗ trợ `selectedKey`, `onRowSelect`, bàn phím `Enter`/`Space`)*
- `desktop/src/renderer/src/styles/global.css` *(import `workspace.css`)*
- `desktop/src/renderer/src/styles/components.css` *(hàng bảng gọn, highlight dòng đang chọn)*
- `desktop/src/renderer/src/styles/dashboard.css`
- `desktop/src/renderer/src/styles/parking.css`
- `desktop/src/renderer/src/styles/operations.css`
- `desktop/src/renderer/src/pages/DashboardPage.tsx`
- `desktop/src/renderer/src/pages/parking/ParkingMap.tsx`
- `desktop/src/renderer/src/pages/parking/ParkingPage.tsx`
- `desktop/src/renderer/src/pages/BookingsPage.tsx`
- `desktop/src/renderer/src/pages/ManagementPages.tsx`
- `desktop/src/renderer/src/pages/OperationsPages.tsx`
- `desktop/tests/e2e/mock/mockServer.ts`
- `desktop/tests/e2e/mock/desktop-app.spec.ts`

---

## 4. Kết quả kiểm thử (PASS / FAIL / NOT TESTED)

| Hạng mục | Lệnh / Cách kiểm | Kết quả | Ghi chú |
| --- | --- | --- | --- |
| TypeScript | `npm run typecheck` | **PASS** | `typecheck:node` và `typecheck:web` đạt. |
| ESLint | `npm run lint -- --quiet` | **PASS** | `0` lỗi (đã bỏ `setState` trong `useEffect` bằng cách suy ra trực tiếp từ `searchParams`). |
| Unit tests | `npm run test:unit` | **PASS** | **10/10 file, 39/39 test** (bao gồm `DetailPane` Escape, `BookingsPage` hủy kết quả cũ khi đổi giờ, `UsersPage` giữ bản nháp + dirty guard, và `managementCache` cô lập tài khoản). |
| API tests | `npm run test:api` | **PASS** | **12/12 test**. |
| Build | `npm run build` | **PASS** | Bundle main/preload/renderer thành công. |
| Mock E2E — Landing, Auth, Cache Occupancy, Settings/Shortcuts, Cache Isolation, Offline Recovery, Responsive (`2560×1440` → `1024×700` Light/Dark) | `npm run test:e2e:mock` | **PASS** | Test 1, 2 (`3 & 8` xác nhận sau sửa selector), 5, 7, 8, 9, 10 đều **PASS**. |
| Mock E2E — `15. Functional-First 10-page workflow checks` | `npx playwright test --project=mock-e2e -g "15\. Functional-First"` | **PASS** | **`5.9s`** — phủ đủ 7 luồng trọng tâm mục 5.2 (Dashboard → ESP32-02 Offline → Detail; Parking tìm & đồng bộ Map/List; Bookings đặt chỗ; Entry/Exit DENY + khóa hiệu chỉnh; RFID tạo đơn `PENDING`; Users lỗi lưu giữ bản nháp → retry thành công; Transactions/Reports/Logs + CSV). |
| Mock E2E — Test 3 (`paused polling`), Test 4 (`Entry/Exit CLOSED`), Test 6 (`Parking Monitor reconnect`) | `npm run test:e2e:mock` | **FAIL (môi trường)** | Cửa sổ Electron bị nhảy route trong lượt chạy hiển thị trên màn hình (như đã ghi ở lần trước); cần chạy lại trọn bộ ở CI headless. |
| Windows Portable Build | `npx electron-builder --win portable --x64 --publish never --config.directories.output=release/workflow-redesign-01` | **PASS** | Xuất thành công vào thư mục riêng `release/workflow-redesign-01/`. |
| Smoke test Portable EXE | Chạy file Portable thật với `--user-data-dir` tạm | **PASS** | Mở cửa sổ thành công (`pid=6464`, `wrapperPid=30084`, `handle=591772`, `title="MAIN Smart Parking"`), tự dọn sạch sau kiểm tra (không chạy Setup). |
| Kiểm thử toàn bộ mutation với Backend thật & DPI `100%/150%` | — | **NOT TESTED** | Các luồng ghi mới trong đợt này mới xác minh trên backend mock; chưa thử trên màn hình DPI `150%` riêng. |
| Chữ ký số Authenticode | `Get-AuthenticodeSignature` | **NotSigned** | Chưa cấu hình chứng chỉ ký số. |

---

## 5. Artifact Portable & Checksum SHA-256

Thư mục: `D:\desktop app\parking-main-latest\desktop\release\workflow-redesign-01\`

| Tệp | Kích thước | SHA-256 | Chữ ký |
| --- | --- | --- | --- |
| `MAIN-Smart-Parking-Portable-1.0.0-x64.exe` | `113,953,674 B` | `022236045b587d003b8877e3966e6bc524c930f54fc008edee7b693b0f3ce44f` | `NotSigned` |
| `win-unpacked/MainSmartParking.exe` | `247,796,224 B` | `259a15a03ad4833d19292f4effeb7eff554086840207d1cf0218fac3f17534f1` | `NotSigned` |

---

## 6. Ảnh chụp Trước / Sau (`1366×768`)

| Trang | Trước (`before/`) | Sau (`after/`) |
| --- | --- | --- |
| 01 · Tổng quan | [01-dashboard.png](workflow-redesign-evidence/before/01-dashboard.png) | [01-dashboard.png](workflow-redesign-evidence/after/01-dashboard.png) · [Dark](workflow-redesign-evidence/after/01-dashboard-dark.png) |
| 02 · Bãi đỗ xe | [02-parking.png](workflow-redesign-evidence/before/02-parking.png) | [02-parking.png](workflow-redesign-evidence/after/02-parking.png) |
| 03 · Đặt chỗ đỗ xe | [03-bookings.png](workflow-redesign-evidence/before/03-bookings.png) | [03-bookings.png](workflow-redesign-evidence/after/03-bookings.png) · [Đang chọn chỗ](workflow-redesign-evidence/after/03-bookings-availability.png) |
| 04 · Xe vào / ra | [04-entry-exit.png](workflow-redesign-evidence/before/04-entry-exit.png) | [04-entry-exit.png](workflow-redesign-evidence/after/04-entry-exit.png) |
| 05 · Thẻ RFID | [05-cards.png](workflow-redesign-evidence/before/05-cards.png) | [05-cards.png](workflow-redesign-evidence/after/05-cards.png) |
| 06 · Người dùng | [06-users.png](workflow-redesign-evidence/before/06-users.png) | [06-users.png](workflow-redesign-evidence/after/06-users.png) |
| 07 · Thiết bị IoT | [07-devices.png](workflow-redesign-evidence/before/07-devices.png) | [07-devices.png](workflow-redesign-evidence/after/07-devices.png) · [Lọc + Chi tiết](workflow-redesign-evidence/after/07-devices-filtered-detail.png) · [Dark](workflow-redesign-evidence/after/07-devices-dark.png) |
| 08 · Giao dịch | [08-transactions.png](workflow-redesign-evidence/before/08-transactions.png) | [08-transactions.png](workflow-redesign-evidence/after/08-transactions.png) |
| 09 · Báo cáo | [09-reports.png](workflow-redesign-evidence/before/09-reports.png) | [09-reports.png](workflow-redesign-evidence/after/09-reports.png) |
| 10 · Nhật ký hệ thống | [10-logs.png](workflow-redesign-evidence/before/10-logs.png) | [10-logs.png](workflow-redesign-evidence/after/10-logs.png) |

---

## 7. Vấn đề còn tồn tại & Bước tiếp theo

1. Chưa kiểm thử trọn bộ **10 trang sau redesign** trực tiếp trên Backend Docker thật (mới xác minh qua `mockServer.ts` khớp hợp đồng thật).
2. Ba ca E2E cũ (`paused polling`, `Entry/Exit CLOSED`, `Parking Monitor reconnect`) cần chạy lại trên CI hoặc môi trường không tương tác cửa sổ để đạt xanh đồng loạt 11/11.
3. File Portable chưa ký mã số (`NotSigned`); chưa kiểm riêng Windows DPI `100%` và `150%`.
4. Toàn bộ mã nguồn giữ ở local chưa commit/push để chủ dự án duyệt.
