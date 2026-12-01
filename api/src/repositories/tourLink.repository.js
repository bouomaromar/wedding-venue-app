const { pool } = require("../config/db");

const linkColumns = `
    id,
    from_media_id AS "fromMediaId",
    to_media_id AS "toMediaId",
    yaw,
    pitch
`;

const findByVenue = async (venueId, db = pool) => {
    const result = await db.query(
        `SELECT ${linkColumns}
         FROM tour_links
         WHERE venue_id = $1
         ORDER BY created_at, id`,
        [venueId]
    );
    return result.rows;
};

// How many arrows a spot already shows (not counting the one being moved).
const countFrom = async (fromMediaId, exceptToMediaId, db = pool) => {
    const result = await db.query(
        "SELECT COUNT(*)::int AS total FROM tour_links WHERE from_media_id = $1 AND to_media_id <> $2",
        [fromMediaId, exceptToMediaId]
    );
    return result.rows[0].total;
};

// Adds the arrow, or moves it if this spot already has one to that spot.
const upsert = async ({ venueId, fromMediaId, toMediaId, yaw, pitch }, db = pool) => {
    const result = await db.query(
        `INSERT INTO tour_links (venue_id, from_media_id, to_media_id, yaw, pitch)
         VALUES ($1, $2, $3, $4, $5)
         ON CONFLICT (from_media_id, to_media_id)
         DO UPDATE SET yaw = EXCLUDED.yaw, pitch = EXCLUDED.pitch
         RETURNING ${linkColumns}`,
        [venueId, fromMediaId, toMediaId, yaw, pitch]
    );
    return result.rows[0];
};

// Only deletes an arrow of this venue.
const remove = async (venueId, linkId, db = pool) => {
    const result = await db.query(
        `DELETE FROM tour_links
         WHERE id = $1 AND venue_id = $2
         RETURNING ${linkColumns}`,
        [linkId, venueId]
    );
    return result.rows[0];
};

module.exports = {
    findByVenue,
    countFrom,
    upsert,
    remove
};
