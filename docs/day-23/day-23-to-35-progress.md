# Tiến độ Day 23–35

| Milestone | Trạng thái | Mốc kiểm chứng hoặc phần còn lại |
|---|---|---|
| 23 · Booking | PARTIALLY COMPLETED | V3, API và Web. Chưa nối RFID check-in, Desktop và realtime |
| 24 · Check-in/out | PARTIALLY COMPLETED | Hồi quy RFID đồng thời. Chưa có passage, booking check-in và slot assignment |
| 25 · Pricing, Payment, Reporting | PARTIALLY COMPLETED | [Phí phiên, tiền mặt và báo cáo](../day-25/day-25-summary.md) |
| 26 · Realtime | PARTIALLY COMPLETED | [Operations WebSocket, tương thích Desktop v1](../day-26/day-26-summary.md) |
| 27 · MQTT | [PARTIAL](../day-35/acceptance.md) | Broker local, credential per-device, ACL và luồng ACK |
| 28 · Server | [PARTIAL](../day-35/acceptance.md) | Compose staging local và test cấu hình; VPS/domain/chứng chỉ cần quyền |
| 29 · Hardware audit | [PARTIAL](../day-35/acceptance.md) | So mã nguồn, wiring và bản simulator |
| 30 · Modular firmware | [PARTIAL](../day-35/acceptance.md) | Giữ pin và contract trước khi tách module |
| 31 · Wi-Fi/MQTT ESP32 | [PARTIAL](../day-35/acceptance.md) | TLS, reconnect, cấu hình secret riêng |
| 32 · RFID/sensor/barrier | [PARTIAL](../day-35/acceptance.md) | Simulate, xác nhận passage và fail-safe trước thiết bị thật |
| 33 · Heartbeat/recovery | [PARTIAL](../day-35/acceptance.md) | Kiểm stale, reboot, retry và resync |
| 34 · Guidance | [PARTIAL](../day-35/acceptance.md) | Hướng dẫn theo dữ liệu đã xác nhận |
| 35 · System E2E | [PARTIAL](../day-35/acceptance.md) | Xác minh các luồng đầy đủ, bao gồm thiết bị và mạng |

Xem [kết quả mới nhất Day 27–35](../day-35/acceptance.md). Day 36 Mobile chưa bắt đầu. Giữ API session/role và Booking version hiện có; chờ chốt authentication dành cho Mobile trước khi triển khai lưu credential, refresh và thông báo. Không tính phần mô tả kế hoạch là nghiệm thu.

## File mới và chỉnh sửa so với Day 22

- Tạo hoặc chỉnh sửa `backend/src/main/java/vn/parking/booking/BookingController.java`
- Tạo hoặc chỉnh sửa `backend/src/main/java/vn/parking/booking/BookingService.java`
- Tạo hoặc chỉnh sửa `backend/src/main/resources/db/migration/V3__parking_reservations.sql`
- Tạo hoặc chỉnh sửa `backend/src/test/java/vn/parking/IntegrationTest.java`
- Tạo hoặc chỉnh sửa `docs/DECISIONS.md`
- Tạo hoặc chỉnh sửa `docs/PROJECT_STATUS.md`
- Tạo hoặc chỉnh sửa `docs/dashboard-desktop.png`
- Tạo hoặc chỉnh sửa `docs/dashboard-mobile.png`
- Tạo hoặc chỉnh sửa `docs/day-23/acceptance-report.md`
- Tạo hoặc chỉnh sửa `docs/day-23/booking-api-contract.md`
- Tạo hoặc chỉnh sửa `docs/day-23/booking-architecture.md`
- Tạo hoặc chỉnh sửa `docs/day-23/day-23-summary.md`
- Tạo hoặc chỉnh sửa `docs/day-23/day-23-to-35-progress.md`
- Tạo hoặc chỉnh sửa `docs/day-23/preflight-report.md`
- Tạo hoặc chỉnh sửa `docs/day-23/test-results.md`
- Tạo hoặc chỉnh sửa `docs/day-24/acceptance-report.md`
- Tạo hoặc chỉnh sửa `docs/day-24/check-in-sequence.md`
- Tạo hoặc chỉnh sửa `docs/day-24/check-out-sequence.md`
- Tạo hoặc chỉnh sửa `docs/day-24/day-24-summary.md`
- Tạo hoặc chỉnh sửa `docs/day-24/operator-console.md`
- Tạo hoặc chỉnh sửa `docs/day-24/parking-session-architecture.md`
- Tạo hoặc chỉnh sửa `docs/day-24/test-results.md`
- Tạo hoặc chỉnh sửa `frontend/src/components/ParkingApp.tsx`
- Tạo hoặc chỉnh sửa `frontend/src/components/screens/Bookings.tsx`
- Tạo hoặc chỉnh sửa `frontend/tests/parking.spec.ts`
