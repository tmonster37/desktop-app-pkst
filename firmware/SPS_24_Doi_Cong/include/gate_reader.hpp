#pragma once
class Gate {
 public:
  Gate(const char* name, uint8_t ss, uint8_t rst, uint8_t servoPin,
       uint8_t irPin, uint8_t buzzerPin, uint8_t irActive,
       uint8_t buzzerActive, int closedAngle, int openAngle)
      : name_(name), reader_(ss, rst), servoPin_(servoPin), irPin_(irPin),
        buzzerPin_(buzzerPin), irActive_(irActive), buzzerActive_(buzzerActive),
        closedAngle_(closedAngle), openAngle_(openAngle) {}

  void begin() {
    pinMode(irPin_, INPUT);
    obstacleState_ = obstacleCandidate_ = digitalRead(irPin_) == irActive_;
    obstacleCandidateAt_ = millis();
    pinMode(buzzerPin_, OUTPUT);
    digitalWrite(buzzerPin_, !buzzerActive_);
    servo_.setPeriodHertz(50);
    servo_.attach(servoPin_, 500, 2400);
    servo_.write(closedAngle_);
    reader_.PCD_Init();
    Serial.printf("[%s] RC522:\n", name_);
    reader_.PCD_DumpVersionToSerial();
    if (!servo_.attached()) Serial.printf("[%s] ERROR: servo attach failed.\n", name_);
  }

  bool obstacle() const { return obstacleState_; }
  uint8_t state() const { return state_; }

  void scan() {
    // WUPA includes HALTed cards; REQA/IsNewCardPresent alone would mistake a
    // held card for removal immediately after PICC_HaltA().
    byte atqa[2], atqaSize = sizeof(atqa);
    const auto presence = reader_.PICC_WakeupA(atqa, &atqaSize);
    if (presence == MFRC522::STATUS_TIMEOUT) { cardAbsent(name_, false); return; }
    if (presence != MFRC522::STATUS_OK || !reader_.PICC_ReadCardSerial()) {
      cardAbsent(name_, true); return;
    }
    const byte size = reader_.uid.size;
    const bool valid = size == 4 || size == 7 || size == 10;
    if (valid && servo_.attached()) {
      recordCard(name_, reader_.uid.uidByte, size);
    } else {
      Serial.printf("[%s] Invalid UID length or servo not attached.\n", name_);
    }
    reader_.PICC_HaltA();
    reader_.PCD_StopCrypto1();
  }

  void authorize(uint32_t durationMs) {
    minimumOpenMs_ = durationMs;
    const uint32_t now = millis();
    open(now);
    digitalWrite(buzzerPin_, buzzerActive_);
    beeping_ = true; beepAt_ = now;
  }

  void update() {
    const uint32_t now = millis();
    updateObstacle(now);
    if (beeping_ && uint32_t(now - beepAt_) >= BEEP_MS) {
      digitalWrite(buzzerPin_, !buzzerActive_);
      beeping_ = false;
    }
    const bool blocked = obstacleState_;
    if (state_ == 1) {
      if (blocked) clearTiming_ = false;
      else {
        if (!clearTiming_) { clearTiming_ = true; clearAt_ = now; }
        if (uint32_t(now - openedAt_) >= minimumOpenMs_ &&
            uint32_t(now - clearAt_) >= CLEAR_MS) {
          servo_.write(closedAngle_);
          state_ = 2;
          closingAt_ = now;
          Serial.printf("[%s] DANG DONG\n", name_);
        }
      }
    } else if (state_ == 2) {
      if (blocked) {
        Serial.printf("[%s] VAT CAN -> MO LAI\n", name_);
        open(now); // Reopening for an obstacle does not sound the buzzer.
      } else if (uint32_t(now - closingAt_) >= CLOSING_MS) {
        state_ = 0;
        Serial.printf("[%s] DONG (uoc luong)\n", name_);
      }
    }
  }

 private:
  void updateObstacle(uint32_t now) {
    const bool rawBlocked = digitalRead(irPin_) == irActive_;
    if (rawBlocked != obstacleCandidate_) {
      obstacleCandidate_ = rawBlocked;
      obstacleCandidateAt_ = now;
    } else if (obstacleState_ != obstacleCandidate_ &&
               uint32_t(now - obstacleCandidateAt_) >= IR_DEBOUNCE_MS) {
      obstacleState_ = obstacleCandidate_;
    }
  }

  void open(uint32_t now) {
    servo_.write(openAngle_);
    state_ = 1;
    openedAt_ = now;
    clearTiming_ = false;
    Serial.printf("[%s] MO %d do\n", name_, openAngle_);
  }
  const char* name_;
  MFRC522 reader_;
  Servo servo_;
  uint8_t servoPin_, irPin_, buzzerPin_, irActive_, buzzerActive_;
  int closedAngle_, openAngle_;
  uint8_t state_ = 0;
  bool clearTiming_ = false, beeping_ = false;
  bool obstacleState_ = false, obstacleCandidate_ = false;
  uint32_t obstacleCandidateAt_ = 0;
  uint32_t openedAt_ = 0, clearAt_ = 0, closingAt_ = 0, beepAt_ = 0;
  uint32_t minimumOpenMs_ = MIN_OPEN_MS;
};
