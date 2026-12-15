#pragma once
int classifyDistance(float cm) {
  if (!std::isfinite(cm) || cm < 2.0f || cm > 400.0f) return UNKNOWN;
  return cm >= CAR_MIN_CM && cm <= CAR_MAX_CM ? OCCUPIED : FREE;
}

void updateSlot(uint8_t index, int reading) {
  if (reading == UNKNOWN) {
    hardware.slots[index] = UNKNOWN;
    candidates[index] = UNKNOWN;
    streaks[index] = 0;
    return;
  }
  if (reading != candidates[index]) {
    candidates[index] = reading;
    streaks[index] = 1;
  } else if (streaks[index] < STABLE_READINGS) ++streaks[index];
  if (streaks[index] >= STABLE_READINGS) hardware.slots[index] = reading;
}

void sampleSlot(uint8_t index) {
  digitalWrite(TRIG_PINS[index], LOW);
  delayMicroseconds(3);
  digitalWrite(TRIG_PINS[index], HIGH);
  delayMicroseconds(10);
  digitalWrite(TRIG_PINS[index], LOW);
  const unsigned long duration = pulseIn(ECHO_PINS[index], HIGH, ECHO_TIMEOUT_US);
  hardware.distanceCm[index] = duration ? duration / 58.0f : -1.0f;
  updateSlot(index, classifyDistance(hardware.distanceCm[index]));
  hardware.updatedAtMs = millis();
}
