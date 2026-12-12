# Day 23 — Smart Parking Booking

1. Chốt chọn slot hay giữ capacity, interval [start,end), thời gian giữ chỗ, expiry và cancellation. Chốt quan hệ booking với RFID check-in và quyền theo owner/site.
2. Nếu đủ điều kiện, tạo migration mới sau V2 và package `vn.parking.booking`. Tích hợp theo transaction và idempotency, phân định lỗi 409 và retry, giữ endpoint hiện tại.
3. Bổ sung REST DTO và OpenAPI, Web customer qua `frontend/src/lib/api.ts`, Desktop ban đầu chỉ đọc bằng bridge/main API hiện có. Mobile dùng cùng hợp đồng đã version.
4. Phát invalidation sau commit; cân nhắc outbox nếu các sự kiện cần xử lý bền. Kiểm tra hủy và expiry idempotent.
5. Viết integration test PostgreSQL cho overlap, race create/cancel/check-in, owner/site isolation, startup Flyway, Web và Desktop. Ghi rõ các flow phụ thuộc vehicle/site chưa tồn tại.
