-- What a venue looked like the last time an admin approved or rejected it.
-- When the owner changes it and it comes back for review, the API compares
-- the venue with this snapshot so the admin sees exactly what changed
-- (services/venueChanges.js builds and reads it).
-- NULL: never reviewed yet (a new venue), or reviewed before this column
-- existed; for those the API takes the snapshot just before the owner's first
-- change, when the venue still matches what the admin last saw.

ALTER TABLE venues
    ADD COLUMN reviewed_snapshot JSONB;
