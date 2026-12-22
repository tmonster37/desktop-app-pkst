ALTER TABLE parking_sessions ADD COLUMN entry_plate varchar(10), ADD COLUMN exit_plate varchar(10);
ALTER TABLE access_events ADD COLUMN observed_plate varchar(10);
ALTER TABLE booking_entry_intents ADD COLUMN entry_plate varchar(10);
