// Fills the database with reference data (style tags, amenities) and demo
// accounts and venues, so the app has something to show right away.
// Safe to run more than once: it skips the demo data if it already exists.
//
//   npm run db:seed

const fs = require("fs");
const path = require("path");
const bcrypt = require("bcryptjs");
const env = require("../src/config/env");
const { pool, withTransaction } = require("../src/config/db");
const { ROLES } = require("../src/config/constants");

const SEEDS_DIR = path.join(__dirname, "..", "sql", "seeds");
const SALT_ROUNDS = 10;
const DEMO_PASSWORD = "Password123!";

const demoUsers = [
    { name: "Admin", email: "admin@demo.lb", role: ROLES.ADMIN },
    { name: "Cedar Events", email: "owner@demo.lb", role: ROLES.OWNER, phone: "+961 3 000 000" },
    { name: "Rami & Lara", email: "couple@demo.lb", role: ROLES.COUPLE }
];

// placeholder photos until real venue media is uploaded to storage
const photo = (seed) => `https://picsum.photos/seed/${seed}/1200/800`;

const demoVenues = [
    {
        name: "Cedar Garden Estate",
        description: "Open-air garden venue surrounded by old olive trees, with an indoor hall as a backup.",
        region: "Mount Lebanon",
        address: "Broummana",
        latitude: 33.8820, longitude: 35.6200,
        capacityMin: 100, capacityMax: 450,
        priceMin: 15000, priceMax: 40000,
        isFeatured: true,
        styles: ["Garden", "Mountain View"],
        amenities: ["Parking", "Valet", "Outdoor Ceremony Area", "Indoor Backup", "Bridal Suite"],
        media: [{ type: "photo", url: photo("cedar-garden") }]
    },
    {
        name: "Batroun Shore Club",
        description: "Beachfront terrace for sunset ceremonies, steps from the old port.",
        region: "North Lebanon",
        address: "Batroun",
        latitude: 34.2553, longitude: 35.6581,
        capacityMin: 80, capacityMax: 300,
        priceMin: 12000, priceMax: 30000,
        isFeatured: false,
        styles: ["Beach", "Modern"],
        amenities: ["Parking", "Sound System", "Outdoor Ceremony Area", "Generator"],
        media: [{ type: "photo", url: photo("batroun-shore") }]
    },
    {
        name: "Gemmayzeh Rooftop",
        description: "City-view rooftop in the heart of Beirut for smaller, modern weddings.",
        region: "Beirut",
        address: "Gemmayzeh",
        latitude: 33.8950, longitude: 35.5150,
        capacityMin: 40, capacityMax: 180,
        priceMin: 8000, priceMax: 20000,
        isFeatured: false,
        styles: ["Rooftop", "Modern"],
        amenities: ["Valet", "Sound System", "In-house Catering"],
        media: [{ type: "photo", url: photo("gemmayzeh-rooftop") }]
    },
    {
        name: "Deir el Qamar Palace",
        description: "Restored Ottoman-era stone palace with arched courtyards.",
        region: "Mount Lebanon",
        address: "Deir el Qamar",
        latitude: 33.6960, longitude: 35.5630,
        capacityMin: 150, capacityMax: 600,
        priceMin: 25000, priceMax: 60000,
        isFeatured: true,
        styles: ["Heritage", "Ballroom"],
        amenities: ["Parking", "Bridal Suite", "Accommodation", "Generator", "In-house Catering"],
        media: [{ type: "photo", url: photo("deir-palace") }]
    }
];

