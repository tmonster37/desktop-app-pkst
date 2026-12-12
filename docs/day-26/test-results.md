# Kết quả Day 26

- TCP WebSocket operations: hai phiên cùng owner nhận booking.created và booking.cancelled theo thứ tự; REST đọc được snapshot sau event. Phiên người ngoài không nhận event booking và REST trả 404. Anonymous bị từ chối. Logout đóng socket.
- Listener sau transaction: event commit tới listener; rollback không tới.
- EXE Desktop 1.0.0: giữ luồng slot realtime contract v1. Từ chối Origin ngoài, yêu cầu session và đóng khi logout như trước.
- Fixture Desktop: 9/9 gồm dedup request, pause/stale, REST fallback và reconnect. Cú pháp Nginx qua kiểm tra container riêng.
- Chưa chạy WSS qua nginx giữa hai máy, chưa thử replay hoặc cross-site. Payment, session, gate và guidance chưa có E2E riêng trên cả Web lẫn Desktop.

[Xem lệnh và exit code](../day-25/test-results.md).
