const { pool } = require("../config/db");

// Fields shown in lists (search results, "my venues").
const listColumns = `
    v.id,
    v.name,
    v.region,
    v.capacity_min AS "capacityMin",
    v.capacity_max AS "capacityMax",
    v.price_min AS "priceMin",
    v.price_max AS "priceMax",
    v.show_price AS "showPrice",
    v.status,
    v.is_featured AS "isFeatured",
    v.rating_avg::float AS "ratingAvg",
    v.rating_count AS "ratingCount",
    (v.reviewed_snapshot IS NOT NULL) AS "wasReviewed",
    (SELECT m.url FROM venue_media m
     WHERE m.venue_id = v.id AND m.type = 'photo'
     ORDER BY m.sort_order, m.created_at
     LIMIT 1) AS "coverUrl",
    COALESCE((SELECT json_agg(st.name ORDER BY st.name)
              FROM venue_styles vs JOIN style_tags st ON st.id = vs.style_id
              WHERE vs.venue_id = v.id), '[]') AS styles
`;

// Turns the filters into a WHERE clause with numbered $ placeholders, so user
// input is always sent as a parameter and never pasted into the SQL text.
const buildWhere = (filters) => {
    const conditions = [];
    const params = [];
    const add = (sql, value) => {
        params.push(value);
        conditions.push(sql.replace("?", `$${params.length}`));
    };

    if (filters.statuses) add("v.status = ANY(?::text[])", filters.statuses);
    if (filters.ownerId) add("v.owner_id = ?", filters.ownerId);
    if (filters.region) add("v.region = ?", filters.region);
    if (filters.regions?.length) add("v.region = ANY(?::text[])", filters.regions);
    if (filters.guests) {
        add("v.capacity_min <= ?", filters.guests);
        add("v.capacity_max >= ?", filters.guests);
    }
    if (filters.budget !== undefined) add("v.price_min <= ?", filters.budget);
    if (filters.styleId) {
        add("EXISTS (SELECT 1 FROM venue_styles vs WHERE vs.venue_id = v.id AND vs.style_id = ?)", filters.styleId);
    }
    if (filters.amenityId) {
        add("EXISTS (SELECT 1 FROM venue_amenities va WHERE va.venue_id = v.id AND va.amenity_id = ?)", filters.amenityId);
    }
    if (filters.featured !== undefined) add("v.is_featured = ?", filters.featured);
    if (filters.search) {
        // escape LIKE wildcards so "%" in a search box is a literal percent sign
        const escaped = filters.search.replace(/[\\%_]/g, (char) => `\\${char}`);
        add("v.name ILIKE ?", `%${escaped}%`);
    }

    return {
        where: conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "",
        params
    };
};

// For the description search: every venue that passes the strict filters,
// with the extra fields needed to score it (description, address, amenity
// names). Scoring happens in JavaScript (services/venueSearch). The cap keeps
// one request cheap; with more venues than that, pre-filter harder in SQL.
const SEARCH_CANDIDATE_LIMIT = 500;

const findSearchCandidates = async (filters) => {
    const { where, params } = buildWhere(filters);
    const result = await pool.query(
        `SELECT ${listColumns},
            v.description,
            v.address,
            v.created_at AS "createdAt",
            COALESCE((SELECT json_agg(a.name ORDER BY a.name)
                      FROM venue_amenities va JOIN amenities a ON a.id = va.amenity_id
                      WHERE va.venue_id = v.id), '[]') AS amenities
         FROM venues v
         ${where}
         ORDER BY v.is_featured DESC, v.rating_avg DESC, v.created_at DESC, v.id
         LIMIT ${SEARCH_CANDIDATE_LIMIT}`,
        params
    );
    return result.rows;
};

const findAll = async (filters, { limit, offset }) => {
    const { where, params } = buildWhere(filters);
    const limitIndex = params.length + 1;

    const [rows, count] = await Promise.all([
        pool.query(
            `SELECT ${listColumns}
             FROM venues v
             ${where}
             ORDER BY v.is_featured DESC, v.rating_avg DESC, v.created_at DESC, v.id
             LIMIT $${limitIndex} OFFSET $${limitIndex + 1}`,
            [...params, limit, offset]
        ),
        pool.query(`SELECT COUNT(*)::int AS total FROM venues v ${where}`, params)
    ]);

    return { venues: rows.rows, total: count.rows[0].total };
};

