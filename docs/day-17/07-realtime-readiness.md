# Chuẩn bị realtime Day 18

Baseline cung cấp REST polling, shared occupancy cache và site đơn. Chưa có WebSocket Backend. Đề xuất WebSocket WSS ở Main, xác thực bằng session theo ADR, preload chỉ đưa domain event đã validate. Envelope theo Day 16 gồm eventId, siteId, aggregateId, aggregateVersion, occurredAt, correlationId, payload và schemaVersion. Reconnect backoff có jitter, heartbeat, resume cursor và reload REST snapshot khi gap.

| Event | Contract |
| --- | --- |
| parking.slot.updated, vehicle.checked_in/out, device.connected/disconnected, payment.completed | Day 16 đã đề xuất, giữ type/version |
| parking.session.created/completed | Đề xuất chi tiết lifecycle; thống nhất với vehicle events trước khi thêm |
| device.status.updated, gate.status.updated | Đề xuất bổ sung. Gate status phải báo nguồn cảm biến, đừng suy từ ALLOW |

Scope subscription theo session/site và quyền, dedupe eventId, lock theo version, bỏ event cũ. Invalidate đúng occupancy, sessions, devices hoặc payment query. Polling tiếp tục khi socket UNKNOWN/OFFLINE hoặc snapshot chưa đồng bộ. [Kế hoạch Day 18](../day-18/implementation-plan.md).
