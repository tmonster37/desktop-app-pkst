# Day 15 — Security Audit Report

Ngày 08-12-2026 · Nhánh: `feature/day-15-testing-and-bug-fixes`

## 1. Dependency Vulnerability Audit (`npm audit`)

| Module | Lệnh | Kết quả ban đầu | Sau xử lý Day 15 | Chi tiết |
| --- | --- | --- | --- | --- |
| `frontend` (runtime) | `npm audit --omit=dev` | 1 group (**critical**) | **0 vulnerabilities** | Đã nâng `next` từ `16.3.8` → `16.5.1` (`BUG-15-01`) |
| `frontend` (toàn bộ) | `npm audit` | 1 group (**critical**) | **0 vulnerabilities** | Sạch trên cả prod & dev |
| `desktop` (runtime) | `npm audit --omit=dev` | **0 vulnerabilities** | **0 vulnerabilities** | Không có lỗ hổng runtime |
| `desktop` (toàn bộ) | `npm audit` | 12 (`11 mod`, `1 high`) | 12 (`11 mod`, `1 high`) | 100% nằm trong `devDependencies` (`electron-builder` / `tar`) |

## 2. Cấu hình Bảo mật Electron ([index.ts](../desktop/src/main/index.ts), [preload/index.ts](../desktop/src/preload/index.ts), [index.html](../desktop/src/renderer/index.html))

- **BrowserWindow:** `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`.
- **Navigation / Popup Guards:** `setWindowOpenHandler(() => ({ action: 'deny' }))`, chặn `will-navigate` và `will-redirect`.
- **Content Security Policy ([index.html](../desktop/src/renderer/index.html)):** `default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; frame-src 'none'; object-src 'none'; base-uri 'none'`.
- **IPC Validation ([api/ipc.ts](../desktop/src/main/api/ipc.ts), [native/ipc.ts](../desktop/src/main/native/ipc.ts)):** Mọi handler đều gọi `assertTrustedSender` (kiểm tra `mainFrame` và `rendererUrl`) và kiểm tra payload bằng `zod` (`z.strictObject`); không expose `ipcRenderer` thô hay ghi file tùy ý không qua `dialog.showSaveDialog`.
- **Application Logging & CSV Formula Injection:** `redactLogText` ẩn `password`, `token`, `cookie`, `secret`, `JSESSIONID`, `Bearer`; `escapeCsvCell` thêm dấu `'` trước ký tự đầu `=`, `+`, `-`, `@`, `\t`, `\r` (đã test bằng unit test).

## 3. Quét mã nguồn tĩnh & Kiểm tra Backend Auth/RBAC

- **Static Pattern Scan (`desktop/src` & `frontend/src`):** Không có `eval(`, `innerHTML`, `rejectUnauthorized: false`, `webSecurity: false`, `nodeIntegration: true`, `contextIsolation: false` hoặc `sandbox: false`. Phát hiện duy nhất `dangerouslySetInnerHTML` trong [frontend/src/app/layout.tsx](../frontend/src/app/layout.tsx#L26) dùng để nhúng `themeInitScript` hằng số chống FOUC (không nhận input từ người dùng).
- **Live Backend Enforcement (`http://localhost:3000`):**
  - `GET /api/v1/admin/users` không session → **`HTTP 401`**.
  - `POST /api/v1/auth/login` sai mật khẩu (có CSRF hợp lệ) → **`HTTP 401`**.
  - `POST /api/v1/cards` thiếu `X-CSRF-TOKEN` → **`HTTP 403`**.
  - `POST /api/v1/admin/cards` payload không hợp lệ → **`HTTP 400`**.
  - `PATCH /api/v1/admin/cards/{id}` không tồn tại → **`HTTP 404`**.
  - `frontend/tests/parking.spec.ts` xác nhận thêm API thiết bị từ chối cookie-only (`401`) và user `USER` bị từ chối route `/admin/users`.

## 4. Kết luận Security

- **0 Security Blocker P0/P1** còn tồn tại trên runtime Desktop, Frontend và Backend.
- **Không** chạy `npm audit fix --force`, không làm yếu Spring Security hoặc Electron sandbox.
