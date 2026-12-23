package vn.parking.realtime;

import java.util.UUID;

public record OperationsChange(Kind kind, UUID owner) {
  public enum Kind {
    BOOKING_CREATED("booking.created"),
    BOOKING_CONFIRMED("booking.confirmed"),
    BOOKING_CANCELLED("booking.cancelled"),
    BOOKING_EXPIRED("booking.expired"),
    BOOKING_CHECKED_IN("booking.checked_in"),
    BOOKING_COMPLETED("booking.completed"),
    SESSION_CREATED("parking.session.created"),
    SESSION_UPDATED("parking.session.updated"),
    SESSION_COMPLETED("parking.session.completed"),
    PAYMENT_COMPLETED("payment.completed"),
    SLOT_UPDATED("parking.slot.updated"),
    DEVICE_UPDATED("device.status.updated"),
    CARD_ASSIGNED("card.assigned");

    private final String eventType;

    Kind(String eventType) {
      this.eventType = eventType;
    }

    public String eventType() {
      return eventType;
    }
  }
}
