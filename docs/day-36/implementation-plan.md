# Day 36 · Kế Hoạch Phát Triển Ứng Dụng Mobile (MAIN Smart Parking)

## 1. Mục tiêu & Cơ sở hạ tầng
- Sử dụng trực tiếp Backend Spring Boot 3.5.16 hiện có (`/api/v1/**`, PostgreSQL Flyway V1–V5), **không tạo Backend mới**.
- Tham chiếu đặc tả đầy đủ tại [Mobile API Contract](../architecture/mobile-api-contract.md) và đánh giá sẵn sàng tại [Mobile API Readiness](../day-35.2/11-mobile-api-readiness.md).

## 2. Đề xuất Công nghệ & Kiến trúc
- **Framework**: **Expo + React Native + TypeScript** (tái sử dụng 100% mô hình TypeScript DTO, Zod validation, TanStack Query và quy ước màu sắc từ `desktop/` và `frontend/`).
- **Quản lý trạng thái & Server cache**: **TanStack Query** (HTTP polling thích ứng + WebSocket invalidation) + **Zustand** (preferences/endpoint URL).
- **Bảo mật phiên Mobile**: Cookie jar (`JSESSIONID`) lưu trong `expo-secure-store` (chỉ đọc qua adapter an toàn) + tự động gọi `GET /api/v1/auth/csrf` trước các thao tác `POST/PATCH/PUT` và rotate sau `/login`, `/logout`, `/me/password`.
- **Mạng & TLS**:
  - Android Emulator dev: `http://10.0.2.2:18300` (`COOKIE_SECURE="false"`).
  - Thiết bị thật qua LAN / Staging: HTTPS + WSS tin cậy (`18443` với dev CA đã cài trên máy test hoặc Let's Encrypt khi có domain).

## 3. Cấu trúc dự án đề xuất (`mobile/`)
```text
mobile/
├── app/                     # Expo Router (file-based navigation)
│   ├── (auth)/              # login, register
│   └── (tabs)/              # home (map & suggestion), bookings, cards, history, profile
├── src/
│   ├── api/                 # httpClient.ts (cookie + CSRF + TraceId), endpoints.ts, schemas.ts (Zod)
│   ├── realtime/            # WebSocket client (/api/v1/realtime/parking & /operations)
│   ├── state/               # authStore.ts, monitoringStore.ts
│   ├── components/          # SlotMap, BookingCard, RfidStatusBadge, NetworkBanner
│   └── utils/               # formatVnd, formatAsiaHoChiMinh, errorMessages
└── tests/                   # Jest/Vitest API contract & React Native Testing Library
```

## 4. Lộ trình thực hiện theo giai đoạn
1. **Giai đoạn 1 — Khung & Xác thực**: Khởi tạo `mobile/`, cấu hình Base URL theo môi trường (`10.0.2.2:18300` / LAN HTTPS), `login`, `register`, `logout`, `me`, `PATCH /me`, `PUT /me/password`, xử lý `401`/`403`/`429`.
2. **Giai đoạn 2 — Bản đồ bãi đỗ & Đặt chỗ**: Tích hợp `GET /parking/occupancy` (`suggestedSlot`), `GET /devices/summary`, kiểm tra chỗ trống `/parking/availability`, tạo/xác nhận/hủy booking (`/bookings/**`) và đồng bộ realtime qua WebSocket (ẩn gợi ý khi `stale: true` hoặc mất mạng).
3. **Giai đoạn 3 — Thẻ RFID, Gia hạn & Lịch sử**: Màn hình thẻ RFID (`/cards`, `/cards/{id}`), lịch sử phiên đỗ (`/parking/sessions`), xem gói & đơn gia hạn (`/renewal-packages`, `/cards/{id}/renewal-orders`, `/renewal-orders/{id}`); giữ luồng thanh toán QR / Push notification chờ hợp đồng deep-link & FCM ở Day 37+.
4. **Giai đoạn 4 — Kiểm thử & Build Android APK**: Unit/contract tests (Zod + API error mapping), đối chiếu đồng bộ 3 chiều Web ↔ Desktop ↔ Mobile trên cùng Backend `parking-ui35`, đóng gói Android `.apk` thử nghiệm (EAS / local Gradle preview).
