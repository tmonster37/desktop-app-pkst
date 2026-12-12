# WebSocket Security Audit

Stream vô hiệu hóa cache chung của một bãi, không có chủ thể hoặc command. Session cookie ở handshake, same-origin Spring, giới hạn kết nối và kích thước, policy close với inbound application message và logout. Ca thực từ chối anonymous và foreign Origin, đồng thời đóng 1008 sau logout. Có một pending send/socket, timeout 2s, sequence từ server. Ngưỡng, heartbeat và watchdog xem [Backend WS](../day-18/03-backend-websocket.md).

Chưa kiểm nhiều site/role-topic, kiểm tải số socket lớn, revoke tài khoản đang online khi chưa có REST request, TLS ingress, timeout proxy thật và force reconnect.
