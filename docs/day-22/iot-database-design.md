# IoT — PARTIAL

Device, device_boots, access_events và parking_slots hiện lưu identity code, firmware, last seen, sequence và trạng thái latest. Đề xuất device identity per-device, liên kết site/zone, định danh event để idempotency, command + acknowledgment và alerts. Giữ latest state riêng với lịch sử. Xác định retention theo event type; chỉ partition telemetry sau khi đo tốc độ ghi và kích thước. Không lưu credential thô trong log.
