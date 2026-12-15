#pragma once
#include <cstdint>
#include <cstdio>
#include <cstring>

namespace parking {

enum class PassageState { Idle, Armed, SawA, SawAB, SawBFirst };
enum class PassageResult { None, ForwardConfirmed, Aborted, WrongWay, TimedOut };

constexpr uint32_t DefaultPassageTimeoutMs = 30000;
constexpr uint32_t PassageClearConfirmMs = 300;

// Deterministic two-beam directional passage state machine (Beam A -> Beam B -> Clear).
// In single-sensor hardware mode (directionalEnabled == false), booking passage confirmation
// is never fired so unconfirmed single-beam triggers cannot check in reservations.
class PassageTracker {
 public:
  void setDirectionalEnabled(bool enabled) { directionalEnabled_ = enabled; }
  bool directionalEnabled() const { return directionalEnabled_; }

  bool arm(const char* intentId, uint32_t nowMs, uint32_t timeoutMs = DefaultPassageTimeoutMs) {
    const bool hasBooking = intentId && intentId[0] != '\0';
    if (hasBooking && !directionalEnabled_) return false;
    reset();
    state_ = PassageState::Armed;
    armedAt_ = nowMs;
    timeoutMs_ = timeoutMs ? timeoutMs : DefaultPassageTimeoutMs;
    lastResult_ = PassageResult::None;
    if (hasBooking) {
      std::snprintf(intentId_, sizeof(intentId_), "%s", intentId);
    }
    return true;
  }

  void reset() {
    state_ = PassageState::Idle;
    intentId_[0] = '\0';
    armedAt_ = 0;
    timeoutMs_ = DefaultPassageTimeoutMs;
    clearSince_ = 0;
    clearTiming_ = false;
    sawB_ = false;
  }

  bool active() const { return state_ != PassageState::Idle && state_ != PassageState::SawBFirst; }
  bool hasIntent() const { return intentId_[0] != '\0'; }
  const char* intentId() const { return intentId_; }
  PassageState state() const { return state_; }
  PassageResult lastResult() const { return lastResult_; }

  PassageResult update(bool beamA, bool beamB, uint32_t nowMs) {
    PassageResult result = PassageResult::None;

    if (state_ == PassageState::Idle) {
      if (directionalEnabled_ && beamB && !beamA && !lastB_) {
        lastResult_ = PassageResult::WrongWay;
        result = PassageResult::WrongWay;
      }
      lastA_ = beamA;
      lastB_ = beamB;
      return result;
    }

    if (state_ == PassageState::SawBFirst) {
      if (!beamA && !beamB) {
        state_ = PassageState::Idle;
      }
      lastA_ = beamA;
      lastB_ = beamB;
      return PassageResult::None;
    }

    if (uint32_t(nowMs - armedAt_) >= timeoutMs_) {
      reset();
      lastResult_ = PassageResult::TimedOut;
      lastA_ = beamA;
      lastB_ = beamB;
      return PassageResult::TimedOut;
    }

    if (!directionalEnabled_) {
      lastA_ = beamA;
      lastB_ = beamB;
      return PassageResult::None;
    }

    switch (state_) {
      case PassageState::Armed:
        if (beamB && !beamA) {
          reset();
          state_ = PassageState::SawBFirst;
          lastResult_ = PassageResult::WrongWay;
          result = PassageResult::WrongWay;
        } else if (beamA) {
          state_ = PassageState::SawA;
          clearTiming_ = false;
        }
        break;

      case PassageState::SawA:
        if (beamB) {
          state_ = PassageState::SawAB;
          sawB_ = true;
          clearTiming_ = false;
        } else if (!beamA) {
          if (!clearTiming_) {
            clearTiming_ = true;
            clearSince_ = nowMs;
          } else if (uint32_t(nowMs - clearSince_) >= PassageClearConfirmMs) {
            reset();
            lastResult_ = PassageResult::Aborted;
            result = PassageResult::Aborted;
          }
        } else {
          clearTiming_ = false;
        }
        break;

      case PassageState::SawAB:
        if (!beamA && !beamB) {
          if (!clearTiming_) {
            clearTiming_ = true;
            clearSince_ = nowMs;
          } else if (uint32_t(nowMs - clearSince_) >= PassageClearConfirmMs) {
            reset();
            lastResult_ = PassageResult::ForwardConfirmed;
            result = PassageResult::ForwardConfirmed;
          }
        } else {
          clearTiming_ = false;
        }
        break;

      default:
        break;
    }

    lastA_ = beamA;
    lastB_ = beamB;
    return result;
  }

 private:
  bool directionalEnabled_ = false;
  PassageState state_ = PassageState::Idle;
  char intentId_[37]{};
  uint32_t armedAt_ = 0;
  uint32_t timeoutMs_ = DefaultPassageTimeoutMs;
  uint32_t clearSince_ = 0;
  bool clearTiming_ = false;
  bool sawB_ = false;
  bool lastA_ = false;
  bool lastB_ = false;
  PassageResult lastResult_ = PassageResult::None;
};

} // namespace parking
