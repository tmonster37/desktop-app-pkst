# Day 35.2 — Known Issues & Severity Classification

| Bug / Issue ID | Severity | Status | Description & Context |
|---|---|---|---|
| `ISS-352-01` | **P3** (Fixed in Day 35.2) | **FIXED** | `infra/iot/desktop.yaml` overrode `PUBLIC_URL` to `http://127.0.0.1:18300`, causing WebSocket `403` when Web ran via HTTPS Nginx `18443` alongside Desktop `18300`. Removed override so both work simultaneously. |
| `ISS-352-02` | **P2** (Fixed in Day 35.2) | **FIXED** | Desktop App lacked a dedicated `USER` booking screen (`Đặt chỗ đỗ xe` `/bookings`), whereas Web already exposed `/bookings`. Implemented `BookingsPage.tsx` + IPC routes on Desktop. |
| `ISS-352-03` | **P2** (Fixed in Day 35.2) | **FIXED** | `infra/iot/restore-test.ps1` hardcoded `-p parking-iot35` and `frontend/tests/parking.spec.ts` matched duplicate `"Đã xác nhận"` badge text after UI badge enhancement. Both updated cleanly. |
| `ISS-352-04` | **P3** | **OPEN (KNOWN)** | `desktop-app.spec.ts` Test 6 (`Parking Monitor polls fresh telemetry`) has a tight `10_000ms` `expect.poll` window vs `realtimeConnected ? 10_000ms : 3_000ms` base interval, occasionally timing out under heavy Electron parallel suite runs (passes `1/1` at `15.3s` in isolation). |
| `ISS-352-05` | **P3** | **OPEN (KNOWN)** | `closeout-operator.spec.ts` asserts an empty booking state (`"Không có lịch đặt."`) and therefore fails when executed against a populated DB that already contains prior integration test bookings. |
| `ISS-352-06` | **P3** | **OPEN (KNOWN)** | Standalone license-plate **Vehicle CRUD** entity does not exist in Backend V1–V5 (only `vehicleType: CAR \| MOTORCYCLE` is persisted on Bookings/Tariffs/Fees). |
| `ISS-352-07` | **P3** | **OPEN (EXTERNAL)** | `desktop` `npm audit --omit=dev` flags 2 moderate findings in transitive `semver` inside `electron-updater` (requires breaking downgrade if forced; not exploitable from renderer). |
| `ISS-352-08` | **P3** | **OPEN (KNOWN)** | Wokwi CLI headless scenarios (`slots.yaml`, `gate-booking-flow.yaml`) require `WOKWI_CLI_TOKEN`; interactive Wokwi runs cleanly in VS Code. Wokwi slow CPU (~22s wall-clock per 5s firmware loop) can briefly trigger 15s stale `UNKNOWN` between heartbeats. |
| **P0 / P1 Summary** | **P0 = 0 · P1 = 0** | **CLEAN** | Zero unmitigated P0 critical security/data-corruption issues and zero P1 workflow blockers in verified software & simulation flows. |
