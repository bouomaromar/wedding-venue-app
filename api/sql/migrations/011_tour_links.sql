-- 360° tour phase 2: arrows between spots, so couples can "walk" through the
-- venue. Each 360° photo (venue_media.type = '360') is one spot someone can
-- stand at; a link is an arrow shown in spot A that takes you to spot B.
--
-- yaw/pitch say where the arrow sits in spot A's photo, in radians, the way
-- the 360 viewer measures directions:
--   yaw   0 .. 2π    left/right, 0 = the middle of the photo
--   pitch -π/2 .. π/2  up/down, 0 = straight ahead, negative = towards the floor
-- Arrows are one-way: the way back is its own arrow, placed in spot B,
-- because the doorway is in a different direction there.

-- lets tour_links check that both spots belong to the link's venue
ALTER TABLE venue_media
    ADD CONSTRAINT uq_venue_media_id_venue UNIQUE (id, venue_id);

CREATE TABLE tour_links (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    venue_id        UUID NOT NULL REFERENCES venues(id) ON DELETE CASCADE,
    from_media_id   UUID NOT NULL,
    to_media_id     UUID NOT NULL,
    yaw             DOUBLE PRECISION NOT NULL CHECK (yaw >= 0 AND yaw < 2 * pi()),
    pitch           DOUBLE PRECISION NOT NULL CHECK (pitch >= -pi() / 2 AND pitch <= pi() / 2),
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),

    -- both spots must be media of this same venue; deleting a spot deletes
    -- every arrow to or from it
    FOREIGN KEY (from_media_id, venue_id) REFERENCES venue_media(id, venue_id) ON DELETE CASCADE,
    FOREIGN KEY (to_media_id, venue_id) REFERENCES venue_media(id, venue_id) ON DELETE CASCADE,

    CONSTRAINT chk_tour_links_not_self CHECK (from_media_id <> to_media_id),
    -- one arrow per direction; placing it again moves it
    CONSTRAINT uq_tour_links_from_to UNIQUE (from_media_id, to_media_id)
);

CREATE INDEX idx_tour_links_venue_id ON tour_links(venue_id);
CREATE INDEX idx_tour_links_to_media_id ON tour_links(to_media_id);
