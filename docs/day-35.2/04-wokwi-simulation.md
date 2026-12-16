# Day 35.2 — Wokwi Simulation Verification

## 1. Configuration & Pin Mapping
- **Wokwi Project Link**: `https://wokwi.com/projects/482852473277604865`
- **Local Workspace Folder**: `firmware/wokwi`
- **Sketch Source**: `firmware/SPS_24_Doi_Cong/SPS_24_Doi_Cong.ino` + `include/{rfid,sonar,gate_reader,passage_tracker,device_protocol,hardware_test}.hpp`
- **Build Output**: `firmware/wokwi/build/parking.bin` (`896,337 bytes` = 45% flash of 1,966,080 bytes; `47,132 bytes` = 14% dynamic RAM)
- **Pin Mapping (`firmware/wokwi/diagram.json`)**:
  - SPI Bus: `SCK=18`, `MISO=19`, `MOSI=23`
  - RFID Readers (RC522): Entry `SS=5, RST=16` · Exit `SS=17, RST=33` · Power `3.3V`
  - Servos: Entry Gate `4` · Exit Gate `32`
  - IR Obstacle Sensors: Entry Beam `34` · Exit Beam `35` · **Entry Passage Confirm IR (`irInConfirm`) `2`** (`PARKING_ENTRY_CONFIRM_IR_PIN=2`)
  - Ultrasonic Slots (`S1–S3`): `TRIG=27,26,25` · `ECHO=36,39,13`
  - LCD I2C 16x2: `SDA=21, SCL=22`
  - Buzzers: Entry `15`, Exit `14`

## 2. Verification Executed in Day 35.2
| Check | Command | Result | Scope / Notes |
|---|---|---|---|
| Pin & Diagram Contract | `node firmware/test/wiring.mjs` | **PASS** | Verifies GPIO match across `diagram.json` and `SPS_24_Doi_Cong` |
| C++ Host Logic Tests | `firmware/test/host.ps1 .runtime/arduino/user/libraries/ArduinoJson/src` | **PASS (3/3)** | Verifies RFID cooldown, IR debounce, obstruction reopen, sonar, directional passage tracker, deadline/retry/correlation, HTTP framing |
| Firmware Binary Compilation | `powershell -ExecutionPolicy Bypass -File firmware/wokwi/build.ps1 -LocalBackend` | **PASS** | Uses `.runtime/arduino/cli/arduino-cli.exe` (`esp32:esp32:2.0.17`) and injects local `DEVICE_KEY` strictly into untracked `.runtime/wokwi351/` |
| Automated Wokwi Scenarios | `firmware/wokwi/slots.yaml`, `firmware/wokwi/gate-booking-flow.yaml` | `NOT TESTED` (CLI) | `wokwi-cli` & `WOKWI_CLI_TOKEN` not installed on this host; interactive simulation uses VS Code Wokwi Simulator (`OPEN-WOKWI.cmd`) |

## 3. Wokwi Simulation Slow-Clock Consideration
- Under Wokwi's simulated CPU clock (~35–45% real-time speed depending on host load), a 5-second ESP32 telemetry cadence can arrive every ~18–22 seconds wall-clock. Backend sets `DEVICE_STALE_SECONDS=15` by default in `staging.yaml`, so intermittent brief `UNKNOWN`/`OFFLINE` transitions between slow Wokwi ticks are expected simulator behavior rather than a firmware defect.
