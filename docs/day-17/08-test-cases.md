# Ca kiểm thử Day 17

| Nhóm | Ca và bằng chứng |
| --- | --- |
| API transport | URL/redirect, 400/401/403/404/409/429/500/502/503/504, timeout/abort/socket, JSON/schema/204, retry |
| Auth | Sai password, login/admin, restore cùng process, USER 403 ở Backend và route UI, logout, mất cookie/401 hết phiên |
| Cache | Occupancy dedupe Desktop mock E2E, management page dedupe và đổi account bằng Vitest, invalidation CRUD trong Backend thật |
| Business | User Create/Update, RFID assign/disable/enable, Dashboard/Reports/Transactions/Devices read, Online/mock distinction, Backend transaction tests |
| Network | Electron fixture mất backend và hồi phục; mất xác nhận mutation phân loại trước khi gửi lại |
| Security | Electron thật kiểm no require, no raw IPC và session cookie không thấy trong document |
| Web | Đăng ký/đăng nhập, RFID, mock pay, sessions/audit, device auth, pre-hydration và 10 sensor snapshot transitions |
| Chờ | Vehicle CRUD, physical gate, MQTT/WSS, payOS live, offline write replay, installer và process restart riêng |

[Kết quả thực tế](09-test-results.md) phân loại PASS/FAIL/BLOCKED/NOT TESTED. Test mutations dùng dữ liệu test cô lập.

Ca đồng bộ liên client: Desktop khóa RFID, proxy Web dùng phiên khác đọc trạng thái BLOCKED theo UID. PASS khi đặt PARKING_TEST_WEB_URL.
