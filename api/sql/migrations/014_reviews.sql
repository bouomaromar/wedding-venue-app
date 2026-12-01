-- Reviews (table from migration 005: one per couple per venue, rating 1-5).
-- A couple may review a venue once their request there was marked "booked"
-- and the wedding day has come. They can edit or delete their review; admins
-- can delete any review. venues.rating_avg / rating_count are recomputed in
-- the same transaction as every change (services/review.service.js).

ALTER TABLE reviews
    ADD COLUMN updated_at TIMESTAMPTZ NOT NULL DEFAULT now();

-- comments are optional, but an empty one is stored as NULL, not ""
ALTER TABLE reviews
    ADD CONSTRAINT reviews_comment_not_blank CHECK (comment IS NULL OR length(btrim(comment)) > 0);

-- the venue page lists the newest reviews first
DROP INDEX IF EXISTS idx_reviews_venue_id;
CREATE INDEX idx_reviews_venue_created ON reviews(venue_id, created_at DESC);