// A couple's saved venues, most recently saved first. Only live venues: one
// that's taken down for review disappears until it's approved again, and
// comes back by itself (the favorite is kept).
const findFavorites = async (userId, { limit, offset }) => {
    const [rows, count] = await Promise.all([
        pool.query(
            `SELECT ${listColumns}
             FROM favorites f
             JOIN venues v ON v.id = f.venue_id
             WHERE f.user_id = $1 AND v.status = 'approved'
             ORDER BY f.created_at DESC, v.id
             LIMIT $2 OFFSET $3`,
            [userId, limit, offset]
        ),
        pool.query(
            `SELECT COUNT(*)::int AS total
             FROM favorites f JOIN venues v ON v.id = f.venue_id
             WHERE f.user_id = $1 AND v.status = 'approved'`,
            [userId]
        )
    ]);
    return { venues: rows.rows, total: count.rows[0].total };
};

// Everything the venue details screen needs, in one query.
const findById = async (id, db = pool) => {
    const result = await db.query(
        `SELECT
            v.id,
            v.name,
            v.description,
            v.region,
            v.address,
            v.latitude::float AS latitude,
            v.longitude::float AS longitude,
            v.capacity_min AS "capacityMin",
            v.capacity_max AS "capacityMax",
            v.price_min AS "priceMin",
            v.price_max AS "priceMax",
            v.show_price AS "showPrice",
            v.status,
            v.rejection_reason AS "rejectionReason",
            v.reviewed_at AS "reviewedAt",
            v.reviewed_snapshot AS "reviewedSnapshot",
            v.is_featured AS "isFeatured",
            v.rating_avg::float AS "ratingAvg",
            v.rating_count AS "ratingCount",
            v.created_at AS "createdAt",
            v.updated_at AS "updatedAt",
            vo.user_id AS "ownerUserId",
            json_build_object(
                'id', vo.id,
                'companyName', vo.company_name,
                'contactEmail', vo.contact_email,
                'contactPhone', vo.contact_phone
            ) AS owner,
            COALESCE((SELECT json_agg(json_build_object('id', st.id, 'name', st.name) ORDER BY st.name)
                      FROM venue_styles vs JOIN style_tags st ON st.id = vs.style_id
                      WHERE vs.venue_id = v.id), '[]') AS styles,
            COALESCE((SELECT json_agg(json_build_object('id', a.id, 'name', a.name) ORDER BY a.name)
                      FROM venue_amenities va JOIN amenities a ON a.id = va.amenity_id
                      WHERE va.venue_id = v.id), '[]') AS amenities,
            COALESCE((SELECT json_agg(json_build_object('id', m.id, 'type', m.type, 'url', m.url, 'title', m.title, 'sortOrder', m.sort_order)
                                      ORDER BY m.sort_order, m.created_at)
                      FROM venue_media m
                      WHERE m.venue_id = v.id), '[]') AS media,
            COALESCE((SELECT json_agg(json_build_object('id', l.id, 'fromMediaId', l.from_media_id,
                                                        'toMediaId', l.to_media_id, 'yaw', l.yaw, 'pitch', l.pitch)
                                      ORDER BY l.created_at, l.id)
                      FROM tour_links l
                      WHERE l.venue_id = v.id), '[]') AS "tourLinks"
         FROM venues v
         JOIN venue_owners vo ON vo.id = v.owner_id
         WHERE v.id = $1`,
        [id]
    );
    return result.rows[0];
};

// Just enough to check who may change a venue.
const findOwnership = async (id) => {
    const result = await pool.query(
        `SELECT v.id, v.status, vo.user_id AS "ownerUserId"
         FROM venues v
         JOIN venue_owners vo ON vo.id = v.owner_id
         WHERE v.id = $1`,
        [id]
    );
    return result.rows[0];
};

const create = async (ownerId, venue, db = pool) => {
    const result = await db.query(
        `INSERT INTO venues (owner_id, name, description, region, address, latitude, longitude,
                             capacity_min, capacity_max, price_min, price_max, show_price)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, COALESCE($12, TRUE))
         RETURNING id`,
        [ownerId, venue.name, venue.description, venue.region, venue.address, venue.latitude,
            venue.longitude, venue.capacityMin, venue.capacityMax, venue.priceMin, venue.priceMax, venue.showPrice ?? null]
    );
    return result.rows[0].id;
};

