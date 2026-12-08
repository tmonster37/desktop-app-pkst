# Firmware module

- `SPS_24_Doi_Cong/SPS_24_Doi_Cong.ino` is the ESP32-WROOM sketch. See [architecture](../docs/ARCHITECTURE.md) for the GPIO map, heartbeat and access event flows checked against source. Verify actual wiring before changing pins or sensor thresholds.
- Keep hardware timing separate from network requests. Respect UID validation, duplicate/busy scan behavior, heartbeat sequence/boot ID, access event ID correlation and bounded request time.
- REST/JSON uses the backend device endpoints and `X-Device-Id` / `X-Device-Key`. Keep local Wi-Fi/OTA/device credentials out of Git and logs. Observe existing reconnect and error behavior.
- Invalid or stale sensor observations remain UNKNOWN. Do not open on network failure or backend rejection. Preserve IR obstruction handling and startup behavior. A commanded servo position does not prove motion; this is a tabletop model.
- Run relevant host protocol/controller tests and compile via the board configuration in README. Verify physical scans, sensors, reconnect and gates on the actual model when behavior changes. Report simulation and hardware evidence separately.
