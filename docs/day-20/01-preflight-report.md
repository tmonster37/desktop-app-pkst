# Kiểm tra trước Day 20

Nhánh `feature/day-20-desktop-release` tại `81d63a6`, sao chép 81 đường dẫn đang làm từ worktree Day 19 vào checkout riêng. Day 17 và các worktree Day 18/19 giữ nguyên. Day 19 vẫn PARTIALLY COMPLETED, với advisory High trong tooling đóng gói và thiếu kiểm nghiệm WSS production. Day 18 đã có WebSocket occupancy một bãi trên Spring Boot/PostgreSQL loopback; Web tiếp tục REST polling. Xem [nghiệm thu Day 19](../day-19/13-acceptance-report.md), [báo cáo Day 18](../day-18/day-18-summary.md) và [kế hoạch hiện tại](implementation-plan.md).

Giữ product name MAIN Smart Parking, appId vn.parking.desktop, version 1.0.0 và các icon hiện có để tránh thay đổi đường dữ liệu ứng dụng. Day 20 kiểm nội bộ trên Windows x64. Production, ký số, quyền phân phối và máy Windows sạch cần nghiệm thu riêng.
