-- Bookings become booking requests.
-- There is no availability calendar: a couple fills in a form (wedding date,
-- guests, budget, how to reach them), the venue's team contacts them privately
-- and arranges everything outside the app, and only updates the request's status:
--   new        sent by the couple, not handled yet
--   contacted  the venue got in touch
--   booked     they agreed
--   declined   the venue can't do it
--   cancelled  the couple withdrew it (final)
-- Nothing created bookings before this migration, but it keeps any rows anyway.

-- no calendar, so two couples may ask for the same date; the venue decides
DROP INDEX IF EXISTS uq_bookings_confirmed_venue_date;

ALTER TABLE bookings DROP CONSTRAINT IF EXISTS bookings_status_check;
UPDATE bookings
SET status = CASE status WHEN 'pending' THEN 'new' WHEN 'confirmed' THEN 'booked' ELSE status END;
ALTER TABLE bookings
    ALTER COLUMN status SET DEFAULT 'new',
    ADD CONSTRAINT bookings_status_check
        CHECK (status IN ('new', 'contacted', 'booked', 'declined', 'cancelled'));

ALTER TABLE bookings RENAME COLUMN notes TO message;

-- budget is required by the API; NULL only for rows older than this migration
ALTER TABLE bookings
    ADD COLUMN budget          INTEGER CHECK (budget > 0),
    ADD COLUMN contact_phone   VARCHAR(30),
    ADD COLUMN contact_method  VARCHAR(10) NOT NULL DEFAULT 'call'
        CHECK (contact_method IN ('call', 'whatsapp', 'email'));

UPDATE bookings b SET contact_phone = COALESCE(u.phone, '')
FROM users u
WHERE u.id = b.user_id AND b.contact_phone IS NULL;
ALTER TABLE bookings ALTER COLUMN contact_phone SET NOT NULL;

-- deleting a venue removes the requests sent to it (they used to block the delete)
ALTER TABLE bookings
    DROP CONSTRAINT bookings_venue_id_fkey,
    ADD CONSTRAINT bookings_venue_id_fkey
        FOREIGN KEY (venue_id) REFERENCES venues(id) ON DELETE CASCADE;

-- one open request per couple per venue, so owners don't get duplicates;
-- once it's booked, declined or cancelled the couple may ask again
CREATE UNIQUE INDEX uq_bookings_open_request
    ON bookings(user_id, venue_id)
    WHERE status IN ('new', 'contacted');

-- the owner's list: newest requests for their venues first
CREATE INDEX idx_bookings_venue_created ON bookings(venue_id, created_at DESC);