// Past weddings that venues booked, so reviews can be shown in a demo:
// reviews open once a booked wedding day has come. Rami & Lara's has no review
// yet (write one live); Nour & Karim already reviewed theirs.
// `venues` lists names to try in order; the first approved one found is used,
// so this works on a fresh database (the demo venues) and on one whose demo
// venues were replaced by real ones (Lamar Venue, Cedars Venue).
const demoReviewCouple = { name: "Nour & Karim", email: "couple2@demo.lb", role: ROLES.COUPLE };
const pastWeddings = [
    {
        email: "couple@demo.lb", venues: ["Cedar Garden Estate", "Lamar Venue"],
        date: "2026-09-19", guests: 280, budget: 30000
    },
    {
        email: "couple2@demo.lb", venues: ["Cedar Garden Estate", "Lamar Venue"],
        date: "2026-06-13", guests: 350, budget: 38000,
        review: { rating: 5, comment: "A magical evening, and the team handled everything. Our guests still talk about it." }
    },
    {
        email: "couple2@demo.lb", venues: ["Batroun Shore Club", "Cedars Venue"],
        date: "2025-08-23", guests: 150, budget: 22000,
        review: { rating: 4, comment: "Beautiful sunset ceremony and lovely food. Parking was a bit tight." }
    }
];

const runSqlSeeds = async () => {
    const files = fs.readdirSync(SEEDS_DIR).filter((file) => file.endsWith(".sql")).sort();

    for (const file of files) {
        await pool.query(fs.readFileSync(path.join(SEEDS_DIR, file), "utf8"));
        console.log(`  ran ${file}`);
    }
};

const seedDemoData = async () => {
    const existing = await pool.query("SELECT 1 FROM users WHERE email = $1", [demoUsers[0].email]);
    if (existing.rowCount > 0) {
        console.log("  demo data already present, skipping");
        return;
    }

    const passwordHash = await bcrypt.hash(DEMO_PASSWORD, SALT_ROUNDS);

    await withTransaction(async (client) => {
        const userIds = {};
        for (const user of demoUsers) {
            const result = await client.query(
                `INSERT INTO users (name, email, phone, password_hash, role, email_verified_at)
                 VALUES ($1, $2, $3, $4, $5, now())
                 RETURNING id`,
                [user.name, user.email, user.phone ?? null, passwordHash, user.role]
            );
            userIds[user.role] = result.rows[0].id;
        }

        const owner = demoUsers.find((user) => user.role === ROLES.OWNER);
        const ownerResult = await client.query(
            `INSERT INTO venue_owners (user_id, company_name, contact_email, contact_phone)
             VALUES ($1, $2, $3, $4)
             RETURNING id`,
            [userIds[ROLES.OWNER], owner.name, owner.email, owner.phone]
        );
        const ownerId = ownerResult.rows[0].id;

        for (const venue of demoVenues) {
            const result = await client.query(
                `INSERT INTO venues (owner_id, name, description, region, address, latitude, longitude,
                                     capacity_min, capacity_max, price_min, price_max, status, is_featured)
                 VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, 'approved', $12)
                 RETURNING id`,
                [ownerId, venue.name, venue.description, venue.region, venue.address, venue.latitude,
                    venue.longitude, venue.capacityMin, venue.capacityMax, venue.priceMin, venue.priceMax,
                    venue.isFeatured]
            );
            const venueId = result.rows[0].id;

            await client.query(
                `INSERT INTO venue_styles (venue_id, style_id)
                 SELECT $1, id FROM style_tags WHERE name = ANY($2::text[])`,
                [venueId, venue.styles]
            );
            await client.query(
                `INSERT INTO venue_amenities (venue_id, amenity_id)
                 SELECT $1, id FROM amenities WHERE name = ANY($2::text[])`,
                [venueId, venue.amenities]
            );

            for (const [index, media] of venue.media.entries()) {
                await client.query(
                    "INSERT INTO venue_media (venue_id, type, url, sort_order) VALUES ($1, $2, $3, $4)",
                    [venueId, media.type, media.url, index]
                );
            }
        }
    });

    console.log(`  created ${demoUsers.length} demo accounts and ${demoVenues.length} venues`);
    console.log(`  demo logins: ${demoUsers.map((user) => user.email).join(", ")} / password: ${DEMO_PASSWORD}`);
};

