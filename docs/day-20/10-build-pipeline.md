# Pipeline build cục bộ

Trong desktop, dùng Node 24 và `npm.cmd ci`. Chạy `npm.cmd run lint -- --quiet`, `npm.cmd run test:unit`, `npm.cmd run test:api`. Đặt `CSC_IDENTITY_AUTO_DISCOVERY=false` cho ứng viên có chủ đích unsigned, unset `ELECTRON_RUN_AS_NODE`, chạy `npm.cmd run build:win` và `./scripts/verify-windows-release.ps1`. Output trong release, đã ignore.

Chạy integration E2E bằng `PARKING_TEST_PACKAGED_EXE` trỏ EXE unpacked và các biến `PARKING_TEST_*` của backend test riêng. Kiểm [kết quả](14-test-results.md) trước khi dùng các artifact.
