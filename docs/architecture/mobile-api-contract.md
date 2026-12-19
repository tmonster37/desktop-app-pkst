# Mobile API Contract — MAIN Smart Parking (`/api/v1`)

> API contract for mobile clients, backed by `vn.parking` Spring Boot 3.5.16. The Day 36 [Next.js PWA](../MOBILE_PWA.md) uses relative `/api/v1` requests through the Web origin. Direct backend URLs below are reference values for API testing.

## 1. Base URLs by Environment
| Environment | HTTP/HTTPS Base URL | WebSocket Base URL | Notes |
|---|---|---|---|
| Local Dev (Android Emulator → `desktop.yaml`) | `http://10.0.2.2:18300` | `ws://10.0.2.2:18300` | `COOKIE_SECURE="false"`, no self-signed CA issue |
| Local Dev (Physical Phone over LAN HTTPS proxy) | `https://<LAN-IP>:18443` | `wss://<LAN-IP>:18443` | Requires trusting dev CA on test device |
| Staging / Production | `https://<domain>` | `wss://<domain>` | Strict HTTPS + `COOKIE_SECURE="true"` |

## 2. Authentication, Session & CSRF Protocol
- **Session mechanism**: Spring `HttpSession` via `JSESSIONID` cookie. No JWT bearer endpoint currently exists (do not invent `/auth/refresh` — re-call `GET /api/v1/me` on app resume; `401 AUTH_REQUIRED` redirects to Login).
- **CSRF flow**:
  1. Call `GET /api/v1/auth/csrf` → `{ token: string, headerName: "X-CSRF-TOKEN" }`.
  2. On every `POST`, `PATCH`, `PUT` request, send header `[headerName]: token` along with the session cookie jar.
  3. After `POST /api/v1/auth/login` or `POST /api/v1/auth/logout`, fetch a fresh CSRF token because Spring rotates the session ID (`req.changeSessionId()`).
  4. `PUT /api/v1/me/password` invalidates the active session (`204 No Content`) — clear client cache and prompt re-login.

## 3. Standard Error Contract (`Errors.java`)
All `4xx`/`5xx` API errors return JSON with `X-Trace-Id` response header:
```json
{
  "code": "CONFLICT | INVALID_CREDENTIALS | AUTH_REQUIRED | FORBIDDEN | REGISTRATION_RATE_LIMITED | LOGIN_RATE_LIMITED | SESSION_INVALID | BODY_TOO_LARGE | ...",
  "message": "Thông báo tiếng Việt cho người dùng",
  "traceId": "uuid"
}
```
HTTP Status Semantics: `400` validation error · `401` unauthenticated/invalid login · `403` missing role or invalid CSRF (`CSRF_INVALID`) · `404` resource not found or not owned · `409` concurrency/slot/booking conflict · `429` rate limit (`Retry-After` seconds header).

## 4. Pagination, Dates & Currency Conventions
- **Pagination**: `page` (`0`-based integer, max `1000000`), `size` (`1..100`, default `20`). List responses wrap rows in `{ items: T[], ... }`.
- **Timestamps**: All request & response instants use ISO-8601 UTC (`Instant`, e.g., `2026-12-16T09:15:00Z`). Format UI display in timezone `Asia/Ho_Chi_Minh`.
- **Currency**: Integer string / bigint in **VND** (`priceVnd`, `amountVnd`, e.g. `"30000"`). Zero decimal places.

## 5. Endpoint Quick Reference (Customer / Driver Scope)
- **Auth & Profile**:
  - `POST /api/v1/auth/register` (`{ username, password, fullName, phone }`) → `201`
  - `POST /api/v1/auth/login` (`{ username, password }`) → `200`
  - `POST /api/v1/auth/logout` → `204`
  - `GET /api/v1/me`, `PATCH /api/v1/me` (`{ fullName, phone }`), `PUT /api/v1/me/password` (`{ currentPassword, newPassword }`)
- **Parking & Availability**:
  - `GET /api/v1/parking/occupancy` → `{ freeCount, occupiedCount, unknownCount, stale, updatedAt, suggestedSlot, slots }`
  - `GET /api/v1/parking/availability?lot=MAIN&startAt=<ISO>&endAt=<ISO>` → `Slot[]` (`startAt` must be strictly in the future and `< endAt`)
  - `GET /api/v1/devices/summary`
- **Bookings**:
  - `GET /api/v1/bookings/me?page=0&size=20`
  - `POST /api/v1/bookings` (`{ slotId, vehicleType: "CAR"|"MOTORCYCLE", startAt, endAt, requestKey }`) → `201` (`409` on overlap)
  - `POST /api/v1/bookings/{id}/confirm` (`{}`) → `200`
  - `POST /api/v1/bookings/{id}/cancel` (`{}`) → `200`
- **RFID Cards, Orders & Sessions**:
  - `GET /api/v1/cards?page=0&size=20`, `GET /api/v1/cards/{id}`
  - `GET /api/v1/renewal-packages`
  - `POST /api/v1/cards/{id}/renewal-orders` (header `Idempotency-Key: <UUID>`, body `{ packageId }`) → `201` / `202` / `200`
  - `GET /api/v1/renewal-orders?page=0&size=20`, `GET /api/v1/renewal-orders/{id}`
  - `GET /api/v1/parking/sessions?page=0&size=20`
- **WebSocket Subscriptions**:
  - Connect `WS /api/v1/realtime/parking` or `WS /api/v1/realtime/operations` with valid `JSESSIONID` cookie; do NOT forge browser `Origin` outside `PUBLIC_URL`.
