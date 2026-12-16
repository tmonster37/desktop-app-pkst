# Day 35.2 — MQTT End-to-End Integration Report

## 1. Verified Topology
```text
ESP32 Client / Gateway Publisher
   ↓ TLS (port 18883 host -> 8883 Mosquitto 2.1.4, ACL enforced)
MQTT Broker (parking-ui35-broker-1)
   ↓ mqtts://broker:8883 (Gateway credentials)
MQTT Gateway (parking-ui35-gateway-1, infra/iot/gateway.mjs)
   ↓ HTTP POST /api/v1/device/heartbeats (X-Device-Id + X-Device-Key)
Spring Boot Backend (parking-ui35-backend-1) + PostgreSQL (parking-ui35-db-1)
   ↓ Transactional Event -> WebSocket /api/v1/realtime/parking
Desktop App (Main WS Client) & Web App (Browser WSS Client)
```

## 2. Security & Reliability Controls Verified
- **Mosquitto Topic ACL (`infra/iot/acl`)**: `ESP32-01` may only publish `parking/v1/ESP32-01/heartbeat` and subscribe `parking/v1/ESP32-01/ack`; cross-device topic writes, fake ACK publishing, and command topic publishing are rejected by the broker (`infra/iot/test.mjs --integration` PASS).
- **Gateway Replay/Order Protection**: Checks `bootId`, strictly increasing `seq`, bounded timestamps (`sentAt`), 1024-byte max payload, and single in-flight request throttling.
- **Realtime Downstream Push**: `infra/iot/e2e.mjs` verified HTTPS login → rejected invalid WSS origin (`403`) → accepted `Origin: https://localhost:18443` → MQTT heartbeat (`bootId`, `seq: 1`) → ACK `{ accepted: true, suggestedSlot: "S1" }` → WSS `parking.slot.updated` event → 16.5s stale transition (`UNKNOWN` / `OFFLINE`) → recovery heartbeat (`seq: 2`) → `ONLINE` (`suggestedSlot: "S1"`).

## 3. Firmware MQTT Mode vs Wokwi Simulator Constraint
- **Firmware Compilation**: REST is the default runtime transport (`firmware/wokwi/build.ps1`); MQTT TLS code paths (`esp_mqtt` + NTP time sync + ACK correlation) compile cleanly with `-DPARKING_MQTT_COMPILE_CHECK`.
- **Wokwi Constraint**: Wokwi's simulated Wi-Fi gateway (`host.wokwi.internal`) uses REST HTTP against `127.0.0.1:18300` by default because embedding private `.runtime/iot/server.crt` CA + broker secrets into `firmware/wokwi/` is kept opt-in and off by default for repository hygiene. Live broker TLS + Gateway + Backend + WebSocket end-to-end flow IS verified by `infra/iot/test.mjs --integration` and `infra/iot/e2e.mjs`.
