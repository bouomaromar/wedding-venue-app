const { pool } = require("../config/db");

// Codes sent to verify an email (migration 015): one live code per account.

// Stores a new code, replacing any earlier one (attempts start again).
const save = async (db, { userId, codeHash, expiresAt }) => {
    await db.query(
        `INSERT INTO email_verification_codes (user_id, code_hash, expires_at, attempts, sent_at)
         VALUES ($1, $2, $3, 0, now())
         ON CONFLICT (user_id)
         DO UPDATE SET code_hash = EXCLUDED.code_hash, expires_at = EXCLUDED.expires_at, attempts = 0, sent_at = now()`,
        [userId, codeHash, expiresAt]
    );
};

// The account's code, locked until the transaction ends (so two guesses at
// once can't both use the same attempt). `db` must be a transaction client.
const findForUpdate = async (db, userId) => {
    const result = await db.query(
        `SELECT code_hash AS "codeHash", expires_at AS "expiresAt", attempts, sent_at AS "sentAt"
         FROM email_verification_codes
         WHERE user_id = $1
         FOR UPDATE`,
        [userId]
    );
    return result.rows[0];
};

const countAttempt = async (db, userId) => {
    await db.query("UPDATE email_verification_codes SET attempts = attempts + 1 WHERE user_id = $1", [userId]);
};

const remove = async (db, userId) => {
    await db.query("DELETE FROM email_verification_codes WHERE user_id = $1", [userId]);
};

// When the last code was sent (null if none): for the resend cooldown.
const findSentAt = async (userId, db = pool) => {
    const result = await db.query("SELECT sent_at AS \"sentAt\" FROM email_verification_codes WHERE user_id = $1", [userId]);
    return result.rows[0]?.sentAt ?? null;
};

module.exports = { save, findForUpdate, countAttempt, remove, findSentAt };
