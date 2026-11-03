const { pool } = require("../config/db");

// Lists used for filtering and recommendations: style tags (fixed) and
// amenities (built-in plus the ones owners added).

const findAllStyles = async () => {
    const result = await pool.query("SELECT id, name FROM style_tags ORDER BY name");
    return result.rows;
};

const findAllAmenities = async () => {
    const result = await pool.query("SELECT id, name FROM amenities ORDER BY lower(name)");
    return result.rows;
};

// Matching ignores upper/lower case, like the unique index in migration 007.
const findAmenityByName = async (name) => {
    const result = await pool.query("SELECT id, name FROM amenities WHERE lower(name) = lower($1)", [name]);
    return result.rows[0];
};

// Inserts the amenity, or does nothing if one with the same name (in any case)
// already exists. Returns the new row, or undefined if it already existed.
const createAmenity = async (name, createdBy) => {
    const result = await pool.query(
        `INSERT INTO amenities (name, created_by)
         VALUES ($1, $2)
         ON CONFLICT DO NOTHING
         RETURNING id, name`,
        [name, createdBy]
    );
    return result.rows[0];
};

module.exports = {
    findAllStyles,
    findAllAmenities,
    findAmenityByName,
    createAmenity
};
