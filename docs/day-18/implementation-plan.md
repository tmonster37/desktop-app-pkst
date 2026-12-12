# Day 18 — Realtime Parking Monitor

1. Ngay bây giờ, kiểm polling trên Dashboard/Monitor/Reports, dùng chung occupancy key, verify request count, lastUpdatedAt, UNKNOWN, retry, backoff, offline/reconnect. Chạm `desktop/src/renderer/src/api/useParkingOccupancy.ts`, `pollingPolicy.ts` và fixture hiện có nếu phát hiện lỗi.
2. Chốt với Backend envelope Day 16, phân quyền theo site/auth, handshake, subscription, heartbeat, replay cursor và snapshot version. Định nghĩa schema test, duplicate, gap và reorder. Backend WebSocket chưa có ở baseline.
3. Khi Backend có endpoint staging, thêm listener Main WSS, typed event qua preload, scope theo app session, abort/close khi logout. Renderer điều phối query cache occupancy/sessions/devices và chỉ số dashboard qua event version. Device status gắn lifecycle và độ mới heartbeat.
4. Tự reconnect bằng exponential backoff với jitter. Giữ polling fallback trong thời gian reconnect/reauth và khi có gap. Khi socket phục hồi, đồng bộ snapshot trước khi dừng polling thường xuyên.
5. E2E dự kiến kiểm Web/Desktop snapshot đồng nhất, duplicate/out-of-order, mất mạng, DNS/TLS, session hết hạn, đổi USER/ADMIN, device disconnect, fallback và reconnect. Các thao tác barrier chỉ quan sát. Nghiệm thu khi scoped event có evidence Backend thật, stale/UNKNOWN đúng, retry có giới hạn và không có cache chéo tài khoản.

## Triển khai REST polling

Parking Monitor, Dashboard và Reports vẫn dùng cùng cache occupancy theo origin/tài khoản. Chu kỳ poll và staleTime của TanStack Query điều phối lần fetch. Snapshot có đồng hồ hết hạn riêng dựa trên tuổi báo cáo tại Backend và thời gian Desktop giữ mẫu. Mẫu quá hạn hoặc snapshot còn lại sau lỗi đọc được hiển thị UNKNOWN. Timestamp và trạng thái lần báo cuối vẫn xem được. Lỗi 401/403 không tiếp tục poll theo chính sách hiện hành. Khi Backend trả về snapshot mới, poll hồi phục theo backoff hiện có, kể cả khi không bấm Làm mới.

Backend chưa gửi TTL cấu hình trong occupancy DTO. Hạn Desktop khi giữ snapshot dùng ngưỡng mặc định 15 giây đang có trong code. Giá trị stale từ Backend được áp dụng ngay khi nhận phản hồi. Nếu triển khai với TTL Backend khác mặc định, cần thống nhất contract freshness trước khi xem hạn Desktop là hạn chính xác khi pause hoặc mất phản hồi.

## Blocker lúc hoàn tất bản polling ban đầu

**BLOCKED.** Backend hiện có REST occupancy, sessions và devices. Chưa có WebSocket endpoint hoặc hợp đồng handshake, scope quyền/site, heartbeat và snapshot version/cursor. Việc xác minh WSS, event deduplication và reconnect socket cần Backend triển khai các điều kiện này. Không bật transport giả. Day 18 dùng REST polling để cập nhật gần realtime.

## Kết quả kiểm thử

| Kiểm tra | Kết quả |
| --- | --- |
| Hồi quy trên baseline Day 17 | FAIL đúng kỳ vọng. UI báo UNKNOWN sau ~3,5 giây và badge ưu tiên restored khi snapshot stale. |
| npm.cmd run lint -- --quiet | PASS, exit 0 |
| npm.cmd run test:unit | PASS, 32/32, exit 0. Có ca backoff, 401/403 và ưu tiên stale khi vừa phục hồi. |
| npm.cmd run test:api | PASS, 11/11, exit 0 |
| npm.cmd run build | PASS, typecheck và main/preload/renderer, exit 0 |
| npm.cmd run test:e2e:mock -- --output test-results/day18 --reporter list | PASS, 9/9, exit 0. Dùng chung query occupancy trong lượt chuyển màn. Pause không poll, mẫu còn mới sau 3,5 giây rồi chuyển UNKNOWN khi hết tuổi. Poll nhận thay đổi vị trí và tự phục hồi sau HTTP 503. |
| npm.cmd run test:e2e:integration -- --output test-results/day18-real --reporter list | PASS, 1/1, exit 0. Health 200 UP trên Backend/DB cô lập; Electron kiểm 11 màn, CRUD, RBAC và phiên. Backend build cùng baseline, PostgreSQL test riêng trong checkout Day 18. |
| WebSocket, outage vật lý | BLOCKED cho WebSocket; chưa test thiết bị/cảm biến vật lý. |

Day 18 dùng worktree riêng từ 81d63a6 và bản sao 28 file thay đổi Day 17. Nội dung Day 17 ở worktree gốc giữ nguyên.

## Bản mở rộng WebSocket

Xem [kết luận mới](day-18-summary.md) và [kết quả tích hợp](09-test-results.md).
