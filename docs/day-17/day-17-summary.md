# Day 17 — Bàn giao

Day 17 củng cố Desktop REST integration từ baseline `81d63a6`. HTTP gateway errors được chuẩn hóa, kết quả write thiếu xác nhận có hướng dẫn đối soát. Shared paginated query lấy account trong key. OpenAPI bổ sung mock simulation đúng route của Backend. Web hydration test dùng configured baseURL. Electron real-backend suite có thêm kiểm thử login sai, session restore, RBAC/expiry và renderer restrictions.

- [Pre-flight](01-preflight-report.md) · [API matrix](02-api-contract-mapping.md) · [API client](03-api-client.md) · [Authentication](04-authentication-report.md)
- [Cache](05-state-synchronization.md) · [Network](06-network-resilience.md) · [Realtime](07-realtime-readiness.md)
- [Test cases](08-test-cases.md) · [Test results](09-test-results.md) · [AC01–25](10-acceptance-report.md)
- [Backlog](backlog.md) · [Day 18](../day-18/implementation-plan.md)

## File mới

- `desktop/src/renderer/src/api/useManagementPage.ts`
- `desktop/tests/unit/managementCache.test.tsx`
- `docs/day-17/01-preflight-report.md`
- `docs/day-17/02-api-contract-mapping.md`
- `docs/day-17/03-api-client.md`
- `docs/day-17/04-authentication-report.md`
- `docs/day-17/05-state-synchronization.md`
- `docs/day-17/06-network-resilience.md`
- `docs/day-17/07-realtime-readiness.md`
- `docs/day-17/08-test-cases.md`
- `docs/day-17/09-test-results.md`
- `docs/day-17/10-acceptance-report.md`
- `docs/day-17/backlog.md`
- `docs/day-17/day-17-summary.md`
- `docs/day-18/implementation-plan.md`

## File chỉnh sửa

- `desktop/eslint.config.mjs`
- `desktop/scripts/api.test.mjs`
- `desktop/src/main/api/client.ts`
- `desktop/src/renderer/src/api/services.ts`
- `desktop/src/renderer/src/components/OrderPaymentPanel.tsx`
- `desktop/src/renderer/src/pages/ManagementPages.tsx`
- `desktop/src/renderer/src/pages/OperationsPages.tsx`
- `desktop/tests/e2e/integration/real-backend.spec.ts`
- `desktop/tests/e2e/mock/desktop-app.spec.ts`
- `docs/PROJECT_STATUS.md`
- `docs/openapi.yaml`
- `frontend/tests/parking.spec.ts`
- `scripts/generate_openapi.py`
