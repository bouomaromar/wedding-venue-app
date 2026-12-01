const { pool } = require("../config/db");

// A couple's saved venues (table from migration 005). The list itself, with
// venue details, is venueRepository.findFavorites.

// Saving twice is fine: the second time changes nothing.
const add = async (userId, venueId) => {
    await pool.query(
        `INSERT INTO favorites (user_id, venue_id) VALUES ($1, $2)
         ON CONFLICT (user_id, venue_id) DO NOTHING`,
        [userId, venueId]
    );
};

const remove = async (userId, venueId) => {
    await pool.query("DELETE FROM favorites WHERE user_id = $1 AND venue_id = $2", [userId, venueId]);
};

// Just the ids, so the app can fill in every heart on Explore with one request.
const findIds = async (userId) => {
    const result = await pool.query(
        "SELECT venue_id AS id FROM favorites WHERE user_id = $1 ORDER BY created_at DESC",
        [userId]
    );
    return result.rows.map((row) => row.id);
};

module.exports = { add, remove, findIds };
