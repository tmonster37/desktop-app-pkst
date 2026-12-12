ALTER TABLE parking_bookings DROP CONSTRAINT parking_bookings_status_check;
ALTER TABLE parking_bookings ADD CONSTRAINT ck_booking_status
    CHECK (status IN ('PENDING','CONFIRMED','CANCELLED','EXPIRED','CHECKED_IN','COMPLETED'));

ALTER TABLE parking_sessions
    ADD COLUMN booking_id uuid UNIQUE REFERENCES parking_bookings(id) ON DELETE RESTRICT,
    ADD COLUMN slot_id uuid REFERENCES parking_slots(id) ON DELETE RESTRICT,
    ADD CONSTRAINT ck_session_booking_slot CHECK ((booking_id IS NULL) = (slot_id IS NULL));
CREATE UNIQUE INDEX uq_open_session_slot ON parking_sessions(slot_id)
    WHERE status='OPEN' AND slot_id IS NOT NULL;

CREATE TABLE booking_entry_intents (
    id uuid PRIMARY KEY,
    device_id uuid NOT NULL REFERENCES devices(id) ON DELETE RESTRICT,
    boot_id uuid NOT NULL,
    event_id uuid NOT NULL,
    booking_id uuid NOT NULL REFERENCES parking_bookings(id) ON DELETE RESTRICT,
    card_id uuid NOT NULL REFERENCES cards(id) ON DELETE RESTRICT,
    expires_at timestamptz NOT NULL,
    session_id uuid UNIQUE REFERENCES parking_sessions(id) ON DELETE RESTRICT,
    UNIQUE (device_id,event_id)
);
CREATE INDEX ix_booking_entry_pending ON booking_entry_intents(booking_id,expires_at)
    WHERE session_id IS NULL;