// `sendForReview`: an owner changed an approved or rejected venue, so it goes
// back to "pending" (hidden from couples) until an admin looks again.
const update = async (id, venue, { sendForReview = false } = {}, db = pool) => {
    const result = await db.query(
        `UPDATE venues SET
            status = CASE WHEN $12 THEN 'pending' ELSE status END,
            rejection_reason = CASE WHEN $12 THEN NULL ELSE rejection_reason END,
            name = $1,
            description = $2,
            region = $3,
            address = $4,
            latitude = $5,
            longitude = $6,
            capacity_min = $7,
            capacity_max = $8,
            price_min = $9,
            price_max = $10,
            show_price = COALESCE($13, show_price),
            updated_at = now()
         WHERE id = $11
         RETURNING id`,
        [venue.name, venue.description, venue.region, venue.address, venue.latitude, venue.longitude,
            venue.capacityMin, venue.capacityMax, venue.priceMin, venue.priceMax, id, sendForReview, venue.showPrice ?? null]
    );
    return result.rows[0]?.id;
};

// An owner added content couples would see (a photo, a 360° room, a new room
// name) to an approved or rejected venue: back to "pending" until an admin
// looks again, like an edit of its details. Already-pending venues are left as they are.
const sendForReview = async (id, db = pool) => {
    await db.query(
        `UPDATE venues SET status = 'pending', rejection_reason = NULL, updated_at = now()
         WHERE id = $1 AND status <> 'pending'`,
        [id]
    );
};

// Replace the venue's tags with exactly this list.
const setStyles = async (venueId, styleIds, db = pool) => {
    await db.query("DELETE FROM venue_styles WHERE venue_id = $1", [venueId]);
    await db.query(
        `INSERT INTO venue_styles (venue_id, style_id)
         SELECT DISTINCT $1::uuid, tag_id FROM unnest($2::uuid[]) AS tag_id`,
        [venueId, styleIds]
    );
};

const setAmenities = async (venueId, amenityIds, db = pool) => {
    await db.query("DELETE FROM venue_amenities WHERE venue_id = $1", [venueId]);
    await db.query(
        `INSERT INTO venue_amenities (venue_id, amenity_id)
         SELECT DISTINCT $1::uuid, tag_id FROM unnest($2::uuid[]) AS tag_id`,
        [venueId, amenityIds]
    );
};

// Approve / reject / feature. A status change records which admin reviewed
// it and when; the reason is kept only for "rejected", and a rejected venue
// is never featured.
const updateModeration = async (id, { status, isFeatured, reason }, adminId, db = pool) => {
    const result = await db.query(
        `UPDATE venues SET
            status = COALESCE($1, status),
            rejection_reason = CASE
                WHEN $1 IS NULL THEN rejection_reason
                WHEN $1 = 'rejected' THEN $3
                ELSE NULL
            END,
            is_featured = CASE
                WHEN COALESCE($1, status) = 'rejected' THEN FALSE
                ELSE COALESCE($2, is_featured)
            END,
            reviewed_at = CASE WHEN $1 IS NULL THEN reviewed_at ELSE now() END,
            reviewed_by = CASE WHEN $1 IS NULL THEN reviewed_by ELSE $5::uuid END,
            updated_at = now()
         WHERE id = $4
         RETURNING id`,
        [status ?? null, isFeatured ?? null, reason ?? null, id, adminId]
    );
    return result.rows[0]?.id;
};

// What the venue looked like when an admin approved or rejected it
// (services/venueChanges.js). `onlyIfMissing` keeps an existing snapshot:
// used for venues reviewed before snapshots existed.
const saveReviewedSnapshot = async (id, snapshot, { onlyIfMissing = false } = {}, db = pool) => {
    await db.query(
        `UPDATE venues SET reviewed_snapshot = $2
         WHERE id = $1 AND ($3 = FALSE OR reviewed_snapshot IS NULL)`,
        [id, JSON.stringify(snapshot), onlyIfMissing]
    );
};

// Locks the venue's row until the transaction ends. Used so nothing (e.g. a
// new booking request) attaches to a venue while it's checked and deleted, and
// so two reviews saved at once can't overwrite each other's rating average.
const lock = async (id, db) => {
    await db.query("SELECT id FROM venues WHERE id = $1 FOR UPDATE", [id]);
};

const remove = async (id, db = pool) => {
    const result = await db.query("DELETE FROM venues WHERE id = $1 RETURNING id", [id]);
    return result.rows[0]?.id;
};

module.exports = {
    findAll,
    findFavorites,
    findSearchCandidates,
    findById,
    findOwnership,
    create,
    update,
    sendForReview,
    setStyles,
    setAmenities,
    updateModeration,
    saveReviewedSnapshot,
    lock,
    remove
};
