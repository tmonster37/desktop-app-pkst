# Bug triage

| ID | Mức | Hiện tượng, nguyên nhân và sửa | Xác minh |
| --- | --- | --- | --- |
| D18-01 | P1 | Snapshot hiển thị UNKNOWN sớm do dùng staleTime cache như tuổi sensor; tách mốc telemetry | Đã qua fixture pause và expiry |
| D18-02 | P2 | Ca real E2E gọi Response.ok() nhầm giữa Fetch và APIResponse, sau đó đợi 401 theo cadence polling cũ; dùng Response.ok và manual read để kích hoạt 401 | Real E2E Day 18 2/2 |
| D19-01 | P2 | Các route nghiệp vụ nặng import eager từ root; lazy theo nhóm và fallback trong shell | Byte initial JS giảm 56,7% |
| D19-02 | P2 | Quyền browser mặc định chưa có policy ở renderer; allowlist clipboard write và tắt DevTools packaged | Lint/build và test geolocation fixture |
| D19-03 | P1 trước release | Advisory High trong tar tooling đóng gói | OPEN, chưa chạy installer. |

Chưa xác nhận P0 qua phạm vi test. Multi-site, Web realtime, thiết bị và invoicing chưa dùng để chấm release.
