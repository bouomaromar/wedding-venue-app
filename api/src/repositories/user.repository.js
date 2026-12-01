const { pool } = require("../config/db");

// Columns safe to send to the client. password_hash is never selected here.
const userColumns = `
    id,
    name,
    email,
    phone,
    role,
    is_active AS "isActive",
    email_verified_at IS NOT NULL AS "emailVerified",
    created_at AS "createdAt"
`;

// Every function takes an optional `db` so a service can pass a transaction client.
const findById = async (id, db = pool) => {
    const result = await db.query(`SELECT ${userColumns} FROM users WHERE id = $1`, [id]);
    return result.rows[0];
};

// Only for login: the one place the password hash leaves the database.
const findByEmailWithPassword = async (email, db = pool) => {
    const result = await db.query(
        `SELECT ${userColumns}, password_hash AS "passwordHash"
         FROM users
         WHERE email = $1`,
        [email]
    );
    return result.rows[0];
};

const create = async ({ name, email, phone, passwordHash, role }, db = pool) => {
    const result = await db.query(
        `INSERT INTO users (name, email, phone, password_hash, role)
         VALUES ($1, $2, $3, $4, $5)
         RETURNING ${userColumns}`,
        [name, email, phone, passwordHash, role]
    );
    return result.rows[0];
};

// For sign-up and verification: the account with this email, locked until the
// transaction ends so two requests for the same email can't interleave.
// `db` must be a transaction client.
const findByEmailForUpdate = async (email, db) => {
    const result = await db.query(`SELECT ${userColumns} FROM users WHERE email = $1 FOR UPDATE`, [email]);
    return result.rows[0];
};

const markEmailVerified = async (id, db) => {
    await db.query("UPDATE users SET email_verified_at = now() WHERE id = $1 AND email_verified_at IS NULL", [id]);
};

// Removes a sign-up nobody ever verified, so the real owner of the email can
// sign up. Such an account can't have signed in, so it owns nothing else
// (its owner profile and code go with it).
const removeUnverified = async (id, db) => {
    await db.query("DELETE FROM users WHERE id = $1 AND email_verified_at IS NULL", [id]);
};

module.exports = {
    findById,
    findByEmailWithPassword,
    findByEmailForUpdate,
    markEmailVerified,
    removeUnverified,
    create
};
