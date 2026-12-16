# Day 35.2 — Performance & Stability Report

## 1. Measured API Latencies (`http://127.0.0.1:18300`, `2026-12-16`)
Measured directly against running `parking-ui35` Spring Boot + PostgreSQL 17.6 containers via `verify_day352.mjs`:

| Endpoint | HTTP Status | Observed Latency | Target | Status |
|---|---|---|---|---|
| `GET /api/v1/auth/csrf` | `200` | **7.0 ms** | `< 200 ms` | **PASS** |
| `GET /api/v1/parking/occupancy` | `200` | **32.2 ms** | `< 300 ms` | **PASS** |
| `GET /api/v1/bookings/me?page=0&size=20` | `200` | **27.9 ms** | `< 300 ms` | **PASS** |
| `GET /api/v1/admin/devices` (`devices`) | `200` | **126.8 ms** | `< 500 ms` | **PASS** |

## 2. Sync & Query Cache Behavior
- **Shared Occupancy Cache**: Verified by `desktop-app.spec.ts` Test 2 (`3 & 8`) that navigating across Dashboard, Parking Monitor, and Reports triggers `<= 1` occupancy HTTP fetch when cache is fresh (`2.4s–3.8s`).
- **WebSocket + Adaptive Polling**:
  - When `realtimeConnected === true`, Desktop slows fallback occupancy HTTP polling to `>= 10,000 ms` while invalidating immediately on WebSocket `parking.slot.updated` / `operations.changed` frames.
  - When Backend/WebSocket disconnects, `computeAdaptiveInterval` applies bounded exponential backoff (up to `30,000 ms`), pauses completely on `401`/`403` or hidden windows unless background monitoring is opted in.
- **Realtime Sync Target (`< 3s` local)**: WebSocket push `parking.slot.updated` observed in `infra/iot/e2e.mjs` and `parking.spec.ts` Test 4 (`28.3s` covering 10 sequential updates + 15s stale transition).

## 3. Desktop Build, Runtime RAM & Firmware Footprint
- **Desktop Vite Renderer Bundle** (`desktop/npm run build`):
  - `out/main/index.js`: `64.37 kB` · `out/preload/index.js`: `2.31 kB`
  - Lazy route chunk `BookingsPage-*.js`: `15.73 kB`
- **Desktop Packaged Runtime Memory (`MainSmartParking.exe` Day 35.2, PID `24312` main window)**:
  - Observed WorkingSet64 across 4 Electron processes: `129.0 MB` + `140.7 MB` + `88.8 MB` + `52.8 MB` = **`411.3 MB` total**
- **Firmware Footprint (`SPS_24_Doi_Cong`, Wokwi REST build)**:
  - Flash: `896,337 bytes` (`45%` of `1,966,080` bytes)
  - Static RAM: `47,132 bytes` (`14%` of `327,680` bytes)

## 4. Long-Run Stability Note (30-Minute Soak Test)
- A continuous 30-minute unattended wall-clock soak test was **NOT EXECUTED** (`NOT TESTED`) inside this execution session due to turn time constraints; long-run `START-DAY-35.2.cmd` unattended runtime soak remains recommended before live demo rehearsal.
