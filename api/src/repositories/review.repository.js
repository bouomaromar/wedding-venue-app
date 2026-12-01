const { pool } = require("../config/db");

// Reviews (migrations 005 and 014): one per couple per venue.

const reviewColumns = `
    r.id,
    r.rating,
    r.comment,
    r.created_at AS "createdAt",
    r.updated_at AS "updatedAt",
    json_build_object('name', u.name) AS author`;

// A venue's reviews, newest first.
const findByVenue = async (venueId, { limit, offset }) => {
    const [rows, count] = await Promise.all([
        pool.query(
            `SELECT ${reviewColumns}
             FROM reviews r JOIN users u ON u.id = r.user_id
             WHERE r.venue_id = $1
             ORDER BY r.created_at DESC, r.id
             LIMIT $2 OFFSET $3`,
            [venueId, limit, offset]
        ),
        pool.query("SELECT COUNT(*)::int AS total FROM reviews WHERE venue_id = $1", [venueId])
    ]);
    return { reviews: rows.rows, total: count.rows[0].total };
};

const findMine = async (userId, venueId, db = pool) => {
    const result = await db.query(
        `SELECT ${reviewColumns}
         FROM reviews r JOIN users u ON u.id = r.user_id
         WHERE r.user_id = $1 AND r.venue_id = $2`,
        [userId, venueId]
    );
    return result.rows[0];
};

// The dates of this couple's weddings at this venue that the venue marked
// "booked", earliest first, as "YYYY-MM-DD" (never JS Dates: no time zone shift).
const findBookedDates = async (userId, venueId) => {
    const result = await pool.query(
        `SELECT to_char(event_date, 'YYYY-MM-DD') AS date
         FROM bookings
         WHERE user_id = $1 AND venue_id = $2 AND status = 'booked'
         ORDER BY event_date`,
        [userId, venueId]
    );
    return result.rows.map((row) => row.date);
};

// Writes the couple's review, or replaces it if they already wrote one.
// `db` must be a transaction client. Returns true if it's a new review.
const save = async (db, { userId, venueId, rating, comment }) => {
    const result = await db.query(
        `INSERT INTO reviews (user_id, venue_id, rating, comment)
         VALUES ($1, $2, $3, $4)
         ON CONFLICT (user_id, venue_id)
         DO UPDATE SET rating = EXCLUDED.rating, comment = EXCLUDED.comment, updated_at = now()
         RETURNING (xmax = 0) AS created`,
        [userId, venueId, rating, comment]
    );
    return result.rows[0].created;
};

const removeMine = async (db, userId, venueId) => {
    const result = await db.query(
        "DELETE FROM reviews WHERE user_id = $1 AND venue_id = $2 RETURNING id",
        [userId, venueId]
    );
    return Boolean(result.rows[0]);
};

const removeById = async (db, venueId, reviewId) => {
    const result = await db.query(
        "DELETE FROM reviews WHERE id = $1 AND venue_id = $2 RETURNING id",
        [reviewId, venueId]
    );
    return Boolean(result.rows[0]);
};

// Recomputes the venue's stored average and count from its reviews, so they
// can never drift. Call in the same transaction as the change, after locking
// the venue (venueRepository.lock), so two saves at once can't race.
const refreshVenueRating = async (db, venueId) => {
    await db.query(
        `UPDATE venues SET
            rating_avg = COALESCE((SELECT ROUND(AVG(rating), 2) FROM reviews WHERE venue_id = $1), 0),
            rating_count = (SELECT COUNT(*) FROM reviews WHERE venue_id = $1)
         WHERE id = $1`,
        [venueId]
    );
};

module.exports = {
    findByVenue,
    findMine,
    findBookedDates,
    save,
    removeMine,
    removeById,
    refreshVenueRating
};
