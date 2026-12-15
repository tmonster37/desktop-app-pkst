#pragma once
void maintainWifi() {
  static bool connectedBefore = false;
  static uint32_t lastAttempt = millis();
  const bool connected = WiFi.status() == WL_CONNECTED;
  if (connected && !connectedBefore) {
    Serial.printf("Wi-Fi OK. Web: http://%s/ | OTA: http://%s/update\n",
                  WiFi.localIP().toString().c_str(), WiFi.localIP().toString().c_str());
  } else if (!connected && connectedBefore) {
    backendReady.store(false); backendState.store(BackendState::Offline);
    Serial.println("Wi-Fi lost; no new gate authorization. Existing motion continues safely.");
  }
  connectedBefore = connected;
  if (!connected && uint32_t(millis() - lastAttempt) >= WIFI_RETRY_MS) {
    lastAttempt = millis(); WiFi.reconnect();
    Serial.println("Retrying Wi-Fi; new access requires backend authorization.");
  }
}
