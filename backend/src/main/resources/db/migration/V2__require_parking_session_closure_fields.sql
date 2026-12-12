-- The V1 status check accepts SQL UNKNOWN. Require the missing fields explicitly.
-- Enforce on new writes while leaving any existing violations for audited remediation.
ALTER TABLE parking_sessions
    ADD CONSTRAINT ck_parking_session_closure_fields
    CHECK (
        (status <> 'CLOSED' OR (exit_at IS NOT NULL AND closure_type IS NOT NULL))
        AND (status <> 'VOIDED' OR closure_type IS NOT NULL)
    ) NOT VALID;
