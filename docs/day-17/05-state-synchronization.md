# Cache và đồng bộ

Dashboard, Parking Monitor, Reports và native monitoring lấy cùng occupancy key chứa origin và account. Stale time bám freshness backend và polling interval. Shared `useManagementPage` dùng key `['management', resource, query, account]` để đồng nhất phân trang và giữ kết quả từng tài khoản. Cùng key đồng thời hợp nhất request, key khác chọn đúng filter/account. Prefix resource giữ tương thích với mutation invalidation. Kết quả cũ bị abort/bỏ qua khi request hoặc session generation thay đổi.

Phiên correction invalidate sessions/cards/API đọc. RFID cập nhật cards và dashboard. Ghi user refresh users. Payment refresh orders, receipts, cards và chỉ số liên quan. Khi trạng thái ghi chưa xác định, ưu tiên đọc lại danh sách thay vì retry hoặc ghi trạng thái giả. 401/logout hủy và bỏ cache nghiệp vụ, giữ config/probe. Không thêm offline write queue. [Ca cache](08-test-cases.md).

Kiểm thử liên client xác minh thay đổi do Desktop ghi được đọc qua proxy Web trên cùng Backend. Ca dùng phiên HTTP riêng và đối chiếu UID/trạng thái BLOCKED từ server.
