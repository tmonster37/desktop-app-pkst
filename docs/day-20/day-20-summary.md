# Tổng hợp Day 20

**PARTIALLY COMPLETED.** Đã tạo ứng viên Windows x64 nội bộ và xác minh EXE với Backend thực. Cần xử lý cảnh báo High trong tooling, xác nhận quyền phân phối, ký số và kiểm thử Windows sạch trước khi phát hành.

## Repository và phạm vi

Nhánh `feature/day-20-desktop-release`, HEAD `81d63a6`, worktree có thay đổi chưa commit. Day 20 dùng bản sao của thay đổi Day 19, giữ worktree Day 19 nguyên trạng. Phạm vi bổ sung gồm cấu hình kết nối từ màn hình đăng nhập, đóng gói, kiểm tra artifact, manual CI và tài liệu. Cấu hình môi trường được ưu tiên khi admin thiết lập tập trung. Endpoint từ xa yêu cầu HTTPS.

## Artifact Windows 1.0.0

| Artifact | Bytes | SHA-256 | Authenticode |
|---|---:|---|---|
| MAIN-Smart-Parking-Setup-1.0.0-x64.exe | 128000657 | `844663e2f690889312a9a648f07f329faf856fb8cb2e96da6f2fee7d3804035d` | NotSigned |
| MAIN-Smart-Parking-Portable-1.0.0-x64.exe | 114758233 | `d131a4431ca38658a9334461f116245fb748eb3cf6c7a2798d48e6024b713ed2` | NotSigned |

Cùng thư mục `desktop/release/` có `BUILD-INFO.json`, `SHA256SUMS.txt` và ghi chú release. Build được tạo từ worktree có thay đổi chưa commit.

## Rủi ro còn mở

- **P1** Cảnh báo High trong tooling `tar`. Workflow kiểm toán trước khi đóng gói.
- **P1** Chưa có chứng chỉ, hồ sơ quyền phân phối và kết quả cài đặt, nâng cấp, gỡ trên Windows sạch.
- **P1** Ca stale trên baseline Day 19 tái hiện. Chạy lại độc lập các ca fixture sau khi khắc phục nguyên nhân.
- **P2** HTTPS/WSS giữa hai máy và smoke trên GitHub runner còn chờ kiểm thử.

[Kết quả](14-test-results.md) · [Nghiệm thu AC20-01 đến AC20-40](15-acceptance-report.md) · [Backlog](backlog.md) · [Kế hoạch Day 21](../day-21/implementation-plan.md)

## Danh sách file Day 20

### Tạo mới

- `.github/workflows/desktop-windows-package.yml`
- `CHANGELOG.md`
- `desktop/RELEASE-NOTES.md`
- `desktop/scripts/verify-windows-release.ps1`
- `desktop/src/main/api/serverSettings.ts`
- `desktop/tests/e2e/integration/packaged-config.spec.ts`
- `docs/ROADMAP.md`
- `docs/day-20/01-preflight-report.md`
- `docs/day-20/02-production-configuration.md`
- `docs/day-20/03-server-connection-settings.md`
- `docs/day-20/04-electron-builder-configuration.md`
- `docs/day-20/05-application-data-management.md`
- `docs/day-20/06-logging-and-diagnostics.md`
- `docs/day-20/07-update-strategy.md`
- `docs/day-20/08-signing-and-license-report.md`
- `docs/day-20/09-production-security-report.md`
- `docs/day-20/10-build-pipeline.md`
- `docs/day-20/11-installation-test-cases.md`
- `docs/day-20/12-cross-machine-testing.md`
- `docs/day-20/13-ci-cd-release-workflow.md`
- `docs/day-20/14-test-results.md`
- `docs/day-20/15-acceptance-report.md`
- `docs/day-20/backlog.md`
- `docs/day-20/day-20-summary.md`
- `docs/day-21/implementation-plan.md`
- `docs/user-guide/desktop-troubleshooting.md`
- `docs/user-guide/desktop-user-manual.md`

### Chỉnh sửa

- `README.md`
- `desktop/.gitignore`
- `desktop/electron-builder.yml`
- `desktop/package.json`
- `desktop/scripts/api.test.mjs`
- `desktop/src/main/api/ipc.ts`
- `desktop/src/preload/index.ts`
- `desktop/src/renderer/src/pages/LoginPage.tsx`
- `desktop/src/shared/apiTypes.ts`
- `desktop/tests/e2e/integration/real-backend.spec.ts`
- `docs/PROJECT_STATUS.md`
