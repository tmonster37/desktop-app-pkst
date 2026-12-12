ALTER TABLE parking_slots ADD COLUMN booking_enabled boolean NOT NULL DEFAULT true;

CREATE TABLE parking_bookings (
    id uuid PRIMARY KEY,
    owner_id uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    slot_id uuid NOT NULL REFERENCES parking_slots(id) ON DELETE RESTRICT,
    vehicle_type varchar(16) NOT NULL CHECK (vehicle_type IN ('CAR','MOTORCYCLE')),
    start_at timestamptz NOT NULL,
    end_at timestamptz NOT NULL,
    expires_at timestamptz NOT NULL,
    status varchar(16) NOT NULL CHECK (status IN ('PENDING','CONFIRMED','CANCELLED','EXPIRED')),
    request_key uuid NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (owner_id, request_key),
    CHECK (start_at < end_at AND expires_at <= end_at)
);
CREATE INDEX ix_booking_slot_window ON parking_bookings (slot_id, start_at, end_at)
    WHERE status IN ('PENDING','CONFIRMED');
CREATE INDEX ix_booking_owner_created ON parking_bookings (owner_id, created_at DESC, id DESC);
CREATE INDEX ix_booking_expiration ON parking_bookings (expires_at)
    WHERE status IN ('PENDING','CONFIRMED');
