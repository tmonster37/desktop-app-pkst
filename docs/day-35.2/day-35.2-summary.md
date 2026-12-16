# Day 35.2 Summary — Final Desktop, Backend, Web & Wokwi Acceptance

- **Branch**: `feature/day-35-2-final-desktop-acceptance` (branched from `feature/day-27-35-iot` `38cf4a5`)
- **Key Deliverables Completed**:
  1. **Desktop User Booking Parity (`BookingsPage.tsx`)**: Closed the Desktop vs Web gap by adding `/bookings` (`Đặt chỗ đỗ xe`) in Sidebar for both `USER` and `ADMIN` with live availability check, slot booking, confirm, cancel, and Main IPC Zod validation.
  2. **Unified Local Stack & WebSocket Origin Fix (`infra/iot/desktop.yaml`)**: Consolidated `parking-ui35` (`db`, `backend:18300`, `frontend`, `proxy:18443`, `broker:18883`, `gateway`) and fixed WebSocket `403` on `wss://localhost:18443`.
  3. **Test Verification Pass**: Backend `43/43`, Desktop API `12/12`, Desktop Unit `33/33`, Web E2E `7/7`, IoT MQTT + WSS E2E PASS, Firmware `wiring.mjs` + `host.ps1` `3/3` + `parking.bin` build PASS, DB Backup/Restore `restore-test.ps1` (`5` migrations) PASS, Concurrent Double-Booking `[201, 409]` PASS, Desktop `guidance.spec.ts` PASS.
  4. **Windows Release `1.0.1-preview.35.2`**: Packaged NSIS Setup, Portable, `win-unpacked`, and `SHA256SUMS.txt` under `desktop/release/day35.2/` and launched unpacked app live (`PID 24312`).
  5. **One-Click Experience Scripts**: `START-DAY-35.2.cmd`, `STOP-DAY-35.2.cmd`, `CHECK-DAY-35.2.cmd`, `OPEN-WOKWI.cmd`, `BUILD-FIRMWARE.cmd` backed by `scripts/day352.ps1`.
  6. **Acceptance & Day 36 Mobile Documentation**: Full `docs/day-35.2/` suite (18 files), `docs/architecture/mobile-api-contract.md`, updated `docs/day-36/implementation-plan.md`, and `docs/PROJECT_STATUS.md`.
- **Outcome**: **47/50 PASS** (`3` host/token-blocked external/CLI items: `AC15`, `AC28`, `AC39`), **0 FAIL**, **0 P0/P1 bugs**. **Desktop Application = READY**, **Mobile Development (Day 36) = READY**, **Production Deployment = NOT READY (backlog documented)**.
