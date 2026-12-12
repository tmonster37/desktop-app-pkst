# Kết quả tải REST

`py -3 scripts/benchmark-occupancy.py` trên stack loopback cô lập. 820 request đo, 0 lỗi. Thời gian tính bằng ms.

| Worker | Request | Trung bình | p50 | p95 | p99 | Request/s |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | 20 | 19,40 | 12,98 | 36,21 | 37,08 | 44,6 |
| 5 | 100 | 13,65 | 11,79 | 29,49 | 34,41 | 359,6 |
| 10 | 200 | 15,03 | 13,42 | 26,91 | 37,70 | 619,3 |
| 25 | 500 | 25,30 | 23,86 | 42,00 | 55,45 | 875,9 |

20 mẫu ở tier 1 khiến p99 gần max, giữ số chỉ để mô tả lượt chạy. HTTP read dùng chung phiên. Không so sánh các tier như cải thiện trước/sau. Không có số đo tải 50, soak, CPU, RAM, thời gian khởi động, WS latency hoặc server failover. [Tối ưu bundle](07-performance-optimization.md).
