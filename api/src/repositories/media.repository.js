const { pool } = require("../config/db");

const mediaColumns = `
    id,
    venue_id AS "venueId",
    type,
    url,
    -- the owner's view: a room's new name even before it's approved
    COALESCE(pending_title, title) AS title,
    title AS "liveTitle",
    is_pending AS "isPending",
    (pending_title IS NOT NULL) AS "renamePending",
    sort_order AS "sortOrder",
    created_at AS "createdAt"
`;

// In display order: sort_order first, then oldest first.
const findByVenue = async (venueId, db = pool) => {
    const result = await db.query(
        `SELECT ${mediaColumns}
         FROM venue_media
         WHERE venue_id = $1
         ORDER BY sort_order, created_at, id`,
        [venueId]
    );
    return result.rows;
};

const countByVenue = async (venueId, type, db = pool) => {
    const result = await db.query(
        "SELECT COUNT(*)::int AS total FROM venue_media WHERE venue_id = $1 AND type = $2",
        [venueId, type]
    );
    return result.rows[0].total;
};

// New media goes to the end of the list. `isPending`: added to a live venue,
// hidden from couples until an admin approves it.
const create = async ({ venueId, type, url, title = null, isPending = false }, db = pool) => {
    const result = await db.query(
        `INSERT INTO venue_media (venue_id, type, url, title, is_pending, sort_order)
         VALUES ($1, $2, $3, $4, $5, (SELECT COALESCE(MAX(sort_order) + 1, 0) FROM venue_media WHERE venue_id = $1))
         RETURNING ${mediaColumns}`,
        [venueId, type, url, title, isPending]
    );
    return result.rows[0];
};

// Renames one item, only if it belongs to this venue.
const updateTitle = async (venueId, mediaId, title, db = pool) => {
    const result = await db.query(
        `UPDATE venue_media SET title = $1
         WHERE id = $2 AND venue_id = $3
         RETURNING ${mediaColumns}`,
        [title, mediaId, venueId]
    );
    return result.rows[0];
};

// A new name for a live room, waiting for approval; null drops it (the owner
// went back to the live name).
const setPendingTitle = async (venueId, mediaId, title, db = pool) => {
    await db.query(
        "UPDATE venue_media SET pending_title = $1 WHERE id = $2 AND venue_id = $3",
        [title, mediaId, venueId]
    );
};

// Only deletes media that belongs to this venue, so an id from another
// venue can't be used to delete someone else's photo.
const remove = async (venueId, mediaId, db = pool) => {
    const result = await db.query(
        `DELETE FROM venue_media
         WHERE id = $1 AND venue_id = $2
         RETURNING ${mediaColumns}`,
        [mediaId, venueId]
    );
    return result.rows[0];
};

// Sets sort_order to each id's position in the list (0 = cover).
const setOrder = async (venueId, mediaIds, db = pool) => {
    await db.query(
        `UPDATE venue_media m
         SET sort_order = ordered.position - 1
         FROM unnest($2::uuid[]) WITH ORDINALITY AS ordered(id, position)
         WHERE m.id = ordered.id AND m.venue_id = $1`,
        [venueId, mediaIds]
    );
};

module.exports = {
    findByVenue,
    countByVenue,
    create,
    remove,
    setOrder,
    updateTitle,
    setPendingTitle
};
