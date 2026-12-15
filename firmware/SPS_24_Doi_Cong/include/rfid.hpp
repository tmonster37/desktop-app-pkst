#pragma once
void recordCard(const char* gate, const byte* uid, byte size) {
  if (size != 4 && size != 7 && size != 10) return;
  const auto direction = strcmp(gate, "VAO") == 0 ? parking::Gate::In : parking::Gate::Out;
  char uidText[21] = {};
  for (byte i = 0; i < size; ++i)
    snprintf(uidText + 2 * i, sizeof(uidText) - 2 * i,
             "%02X", static_cast<unsigned>(uid[i]));
  if (!presentations.observe(direction, uidText, millis())) return;
  // Do not overwrite the displayed pending event when the other reader is busy.
  if (accessControl.busy() || transportBusy.load()) {
    Serial.printf("[%s] BUSY: remove card before trying again.\n", gate);
    return;
  }
  snprintf(hardware.lastUid, sizeof(hardware.lastUid), "%s", uidText);
  snprintf(hardware.lastGate, sizeof(hardware.lastGate), "%s", gate);
  hardware.lastScanMs = millis();
  hardware.lastEvent[0] = '\0';
  Serial.printf("[%s] UID: %s\n", gate, hardware.lastUid);
  if (otaRunning.load()) { showResult("OTA_IN_PROGRESS"); return; }
  if (!backendReady.load() || WiFi.status() != WL_CONNECTED) { showResult("BACKEND_UNAVAILABLE"); return; }
  if ((direction == parking::Gate::In ? entry : exitGate).state() != 0) { showResult("GATE_BUSY"); return; }
  parking::AccessRequest request;
  makeUuid(request.eventId);
  snprintf(request.cardUid, sizeof(request.cardUid), "%s", uidText);
  request.gate = direction; request.started = millis();
  accessControl.setRegistered(true);
  if (!accessControl.begin(direction, request.eventId, request.started)) { showResult("BUSY"); return; }
  transportBusy.store(true);
  if (xQueueSend(scanRequests, &request, 0) != pdTRUE) {
    transportBusy.store(false); accessControl.cancel(); showResult("BUSY"); return;
  }
  snprintf(hardware.lastEvent, sizeof(hardware.lastEvent), "%s", request.eventId);
  showResult("VALIDATING");
}
