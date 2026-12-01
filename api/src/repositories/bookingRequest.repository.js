const { pool } = require("../config/db");

// Booking requests live in the `bookings` table (migration 013). Every status
// change is also written to booking_status_history, in the same transaction.

// event_date is a calendar day: returned as "YYYY-MM-DD" text, never as a JS
// Date, which would shift it by the server's time zone.
const requestColumns = `
    b.id,
    b.status,
    to_char(b.event_date, 'YYYY-MM-DD') AS "eventDate",
    b.guest_count AS "guestCount",
    b.budget,
    b.contact_phone AS "contactPhone",
    b.contact_method AS "contactMethod",
    b.message,
    b.created_at AS "createdAt",
    b.updated_at AS "updatedAt",
    json_build_object(
        'id', v.id,
        'name', v.name,
        'region', v.region,
        'coverUrl', (SELECT m.url FROM venue_media m
                     WHERE m.venue_id = v.id AND m.type = 'photo'
                     ORDER BY m.sort_order, m.created_at LIMIT 1)
    ) AS venue`;

// what the venue's team needs to reach the couple
const coupleColumn = `
    json_build_object('name', u.name, 'email', u.email) AS couple`;

const addHistory = (db, bookingId, fromStatus, toStatus, userId) =>
    db.query(
        `INSERT INTO booking_status_history (booking_id, from_status, to_status, changed_by)
         VALUES ($1, $2, $3, $4)`,
        [bookingId, fromStatus, toStatus, userId]
    );

// `db` must be a transaction client (the request and its first history row
// are saved together). Returns the new id.
const create = async (db, { userId, venueId, eventDate, guestCount, budget, contactPhone, contactMethod, message }) => {
    const result = await db.query(
        `INSERT INTO bookings (user_id, venue_id, event_date, guest_count, budget, contact_phone, contact_method, message)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
         RETURNING id, status`,
        [userId, venueId, eventDate, guestCount, budget, contactPhone, contactMethod, message]
    );
    const { id, status } = result.rows[0];
    await addHistory(db, id, null, status, userId);
    return id;
};

// One request, with what's needed to check who may see or change it.
const findById = async (id, db = pool) => {
    const result = await db.query(
        `SELECT ${requestColumns}, ${coupleColumn},
            b.user_id AS "coupleUserId",
            vo.user_id AS "ownerUserId"
         FROM bookings b
         JOIN venues v ON v.id = b.venue_id
         JOIN venue_owners vo ON vo.id = v.owner_id
         JOIN users u ON u.id = b.user_id
         WHERE b.id = $1`,
        [id]
    );
    return result.rows[0];
};

// The couple's own requests, newest first.
const findByCouple = async (userId, { limit, offset }) => {
    const [rows, count] = await Promise.all([
        pool.query(
            `SELECT ${requestColumns}
             FROM bookings b
             JOIN venues v ON v.id = b.venue_id
             WHERE b.user_id = $1
             ORDER BY b.created_at DESC, b.id
             LIMIT $2 OFFSET $3`,
            [userId, limit, offset]
        ),
        pool.query("SELECT COUNT(*)::int AS total FROM bookings WHERE user_id = $1", [userId])
    ]);
    return { requests: rows.rows, total: count.rows[0].total };
};

// Requests sent to any of this owner's venues, newest first; optional status
// filter. Also counts the ones still "new" across all statuses, whatever the
// filter (the badge on the Requests tab).
const findForOwner = async (ownerUserId, { status }, { limit, offset }) => {
    // "" (the app's "All" filter) means no filter, like leaving it out
    const params = [ownerUserId, status || null];
    const from = `
        FROM bookings b
        JOIN venues v ON v.id = b.venue_id
        JOIN venue_owners vo ON vo.id = v.owner_id
        JOIN users u ON u.id = b.user_id
        WHERE vo.user_id = $1`;
    const matchesFilter = "($2::text IS NULL OR b.status = $2)";

    const [rows, count] = await Promise.all([
        pool.query(
            `SELECT ${requestColumns}, ${coupleColumn}
             ${from} AND ${matchesFilter}
             ORDER BY b.created_at DESC, b.id
             LIMIT $3 OFFSET $4`,
            [...params, limit, offset]
        ),
        pool.query(
            `SELECT COUNT(*) FILTER (WHERE ${matchesFilter})::int AS total,
                    COUNT(*) FILTER (WHERE b.status = 'new')::int AS "newCount"
             ${from}`,
            params
        )
    ]);
    return { requests: rows.rows, total: count.rows[0].total, newCount: count.rows[0].newCount };
};

// Changes the status only if it's still `fromStatus` (so two taps, or an owner
// and the couple at the same moment, can't both apply). `db` must be a
// transaction client. Returns false if the request had changed in between.
const updateStatus = async (db, id, { fromStatus, toStatus, userId }) => {
    const result = await db.query(
        `UPDATE bookings SET status = $3, updated_at = now()
         WHERE id = $1 AND status = $2
         RETURNING id`,
        [id, fromStatus, toStatus]
    );
    if (!result.rows[0]) {
        return false;
    }
    await addHistory(db, id, fromStatus, toStatus, userId);
    return true;
};

// Requests that still matter to a couple: open (new, contacted) or booked.
const countActiveForVenue = async (venueId, db = pool) => {
    const result = await db.query(
        `SELECT COUNT(*)::int AS count FROM bookings
         WHERE venue_id = $1 AND status IN ('new', 'contacted', 'booked')`,
        [venueId]
    );
    return result.rows[0].count;
};

module.exports = {
    countActiveForVenue,
    create,
    findById,
    findByCouple,
    findForOwner,
    updateStatus
};
