# Day 35.2 — Gate, RFID & Booking Integration Verification

## 1. Protocol & Database Contracts
- **Migrations**: `V3__parking_reservations.sql` (`parking_bookings`) and `V5__booking_passage.sql` (`booking_entry_intents`, `parking_sessions.booking_id`, `parking_sessions.slot_id`).
- **Two-Phase Reservation Gate Flow (Anti-False-Entry)**:
  1. **RFID Decision (`POST /api/v1/device/booking-entry-intents` & `POST /api/v1/device/access-events`)**: Card + Booking validated in PostgreSQL transaction. Barrier opens and entry intent is recorded (`session_id = NULL`, expires in bounded window), **NOT** immediately creating a session or marking the booking `CHECKED_IN` merely from a card swipe.
  2. **Directional Passage Confirmation (`POST /api/v1/device/booking-entry-passages`)**: ESP32 `passage_tracker.hpp` confirms entry direction using both the outer gate IR beam (`34`) and inner confirmation IR sensor (`2`) — obstruction-only beam breaks or reverse movements do NOT send positive entry ACK.
  3. **Idempotent Settlement**: Duplicate `booking-entry-passages` ACKs keyed by `(device_id, event_id)` do NOT open a second session (`uq_open_session_slot`, unique `booking_id`).

## 2. Day 35.2 Verified Evidence
| Scenario | Verification Method | Result |
|---|---|---|
| Directional passage (entry sequence, reverse block, cancel/abandon) | C++ host test (`hardware_test.cpp`, `protocol_test.cpp`) | **PASS** |
| Booking availability, hold, confirm, cancel, expired handling & owner isolation | Backend Maven `IntegrationTest` (43/43) & Web Playwright `parking.spec.ts` (Test 5) | **PASS** |
| Concurrent double-booking prevention on identical slot + time window | Live `parking-ui35` (`127.0.0.1:18300`) `Promise.all` API test (`verify_day352.mjs`) | **PASS (`[201, 409]`)** |
| Reservation-aware guidance (`S1` skipped while booked/occupied -> `S2` suggested) | `infra/iot/e2e.mjs` + `desktop` `guidance.spec.ts` on `parking-ui35` | **PASS** |
| Physical/interactive VS Code Wokwi Blue Card (`01020304`) IN/OUT full gate motion | Verified in Day 35.1 interactive run (`docs/day-35.1/preview.md`); not re-triggered manually via GUI in Day 35.2 | **VERIFIED ON BASELINE (Day 35.1)** |
| End-to-end automated Wokwi CLI YAML run (`gate-booking-flow.yaml`) | Requires `wokwi-cli` + `WOKWI_CLI_TOKEN` | **NOT TESTED (CLI token missing)** |
