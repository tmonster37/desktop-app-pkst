CREATE TABLE parking_tariffs (
    id uuid PRIMARY KEY,
    lot_id uuid NOT NULL REFERENCES parking_lots(id),
    vehicle_type varchar(16) NOT NULL CHECK (vehicle_type IN ('CAR','MOTORCYCLE')),
    effective_at timestamptz NOT NULL,
    rate_vnd bigint NOT NULL CHECK (rate_vnd BETWEEN 0 AND 1000000000000),
    unit_minutes integer NOT NULL CHECK (unit_minutes BETWEEN 0 AND 1440),
    grace_minutes integer NOT NULL CHECK (grace_minutes BETWEEN 0 AND 1440),
    cap_vnd bigint NOT NULL CHECK (cap_vnd BETWEEN 0 AND 1000000000000),
    UNIQUE (lot_id, vehicle_type, effective_at)
);

CREATE TABLE parking_fees (
    session_id uuid PRIMARY KEY REFERENCES parking_sessions(id),
    tariff_id uuid NOT NULL REFERENCES parking_tariffs(id),
    entry_at timestamptz NOT NULL,
    exit_at timestamptz NOT NULL CHECK (exit_at >= entry_at),
    amount_vnd bigint NOT NULL CHECK (amount_vnd >= 0),
    assessed_at timestamptz NOT NULL
);

CREATE TABLE parking_cash_receipts (
    id uuid PRIMARY KEY,
    session_id uuid NOT NULL UNIQUE REFERENCES parking_fees(session_id),
    recorded_by uuid NOT NULL REFERENCES users(id),
    paid_at timestamptz NOT NULL
);

CREATE INDEX ix_parking_cash_received ON parking_cash_receipts(paid_at);
