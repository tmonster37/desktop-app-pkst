# Day 35.2 — Feature Matrix (Backend ↔ Desktop ↔ Web)

| Feature | Backend Endpoint(s) | Desktop Support | Web Support | Auth / Role | Status |
|---|---|---|---|---|---|
| Register | `POST /api/v1/auth/register` | `RegisterPage.tsx` (`/register`) | `/register` | Public (rate-limited) | `IMPLEMENTED` |
| Login / Logout / CSRF | `GET /auth/csrf`, `POST /auth/login`, `POST /auth/logout` | `LoginPage.tsx`, Main IPC | `/login`, `api.ts` | Public / Session | `IMPLEMENTED` |
| Current User & Profile | `GET /me`, `PATCH /me` | `SettingsPage.tsx` (Account tab) | `/profile` | `USER`, `ADMIN` | `IMPLEMENTED` |
| Change Password | `PUT /me/password` | `SettingsPage.tsx` (Account tab) | `/profile` | `USER`, `ADMIN` | `IMPLEMENTED` |
| Dashboard KPIs & Charts | `GET /parking/occupancy`, `/cards`, `/parking/sessions`, `/devices/summary` | `DashboardPage.tsx` | `/dashboard` | `USER`, `ADMIN` | `IMPLEMENTED` |
| Parking Monitor & Suggestion | `GET /parking/occupancy`, `GET /devices/summary`, `WS /realtime/parking` | `ParkingPage.tsx` | `/parking` | `USER`, `ADMIN` | `IMPLEMENTED` |
| **User Bookings (Availability, Reserve, Confirm, Cancel, List)** | `GET /parking/availability`, `GET /bookings/me`, `POST /bookings`, `POST /bookings/{id}/confirm`, `POST /bookings/{id}/cancel` | **`BookingsPage.tsx` (`/bookings`)** | **`Bookings.tsx` (`/bookings`)** | `USER`, `ADMIN` | `IMPLEMENTED` |
| Admin Booking Overview | `GET /admin/bookings` | `CloseoutPanels.tsx` (`BookingConsole`) | `/admin/bookings` | `ADMIN` | `IMPLEMENTED` |
| Parking Sessions & Corrections | `GET /parking/sessions`, `POST /admin/parking/sessions/{id}/corrections` | `EntryExitPage` (`ManagementPages.tsx`) | `/history`, `/admin/sessions` | Owner (`GET`) / `ADMIN` (Correction) | `IMPLEMENTED` |
| RFID Cards & Status Management | `GET /cards`, `GET /cards/{id}`, `POST /admin/cards`, `PATCH /admin/cards/{id}/status` | `RfidPage` (`ManagementPages.tsx`) | `/cards`, `/admin/cards` | Owner (`GET`) / `ADMIN` (Write) | `IMPLEMENTED` |
| Card Renewal Orders & Simulate Payment | `GET /renewal-packages`, `POST /cards/{id}/renewal-orders`, `GET /renewal-orders`, `POST /renewal-orders/{id}/simulate-payment`, `POST /admin/dev/renewal-orders/{id}/simulate-payment` | `OrderPaymentPanel.tsx` (QR + link + polling) | `/cards/:id`, `/payments/:id` | Owner / `ADMIN` | `IMPLEMENTED` |
| Payment Reconciliation & Receipts | `POST /renewal-orders/{id}/reconcile`, `GET /admin/payment-receipts` | `TransactionsPage` (`OperationsPages.tsx`) + `OrderPaymentPanel.tsx` | `/admin/payments` | Owner / `ADMIN` (Late reconcile) | `IMPLEMENTED` |
| Fee Assessment & Cash Collection | `POST/GET /admin/parking/sessions/{id}/fee`, `POST /admin/parking/sessions/{id}/cash`, `GET /admin/reports/parking` | `CloseoutPanels.tsx` (`CashConsole` in `ReportsPage`) | `ParkingFinance.tsx` (`/admin/reports`) | `ADMIN` | `IMPLEMENTED` |
| User Management | `GET/POST /admin/users`, `PATCH /admin/users/{id}` | `UsersPage` (`ManagementPages.tsx`) | `/admin/users` | `ADMIN` | `IMPLEMENTED` |
| IoT Devices & Access Scans | `GET /devices/summary`, `GET /admin/devices`, `GET /admin/access-events` | `DevicesPage`, `EntryExitPage` (Scans tab) | `/admin/devices`, `/admin/scans` | `USER` (summary) / `ADMIN` | `IMPLEMENTED` |
| System Audit Logs | `GET /admin/audit-logs` | `LogsPage` (`OperationsPages.tsx`) | `/admin/audit` | `ADMIN` | `IMPLEMENTED` |
| Device Telemetry & Gate Passage | `POST /device/heartbeats`, `/device/access-events`, `/device/booking-entry-intents`, `/device/booking-entry-passages` | Read via Dashboard/Parking/Sessions | Read via Dashboard/Parking/Sessions | Device ID + Key | `IMPLEMENTED` |
| Standalone Vehicle / Plate CRUD | — (Only `vehicleType: CAR\|MOTORCYCLE` on Bookings/Tariffs) | Vehicle type selector in Booking & Cash fee console | Vehicle type selector in Booking & Finance | `USER`, `ADMIN` | `PARTIAL` (Backend scope) |
