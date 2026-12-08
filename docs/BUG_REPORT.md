# Day 15 — Bug Report & Resolution Log

Ngày 08-12-2026 · Nhánh: `feature/day-15-testing-and-bug-fixes`

## 1. Bảng tổng hợp lỗi phát hiện & xử lý

| Bug ID | Module | Mức độ | Trạng thái | Tóm tắt |
| --- | --- | --- | --- | --- |
| BUG-16-01 | `desktop` (`index.ts`, `native/ipc.ts`) | **P1** (Integration / IPC) | **FIXED** | `assertTrustedSender` thất bại (`Untrusted sender`) khi Electron trên Windows khởi chạy từ path ổ đĩa chữ thường (`file:///d:/...` vs `file:///D:/...`) |
| BUG-15-01 | `frontend` (`next`) | **P0** (Security) | **FIXED** | `next@16.3.8` tồn tại lỗ hổng bảo mật critical/high/moderate theo `npm audit` |
| BUG-15-02 | `desktop` (`OperationsPages.tsx`) | **P2** (UX / Export) | **FIXED** | `ReportsPage`, `TransactionsPage`, `LogsPage` chưa chờ `Promise<CsvExportResult>` và chưa hiện Toast báo lỗi/thành công |
| BUG-15-03 | `desktop` (`componentsAndPages.test.tsx`) | **P2** (Test Hygiene) | **FIXED** | Mock `AuthStore` / `LayoutContext` lệch chữ ký TypeScript hiện hành (`typecheck:web`) |

## 2. Chi tiết từng Bug

### BUG-16-01 — Lệch chữ hoa/thường ổ đĩa Windows trong Electron IPC `assertTrustedSender`
- **Severity / Priority:** High / **P1**.
- **Environment:** Windows Electron `44.12.1` khi khởi chạy với đường dẫn ổ đĩa chữ thường (`d:\desktop app\...`).
- **Steps to reproduce:** Chạy `electron.launch({ args: ['d:\\...\\out\\main\\index.js'] })`.
- **Expected result:** `window.parkingDesktop.backend.getConfig()` và mọi kênh IPC hoạt động bình thường.
- **Actual result:** `pathToFileURL` giữ `file:///d:/...` trong khi Chromium `frame.url` chuẩn hóa `file:///D:/...` → ném `Error('Untrusted sender')` và làm nút `Đăng nhập` bị khóa vĩnh viễn.
- **Root cause:** So sánh chuỗi phân biệt hoa/thường trực tiếp `frame.url.split('#')[0] !== rendererUrl`.
- **Affected files:** [ipc.ts](file:///d:/desktop%20app/Parking-web-system-with-firmware/desktop/src/main/native/ipc.ts), [index.ts](file:///d:/desktop%20app/Parking-web-system-with-firmware/desktop/src/main/index.ts), [nativeServices.test.ts](file:///d:/desktop%20app/Parking-web-system-with-firmware/desktop/tests/unit/nativeServices.test.ts).
- **Fix description:** Bổ sung helper `normalizeRendererUrl` chuẩn hóa ký tự ổ đĩa sau `file:///` trên `win32` cho cả `frame.url` và `rendererUrl`.
- **Regression verification:** Đã thêm unit test trong `nativeServices.test.ts` (**PASS**) và chạy `day16_integration.cjs` với path `d:\...` (**PASS**, 0 `pageerror`).

### BUG-15-01 — Lỗ hổng bảo mật trên Next.js `16.3.8` (`frontend/`)
- **Severity / Priority:** Critical / **P0**.
- **Environment:** `frontend/package.json` (`next@16.3.8`).
- **Steps to reproduce:** Chạy `npm audit --omit=dev` trong `frontend/`.
- **Expected result:** Không có lỗ hổng critical/high trên dependency runtime sản phẩm.
- **Actual result:** Báo 1 nhóm advisory (`critical`) gồm RCE in Image Optimization API SVG, RCE in `use cache`, Server Actions DoS, HttpOnly cookie exposure qua internal header.
- **Root cause:** Phiên bản `next@16.3.8` thuộc dải ảnh hưởng `>=16.0.0 <=16.4.4`.
- **Affected files:** `frontend/package.json`, `frontend/package-lock.json`.
- **Fix description:** Nâng cấp `next` lên `16.5.1` (`npm install next@16.5.1 --no-fund --no-audit`, không `--force`).
- **Regression verification:** `npm audit` báo `0` vulnerabilities (cả prod & dev); `npm run typecheck`, `npm run build` và `npm run test:e2e` (**4/4 PASS**) trên stack thật.

### BUG-15-02 — Thiếu phản hồi lỗi/thành công khi xuất CSV trên 3 màn vận hành
- **Severity / Priority:** Medium / **P2**.
- **Environment:** Desktop Renderer (`ReportsPage`, `TransactionsPage`, `LogsPage`).
- **Steps to reproduce:** Bấm `Xuất CSV` trên Báo cáo / Giao dịch / Nhật ký hệ thống khi Native Save Dialog trả về `{ status: 'error' }` hoặc `{ status: 'saved' }`.
- **Expected result:** Hiển thị `Toast` thông báo kết quả giống `DevicesPage`, `CardsPage`, `UsersPage` và `EntryExitPage`.
- **Actual result:** Gọi `exportRowsToCsv(...)` không `await` và bỏ qua giá trị trả về `CsvExportResult`.
- **Root cause:** `exportRowsToCsv` được nâng cấp thành async IPC ở Day 14 nhưng 3 handler cũ trong `OperationsPages.tsx` chưa cập nhật.
- **Affected files:** [OperationsPages.tsx](file:///d:/desktop%20app/Parking-web-system-with-firmware/desktop/src/renderer/src/pages/OperationsPages.tsx).
- **Fix description:** Chuyển 3 hàm export sang `async`, xử lý `result.status === 'saved' | 'error'` và render `<Toast>` tương ứng.
- **Regression verification:** `npm run typecheck`, `npm run build`, `npm run test:unit` và `npm run test:e2e:mock` đều **PASS**.

### BUG-15-03 — Lệch kiểu mock trong `componentsAndPages.test.tsx`
- **Severity / Priority:** Low / **P2**.
- **Environment:** `desktop/tests/unit/componentsAndPages.test.tsx`.
- **Expected / Actual:** Mock `AuthContext` và `LayoutContext` chứa các field cũ (`notice`, `expireSession`, `check`) không còn trong `AuthStore` / `LayoutContext`.
- **Fix description:** Cập nhật đúng type `AuthContext` và `LayoutContext` (`status: { label, tone }`, `checking`, `result`, `test`).
- **Regression verification:** `npm run test:unit` chạy `componentsAndPages.test.tsx` (**3/3 PASS**).

## 3. Hạng mục không phải bug / Ghi nhận tồn đọng không chặn
- **CRLF Prettier warnings (`49` warnings):** Xuất hiện trong `desktop/electron.vite.config.ts`, `eslint.config.mjs`, `src/renderer/src/env.d.ts` do cấu hình `core.autocrlf` Windows (`0` lỗi ESLint).
- **`electron-builder` devDependencies (`12` advisories: `11 moderate`, `1 high` tại `tar`):** Chỉ nằm trong công cụ đóng gói `devDependencies`, không nằm trong runtime `out/` (`npm audit --omit=dev` = `0`). Cần rà soát nâng cấp `electron-builder` trước Day 17 packaging.
