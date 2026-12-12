# Baseline hiệu năng

Day 18 trước tối ưu có entry JavaScript renderer 2.215.684 byte, một bundle JavaScript eager. Đếm byte theo entry trong out/renderer/index.html và tổng JS assets, raw on disk. Startup wall-clock, time-to-dashboard, CPU, memory và WS p95 chưa đo.

Read benchmark dùng Python chuẩn, endpoint chỉ đọc /api/v1/parking/occupancy, localhost 23816, Backend cùng baseline và PostgreSQL nhúng riêng. 10 warm-up, 20 request mỗi worker ở {1, 5, 10, 25}, tất cả dùng cùng phiên ADMIN. [Số đo](09-performance-test-results.md).
