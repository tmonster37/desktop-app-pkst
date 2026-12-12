# Day 19 — Security, Performance và QA

**PARTIALLY COMPLETED.** Đã harden permission Renderer, chia chunk các màn nặng và đo tải REST trên DB test riêng. Còn blocker audit High trong chuỗi đóng gói và thiếu xác minh WSS/release/soak. [Security](02-electron-security-audit.md) · [Dependency](05-dependency-security-report.md) · [Tải REST](09-performance-test-results.md) · [Test](12-test-results.md) · [Nghiệm thu](13-acceptance-report.md) · [Day 20](../day-20/implementation-plan.md).

## Danh mục file

So với checkout Day 18 realtime đã nghiệm thu. Các file mới nằm trong tài liệu Day 19/20 và script benchmark.

- `desktop/src/main/index.ts`
- `desktop/src/renderer/src/layout/MainLayout.tsx`
- `desktop/src/renderer/src/routes/AppRouter.tsx`
- `desktop/tests/e2e/mock/desktop-app.spec.ts`
- `docs/PROJECT_STATUS.md`
- `docs/day-19/01-preflight-report.md`
- `docs/day-19/02-electron-security-audit.md`
- `docs/day-19/03-backend-security-audit.md`
- `docs/day-19/04-websocket-security-audit.md`
- `docs/day-19/05-dependency-security-report.md`
- `docs/day-19/06-performance-baseline.md`
- `docs/day-19/07-performance-optimization.md`
- `docs/day-19/08-e2e-test-cases.md`
- `docs/day-19/09-performance-test-results.md`
- `docs/day-19/10-release-readiness.md`
- `docs/day-19/11-bug-report.md`
- `docs/day-19/12-test-results.md`
- `docs/day-19/13-acceptance-report.md`
- `docs/day-19/backlog.md`
- `docs/day-19/day-19-summary.md`
- `docs/day-20/implementation-plan.md`
- `scripts/benchmark-occupancy.py`
