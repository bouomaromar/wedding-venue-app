-- Edits to a live venue wait for an admin without taking the venue down.
--
-- Before: an owner's edit to an approved venue set it back to "pending", so
-- couples lost it until an admin looked. Now an approved venue stays live
-- exactly as the admin approved it, and the owner's edits are kept beside it
-- ("staged") until an admin approves them (copied into the live venue) or
-- rejects them (the live venue stays as it is). Venues that were never
-- approved still change in place, as before: nobody but the owner sees them.
--
-- Couples' queries read only the live columns and rows; the staged ones are
-- read only for the owner and admins (services/venueDraft.js).

ALTER TABLE venues
    -- the owner's version of the details and tags, while it differs from the
    -- live one: { name, description, region, address, latitude, longitude,
    -- capacityMin, capacityMax, priceMin, priceMax, styles: [{ id, name }],
    -- amenities: [{ id, name }] }
    ADD COLUMN pending_details JSONB,
    -- 'pending': staged changes wait for an admin; 'rejected': an admin turned
    -- them down (the owner can fix and save again); NULL: nothing staged
    ADD COLUMN changes_status VARCHAR(10)
        CHECK (changes_status IN ('pending', 'rejected')),
    -- why the admin last rejected the staged changes. Kept when the owner
    -- sends them again, so the admin can check it was fixed; cleared once
    -- they're approved or nothing is staged any more.
    ADD COLUMN changes_rejection_reason TEXT,
    -- only a live venue has a live version to protect
    ADD CONSTRAINT chk_venues_changes_only_when_live
        CHECK (changes_status IS NULL OR status = 'approved'),
    ADD CONSTRAINT chk_venues_changes_rejection_reason
        CHECK (changes_rejection_reason IS NULL OR changes_status IS NOT NULL),
    ADD CONSTRAINT chk_venues_rejected_changes_say_why
        CHECK (changes_status IS DISTINCT FROM 'rejected' OR changes_rejection_reason IS NOT NULL);

-- the admin's queue lists live venues with changes waiting
CREATE INDEX idx_venues_changes_status ON venues(changes_status) WHERE changes_status IS NOT NULL;

ALTER TABLE venue_media
    -- added to a live venue and not approved yet: couples don't see it
    ADD COLUMN is_pending BOOLEAN NOT NULL DEFAULT FALSE,
    -- a new room name for a live room, not approved yet: couples keep the
    -- current title until it is
    ADD COLUMN pending_title VARCHAR(60)
        CHECK (pending_title IS NULL OR length(trim(pending_title)) > 0);
