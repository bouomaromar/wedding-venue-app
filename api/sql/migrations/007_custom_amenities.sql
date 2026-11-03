-- Owners can add their own amenities (e.g. "Infinity Pool") when the built-in
-- list doesn't cover something. They join the shared list so couples can
-- filter by them and the recommendation engine can match on them.
--
-- created_by: NULL for the built-in amenities, otherwise the user who added it,
-- so an admin can review what owners added.

ALTER TABLE amenities
    ADD COLUMN created_by UUID REFERENCES users(id) ON DELETE SET NULL,
    ADD COLUMN created_at TIMESTAMPTZ NOT NULL DEFAULT now();

-- "pool", "Pool" and "POOL" are the same amenity
CREATE UNIQUE INDEX uq_amenities_name_lower ON amenities (lower(name));
