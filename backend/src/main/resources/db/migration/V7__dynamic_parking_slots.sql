-- Allow dynamic parking slot expansion (S1..S24) while preserving existing data.
DO $$
DECLARE
  c record;
BEGIN
  FOR c IN
    SELECT conname
    FROM pg_constraint
    WHERE conrelid = 'parking_lots'::regclass
      AND contype = 'c'
      AND pg_get_constraintdef(oid) ILIKE '%capacity%'
  LOOP
    EXECUTE format('ALTER TABLE parking_lots DROP CONSTRAINT %I', c.conname);
  END LOOP;

  FOR c IN
    SELECT conname
    FROM pg_constraint
    WHERE conrelid = 'parking_slots'::regclass
      AND contype = 'c'
      AND pg_get_constraintdef(oid) ILIKE '%code%'
  LOOP
    EXECUTE format('ALTER TABLE parking_slots DROP CONSTRAINT %I', c.conname);
  END LOOP;
END $$;

ALTER TABLE parking_lots
  ADD CONSTRAINT ck_parking_lots_capacity CHECK (capacity >= 1 AND capacity <= 24);

ALTER TABLE parking_slots
  ADD CONSTRAINT ck_parking_slots_code CHECK (code ~ '^S[1-9][0-9]*$');