// Runs every time, also on databases seeded before reviews existed; each part
// is skipped if it's already there, so running the seed again adds nothing.
const seedDemoReviews = async () => {
    const passwordHash = await bcrypt.hash(DEMO_PASSWORD, SALT_ROUNDS);
    const report = [];

    await withTransaction(async (client) => {
        await client.query(
            `INSERT INTO users (name, email, password_hash, role, email_verified_at) VALUES ($1, $2, $3, $4, now())
             ON CONFLICT (email) DO NOTHING`,
            [demoReviewCouple.name, demoReviewCouple.email, passwordHash, demoReviewCouple.role]
        );

        for (const wedding of pastWeddings) {
            const couple = await client.query("SELECT id FROM users WHERE email = $1", [wedding.email]);
            if (couple.rowCount === 0) {
                report.push(`skipped ${wedding.email}'s past wedding: no account with that email`);
                continue;
            }
            // the first approved venue on the list, in the list's order
            const venue = await client.query(
                `SELECT v.id, v.name, vo.user_id AS "ownerUserId"
                 FROM venues v JOIN venue_owners vo ON vo.id = v.owner_id
                 WHERE v.status = 'approved' AND v.name = ANY($1::text[])
                 ORDER BY array_position($1::text[], v.name::text), v.created_at
                 LIMIT 1`,
                [wedding.venues]
            );
            if (venue.rowCount === 0) {
                report.push(`skipped ${wedding.email}'s past wedding: none of these approved venues exist: ${wedding.venues.join(", ")}`);
                continue;
            }
            const ids = { userId: couple.rows[0].id, venueId: venue.rows[0].id, ownerUserId: venue.rows[0].ownerUserId };
            const where = `${wedding.email} at ${venue.rows[0].name}`;

            const exists = await client.query(
                "SELECT 1 FROM bookings WHERE user_id = $1 AND venue_id = $2 AND event_date = $3",
                [ids.userId, ids.venueId, wedding.date]
            );
            if (exists.rowCount === 0) {
                const booking = await client.query(
                    `INSERT INTO bookings (user_id, venue_id, event_date, guest_count, budget, contact_phone, contact_method, status)
                     VALUES ($1, $2, $3, $4, $5, '+961 3 000 001', 'whatsapp', 'booked')
                     RETURNING id`,
                    [ids.userId, ids.venueId, wedding.date, wedding.guests, wedding.budget]
                );
                await client.query(
                    `INSERT INTO booking_status_history (booking_id, from_status, to_status, changed_by)
                     VALUES ($1, NULL, 'new', $2), ($1, 'new', 'booked', $3)`,
                    [booking.rows[0].id, ids.userId, ids.ownerUserId]
                );
                report.push(`added a booked past wedding (${wedding.date}) for ${where}`);
            }

            if (wedding.review) {
                const review = await client.query(
                    `INSERT INTO reviews (user_id, venue_id, rating, comment) VALUES ($1, $2, $3, $4)
                     ON CONFLICT (user_id, venue_id) DO NOTHING
                     RETURNING id`,
                    [ids.userId, ids.venueId, wedding.review.rating, wedding.review.comment]
                );
                if (review.rowCount > 0) {
                    report.push(`added a ${wedding.review.rating}-star review by ${where}`);
                }
            }

            // same calculation as reviewRepository.refreshVenueRating
            await client.query(
                `UPDATE venues SET
                    rating_avg = COALESCE((SELECT ROUND(AVG(rating), 2) FROM reviews WHERE venue_id = $1), 0),
                    rating_count = (SELECT COUNT(*) FROM reviews WHERE venue_id = $1)
                 WHERE id = $1`,
                [ids.venueId]
            );
        }
    });

    for (const line of report) {
        console.log(`  ${line}`);
    }
    if (report.length === 0) {
        console.log("  demo past weddings and reviews already present");
    }
};

const main = async () => {
    if (env.nodeEnv === "production") {
        console.error("Refusing to seed demo data into production");
        process.exitCode = 1;
        return;
    }

    try {
        console.log("Seeding...");
        await runSqlSeeds();
        await seedDemoData();
        await seedDemoReviews();
        console.log("Done.");
    } catch (error) {
        console.error(`Seeding failed: ${error.message}`);
        process.exitCode = 1;
    } finally {
        await pool.end();
    }
};

main();
