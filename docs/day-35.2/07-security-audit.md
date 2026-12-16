# Day 35.2 — Security Final Audit

## 1. Electron Desktop Security Posture (Verified in Code)
| Control | Verification | Status |
|---|---|---|
| `contextIsolation: true` | `desktop/src/main/index.ts` line 66 | **PASS** |
| `nodeIntegration: false` | `desktop/src/main/index.ts` line 67 | **PASS** |
| `sandbox: true` | `desktop/src/main/index.ts` line 68 | **PASS** |
| `devTools: !app.isPackaged` | `desktop/src/main/index.ts` line 69 | **PASS** |
| Strict `setWindowOpenHandler(() => ({ action: 'deny' }))` + blocked `will-navigate`/`will-redirect` | `desktop/src/main/index.ts` lines 78–80 | **PASS** |
| IPC Sender Origin Enforcement (`assertTrustedSender`) | `desktop/src/main/index.ts` lines 99–108 | **PASS** |
| Zod Strict Schema Allowlists for `managementRead`/`managementWrite` (including new Booking actions) | `desktop/src/main/api/ipc.ts` | **PASS** |
| Cookie & CSRF Isolation inside Electron Main `session.fromPartition` (not in `localStorage`) | `desktop/src/main/api/backend.ts`, `realtime.ts` | **PASS** |
| Application Log Redaction (`ApplicationLogger` omits passwords, tokens, raw cookies) | `desktop/src/main/native/logger.ts` | **PASS** |

## 2. Backend, Database & IoT Security Controls
- **Authentication & Password Hashing**: `BCryptPasswordEncoder`, session fixation protection (`req.changeSessionId()`), HTTP-only `JSESSIONID` session cookie, timing-safe dummy BCrypt comparison for unknown usernames (`AuthController.java`).
- **Rate Limiting**: Login (`10` attempts / `300s`) and Public Register (`5` attempts / `900s` per IP, `429 Retry-After`) verified active (`RequestGuard.java`, `AuthController.java`).
- **CSRF & Authorization**: CSRF token required for state-changing Web/Desktop routes; `/api/v1/admin/**` restricted to `ROLE_ADMIN`; `/api/v1/device/**` requires `X-Device-Id` + `X-Device-Key` (cookie-only calls rejected per `parking.spec.ts` Test 2).
- **WebSocket Origin Check**: `RealtimeWebSocketConfig` enforces exact `PUBLIC_URL` origin match (`https://other.invalid` -> `403`, verified by `infra/iot/e2e.mjs`).
- **MQTT ACL**: Mosquitto TLS (`8883`/`18883`) + `infra/iot/acl` blocks unauthorized topic publish (`infra/iot/test.mjs --integration` PASS).

## 3. Production Dependency Audits (`npm audit --omit=dev`, 2026-12-16)
| Workspace | Result | Detail |
|---|---|---|
| `frontend` | **0 vulnerabilities** | Clean |
| `infra/iot` | **0 vulnerabilities** | Clean |
| `desktop` | **2 moderate vulnerabilities** | `semver` 7.0.0–7.8.5 inside optional `electron-updater` transitive dependency (`GHSA-rfgr-cjwv-66j6`); not exploitable via renderer or user input |

## 4. Secrets Hygiene
- Secrets (`.runtime/iot.env`, `DEVICE_KEY`, `ADMIN_PASSWORD`, TLS private keys, local `.env`) remain excluded via `.gitignore` and never appear in Desktop ASAR or Git history on `feature/day-35-2-final-desktop-acceptance`.
