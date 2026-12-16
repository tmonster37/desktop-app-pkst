# Day 35.2 — Pre-Flight Report (2026-12-16)

## 1. Repository & Git Context
- **Repository**: `https://github.com/tmonster37/desktop-app-pkst.git`
- **Active Worktree**: `D:\.codex\day-20-26-closeout\Parking-web-system-with-firmware`
- **Baseline Branch**: `feature/day-27-35-iot` (`38cf4a5`)
- **Day 35.2 Branch**: `feature/day-35-2-final-desktop-acceptance`
- **Preserved Uncommitted Changes Before Branching (10 files)**:
  - `desktop/src/main/api/ipc.ts` (added `myBookings`, `bookingAvailability`, `createBooking`, `confirmBooking`, `cancelBooking`)
  - `desktop/src/shared/apiTypes.ts`
  - `desktop/src/renderer/src/pages/BookingsPage.tsx` (new USER/ADMIN booking page)
  - `desktop/src/renderer/src/pages/CloseoutPanels.tsx`
  - `desktop/src/renderer/src/routes/AppRouter.tsx`, `navigationConfig.ts`, `routeConfig.ts`
  - `frontend/src/app/globals.css`, `frontend/src/components/screens/Bookings.tsx`, `frontend/src/components/screens/ParkingFinance.tsx`

## 2. Installed Toolchain Inventory
| Tool | Status | Path / Detail |
|---|---|---|
| Node.js | AVAILABLE | `C:\Program Files\nodejs\node.exe` (`v24.15.0`) |
| npm | AVAILABLE | `C:\Program Files\nodejs\npm.ps1` (`11.x`) |
| Java | AVAILABLE | `C:\Program Files\Common Files\Oracle\Java\javapath\java.exe` (Java 25 + Maven Wrapper `./mvnw.cmd` releasing Java 21) |
| Docker Desktop | AVAILABLE | `C:\Users\ASUS\AppData\Local\Programs\DockerDesktop\resources\bin\docker.exe` |
| Arduino CLI | AVAILABLE (local runtime) | `.runtime\arduino\cli\arduino-cli.exe` (`esp32:esp32:esp32` core `2.0.17` via `firmware/wokwi/build.ps1`) |
| Electron & Electron Builder | AVAILABLE | `desktop/node_modules/.bin/electron-builder.cmd` (`electron-builder 26.18.0`, Electron `44.12.1`) |
| Wokwi Simulator | AVAILABLE IN VS CODE | Extension `wokwi.wokwi-vscode`; `wokwi-cli` not globally installed on PATH |

## 3. Port & Docker Environment Isolation
Multiple Docker stacks exist on the host machine; isolation is enforced to avoid connecting Desktop to the wrong database or stopping user stacks:

| Stack | Ports | Database | Purpose | Day 35.2 Action |
|---|---|---|---|---|
| `main-parking` | `3000` (HTTP), `8088` (webhook), `5440` (PG) | `main-parking-db-1` | Base local stack | Left untouched |
| `parking-experience` | `3100` (HTTP) | `parking-experience-db-1` | Separate UX preview stack | Left untouched |
| `parking-iot35` | Previously collided on `18443` / `18883` | `parking-iot35-db-1` | Legacy split IoT stack | Stopped cleanly (volumes preserved) |
| **`parking-ui35` (Active Day 35.2)** | **`18300` (Backend HTTP), `18443` (Nginx HTTPS/WSS), `18883` (Mosquitto TLS)** | **`parking-ui35-db-1` (PG 17.6)** | **Unified Day 35.2 Stack (`staging.yaml` + `desktop.yaml` + `broker.yaml`)** | **Active & verified** |

## 4. Pre-Flight Findings & Fixes
1. **Resolved Stack Port Conflict**: Merged `parking-iot35` role (`broker` + `gateway`) into unified `parking-ui35` so `db`, `backend:18300`, `frontend`, `proxy:18443`, `broker:18883`, and `gateway` operate on one shared network without colliding on ports `18443` or `18883`.
2. **Resolved WebSocket Origin `403` Conflict**: `infra/iot/desktop.yaml` previously overrode `PUBLIC_URL` to `http://127.0.0.1:18300`, causing Spring's `RealtimeWebSocketConfig` to reject browser `Origin: https://localhost:18443` with HTTP `403`. Removing that override keeps `PUBLIC_URL=https://localhost:18443` from `staging.yaml` while preserving `COOKIE_SECURE="false"` and port `18300` for Desktop.
3. **Database Migration & Integrity Baseline**: Flyway `V1`–`V5` all `success = t`; `0` duplicate `OPEN` sessions; `0` invalid `exit_at < entry_at` rows; `0` overlapping active bookings; `0` orphan session FK records.
