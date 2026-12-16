# Day 35.2 — Mobile Development Readiness Assessment (Day 36 Gate)

## 1. Mobile Screen ↔ Backend API Coverage Matrix
All Mobile features can consume the existing Spring Boot `/api/v1/**` HTTP & WebSocket API directly without Electron IPC or a separate backend.

| Mobile Screen | Endpoint | Method | Authentication | Request / Response DTO | Status |
|---|---|---|---|---|---|
| Đăng ký | `/api/v1/auth/register` | `POST` | CSRF + Public (IP rate limit 5/900s) | Req: `{ username, password, fullName, phone? }` · Res `201`: `UserView` | **READY** |
| Đăng nhập | `/api/v1/auth/login` | `POST` | CSRF + Credentials | Req: `{ username, password }` · Res `200`: `UserView` + `Set-Cookie: JSESSIONID` | **READY** |
| Đăng xuất | `/api/v1/auth/logout` | `POST` | Cookie + CSRF | Empty body · Res `204` | **READY** |
| Khôi phục phiên & Hồ sơ | `/api/v1/me` | `GET` | Cookie (`JSESSIONID`) | Res `200`: `{ id, username, fullName, phone, role, status }` | **READY** |
| Cập nhật hồ sơ | `/api/v1/me` | `PATCH` | Cookie + CSRF | Req: `{ fullName, phone? }` · Res `200`: `UserView` | **READY** |
| Đổi mật khẩu | `/api/v1/me/password` | `PUT` | Cookie + CSRF | Req: `{ currentPassword, newPassword }` · Res `204` (invalidates session) | **READY** |
| CSRF Token | `/api/v1/auth/csrf` | `GET` | Public / Session | Res `200`: `{ token, headerName }` | **READY** |
| Bản đồ bãi & Gợi ý chỗ đỗ | `/api/v1/parking/occupancy` | `GET` | Cookie | Res `200`: `{ freeCount, occupiedCount, unknownCount, stale, updatedAt, suggestedSlot, slots[] }` | **READY** |
| Trạng thái thiết bị | `/api/v1/devices/summary` | `GET` | Cookie | Res `200`: `{ deviceCode, status, lastHeartbeatAt }` | **READY** |
| Kiểm tra chỗ trống đặt trước | `/api/v1/parking/availability` | `GET` | Cookie | Query: `lot=MAIN&startAt&endAt` · Res `200`: `Array<{ id, code, available }>` | **READY** |
| Tạo đặt chỗ | `/api/v1/bookings` | `POST` | Cookie + CSRF | Req: `{ slotId, vehicleType, startAt, endAt, requestKey }` · Res `201`: `Booking` | **READY** |
| Xác nhận / Hủy đặt chỗ | `/api/v1/bookings/{id}/confirm`, `/cancel` | `POST` | Cookie + CSRF | Res `200`: `Booking` | **READY** |
| Danh sách đặt chỗ của tôi | `/api/v1/bookings/me` | `GET` | Cookie | Query: `page,size` · Res `200`: `{ items: Booking[], page, size }` | **READY** |
| Thẻ RFID của tôi & Chi tiết | `/api/v1/cards`, `/api/v1/cards/{id}` | `GET` | Cookie | Query: `page,size,search,effectiveStatus` · Res `200`: Page / Card details | **READY** |
| Gói gia hạn & Tạo đơn | `/api/v1/renewal-packages`, `/api/v1/cards/{id}/renewal-orders` | `GET` / `POST` | Cookie (+ `Idempotency-Key` + CSRF) | Res `200` / `201\|202` | **READY** |
| Thanh toán đơn & Lịch sử | `/api/v1/renewal-orders`, `/api/v1/renewal-orders/{id}` | `GET` | Cookie | Query: `page,size,cardId,status` · Res `200` | **READY** |
| Mô phỏng thanh toán (Dev/Test) | `/api/v1/renewal-orders/{id}/simulate-payment` | `POST` | Cookie + CSRF (`dev` profile) | Req: `{ scenario }` | **READY (DEV/MOCK ONLY)** |
| Lịch sử & Phiên đỗ hiện tại | `/api/v1/parking/sessions` | `GET` | Cookie | Query: `page,size,status,cardId,from,to` | **READY** |
| Realtime WebSocket | `/api/v1/realtime/parking`, `/api/v1/realtime/operations` | `WS`/`WSS` | Cookie (`JSESSIONID`) | JSON frames: `heartbeat`, `parking.slot.updated`, `operations.changed` | **READY (Check Origin!)** |
| Quản lý biển số / xe riêng | — | — | — | Chưa có bảng `vehicles` trên Backend (chỉ có `vehicleType`) | **MISSING (Scope mới nếu cần)** |
| Mobile Push Notification (FCM) | — | — | — | Chưa có endpoint đăng ký device token | **MISSING (Day 37+)** |

## 2. Mobile Networking & Auth Audit Findings
- **Zero Electron Dependency**: 100% of APIs are standard JSON/HTTP + Cookie session + CSRF (`X-CSRF-TOKEN`).
- **Ownership Isolation Verified**: Backend `QueryService` enforces `ownerId = actor.id()` and `ownerIdSnapshot = actor.id()` on `/cards`, `/renewal-orders`, `/parking/sessions`, and `BookingService` restricts `/bookings/me`, `/confirm`, `/cancel` to `actor.id()` (`403`/`404` for other users).
- **Important Mobile Integration Notes**:
  1. **Native Cookie + CSRF handling**: React Native / Expo HTTP client must store `JSESSIONID` securely and include `X-CSRF-TOKEN` from `GET /api/v1/auth/csrf` on every `POST`/`PATCH`/`PUT`. Note `PUT /me/password` invalidates the server session.
  2. **Android Emulator Loopback & TLS**: Android Emulator accesses host `127.0.0.1` via `10.0.2.2` (`http://10.0.2.2:18300` in dev because `COOKIE_SECURE="false"` on `desktop.yaml`/`dev`, or trusted HTTPS CA for `18443`).
  3. **WebSocket `Origin` header**: Native RN `WebSocket` can omit browser `Origin` or must match `parking.public-url`; do NOT send a mismatched `Origin` header from Mobile.
  4. **Conclusion**: **READY FOR DAY 36 MOBILE DEVELOPMENT** (Core auth, occupancy, booking, RFID, payment history, and session history contracts are stable).
