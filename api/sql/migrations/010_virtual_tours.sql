-- 360° virtual tours: each 360 panorama (venue_media.type = '360') is one
-- room or area of the venue, so it needs a name couples see in the tour
-- ("Garden", "Ballroom"). Photos can use it as an optional caption later.
ALTER TABLE venue_media
    ADD COLUMN title VARCHAR(60);

-- a panorama always has a room name
ALTER TABLE venue_media
    ADD CONSTRAINT chk_venue_media_360_title
    CHECK (type <> '360' OR (title IS NOT NULL AND length(trim(title)) > 0));
