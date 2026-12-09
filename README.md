# Wedding Venue Booking App

CSIS290 senior project: Omar Bouomar (A2212459), Ihsan Adraa (A2020163).

Couples in Lebanon browse wedding venues, describe the venue they want in their own words, preview venues through 360° tours, save favorites and send booking requests. Venue owners manage their venues and answer booking requests from the same mobile app.

This repository holds both parts: the API (`api/`, Node.js + Express + PostgreSQL) and the mobile app (`mobile/`, React Native + Expo) for couples, venue owners and admins. Every module follows the same pattern, so a new one is built the same way (see [Adding a module](#adding-a-module)).

```
wedding-venue-app/
├── api/                    Node.js + Express + PostgreSQL (hand-written SQL)
│   ├── sql/migrations/     numbered .sql files that build the 18 tables
│   ├── sql/seeds/          style tags and amenities
│   ├── scripts/            migrate.js, seed.js
│   └── src/
│       ├── config/         env, database pool, constants
│       ├── routes/         URL → middleware → controller
│       ├── controllers/    HTTP in/out only
│       ├── services/       business rules and permission checks
│       ├── repositories/   SQL queries (the only place SQL lives)
│       ├── validators/     input checks, return a list of messages
│       ├── middleware/     auth, roles, validation, rate limit, errors
│       └── utils/          AppError, pagination, shared checks
└── mobile/                 React Native + Expo
    └── src/
        ├── navigation/     root navigator, couple tabs, owner tabs
        ├── screens/        one file per screen
        ├── components/     reusable UI (VenueCard, Button, TextField...)
        ├── api/            one function per API call + token handling
        ├── hooks/          useFetch, useForm, useAsyncAction, useVenues...
        ├── store/          auth state (AuthProvider, useAuth)
        └── theme/          colours, spacing, type
```

## Running it locally

You need **Node.js 20+**, **PostgreSQL**, and the **Expo Go** app on your phone (from the App Store / Google Play, kept up to date so it supports this project's Expo SDK).

### 1. API

```bash
cd api
npm install
cp .env.example .env          # Windows: copy .env.example .env
```

Fill in `.env` with your PostgreSQL password and a JWT secret (the file shows how to generate one). Create an empty database named `wedding_venues` (in pgAdmin, or `createdb -U postgres wedding_venues`), then:

```bash
npm run db:migrate            # creates the tables
npm run db:seed               # style tags, amenities, demo accounts and venues
npm run dev                   # starts the API on http://localhost:3000 and restarts on save
```

Check it works: open http://localhost:3000/health and http://localhost:3000/api/v1/venues in a browser.

Demo accounts (password `Password123!` for all of them):

| Email | Role |
|---|---|
| `couple@demo.lb` | couple (Rami & Lara): a past booked wedding ready to review (Cedar Garden Estate, or Lamar Venue) |
| `couple2@demo.lb` | couple (Nour & Karim): has already reviewed two venues |
| `owner@demo.lb` | venue owner (owns the 4 demo venues) |
| `admin@demo.lb` | admin |

`npm run db:reset` wipes the database and runs migrate + seed again (refused when `NODE_ENV=production`).

### 2. Mobile app

```bash
cd mobile
npm install
cp .env.example .env          # Windows: copy .env.example .env
```

You don't need a `.env` for the app: it finds the API by itself, using the address of the laptop running Expo (the one in the QR code) with port 3000, so it keeps working when the laptop's IP changes. Only create `mobile/.env` (see `.env.example`) for tunnel mode or an API on another machine. Then:

```bash
npx expo start
```

Scan the QR code with Expo Go (Android) or the Camera app (iOS). The phone and the laptop must be on the same Wi-Fi.

If the app says it can't reach the server: check the API terminal is running, delete any old `mobile/.env` with a fixed IP, restart with `npx expo start -c`, and allow Node.js through the Windows firewall on private networks. If the campus Wi-Fi blocks device-to-device traffic, use a phone hotspot.

## How the API works

Every request goes **route → middleware → controller → service → repository**, the same layering as the CSIS279 course project:

- **route** lists the URLs and which middleware runs first (login required? which role? validate the body).
- **controller** reads the request, calls one service function, sends the response. No SQL, no rules.
- **service** holds the business rules: ownership checks, transactions, turning database errors into clear messages.
- **repository** holds the SQL. Every value goes in through `$1, $2` placeholders, never pasted into the SQL text, which prevents SQL injection.

Conventions every endpoint follows:

- Base URL `/api/v1`. JSON in and out.
- **Errors** always look like `{ "error": { "code": "...", "message": "...", "details": [...] } }`. Services `throw` an `AppError` (`notFound()`, `forbidden()`, `conflict()`...) and the error middleware sends it. Express 5 forwards errors from async handlers by itself, so controllers need no try/catch.
- **Lists** take `?page=&limit=` (default 20, max 50) and return `{ data, page, limit, total, totalPages }`.
- **Auth**: login returns an access token (15 minutes) and a refresh token (7 days, stored hashed in `refresh_tokens`). The app sends `Authorization: Bearer <accessToken>`. When it expires, the app calls `/auth/refresh` automatically. Each refresh token works once (rotation); reusing an old one ends all of that user's sessions.
- **Roles**: `couple`, `owner`, `admin`. `requireRole(...)` checks the role; services check ownership (an owner can only change their own venues).

### Endpoints built so far

| Method | Path | Who | What |
|---|---|---|---|
| POST | `/auth/register` | anyone | sign up as `couple` (default) or `owner` (needs `companyName`). Emails a 6-digit code and answers `{ verificationRequired: true, email, emailSent }`, with no session yet. An email that's already confirmed gives 409; one that was signed up but never confirmed is replaced (so a stranger can't keep the real owner out) |
| POST | `/auth/verify-email` | anyone | `{ email, code }`: the right code confirms the email and signs in (answers like login). Codes last 15 minutes and allow 5 tries |
| POST | `/auth/resend-code` | anyone | `{ email }`: a new code, at most one a minute; same answer whether or not the email has an account |
| POST | `/auth/login` | anyone | returns `{ user, accessToken, refreshToken }`; an account whose email isn't confirmed gets 403 `EMAIL_NOT_VERIFIED` (only after the right password) |
| POST | `/auth/refresh` | anyone | `{ refreshToken }` → new token pair |
| POST | `/auth/logout` | anyone | `{ refreshToken }` → revokes it |
| GET | `/auth/me` | signed in | current user (+ `ownerProfile` for owners) |
| GET | `/venues` | anyone | approved venues; filters `region`, `guests`, `budget`, `styleId`, `amenityId`, `featured`, `search`. Admins can add `status=pending` / `approved` / `rejected` (the review status: a live venue whose edits wait for review counts as `pending`) |
| GET | `/venues?q=...` | anyone | **describe-your-venue search**: free text such as "outdoor garden near the mountains for 200 guests, budget 30k, with parking". Returns venues ranked best match first, each with `match: { percent, reasons }`, plus `understood` (how the text was read). Can be combined with the other filters |
| GET | `/venues/mine` | owner | own venues in every status |
| GET | `/venues/:id` | anyone | details with styles, amenities, media, contact, tour arrows (`tourLinks`). Couples get the approved version; the owner and admins get it with the owner's changes waiting for review, plus `status` (the review status) and `isLive`. Never-approved venues only for their owner and admins |
| POST | `/venues` | owner | create (starts as `pending`); optional `showPrice: false` hides the price from couples |
| PUT | `/venues/:id` | owner of it, admin | update; `styleIds` / `amenityIds` replace the lists when sent. When the **owner** really changes an approved venue, the change waits for an admin while couples keep the approved version; a rejected venue goes back to `pending` (a save with no changes does neither). See *Review rule* below |
| PATCH | `/venues/:id/status` | admin | `{ status, isFeatured, reason }` approve / reject / feature; rejecting needs a `reason` (5–500 chars) that the owner sees. On a live venue with changes waiting, approve puts the changes live and reject turns them down (the venue stays live either way) |
| DELETE | `/venues/:id` | owner of it, admin | refused with 409 while the venue has open or booked requests (decline them first, so the couples know); declined and cancelled requests are deleted with it |
| POST | `/venues/:id/media` | owner of it, admin | upload one file (multipart field `file`, max 10 MB). Optional field `type`: `photo` (default; JPEG/PNG/WebP/HEIC, 20 per venue) or `360` (a room of the virtual tour; needs field `title`, JPEG/PNG/WebP, 2:1 shape, at least 2000 px wide, 10 per venue). Returns the venue's media list. An **owner's** upload to a live venue waits for approval (`isPending`), hidden from couples; on a rejected venue it sends it back to `pending` |
| PUT | `/venues/:id/media/order` | owner of it, admin | `{ mediaIds }` in the new order; the first photo is the cover, the first 360° photo is where the tour starts |
| PATCH | `/venues/:id/media/:mediaId` | owner of it, admin | `{ title }`: rename a 360° room. An **owner's** new name for a live room waits for approval (couples keep the old name until then; `renamePending`); on a rejected venue it sends it back to `pending`. The same name again changes nothing |
| POST | `/venues/:id/tour-links` | owner of it, admin | `{ fromMediaId, toMediaId, yaw, pitch }` (radians): an arrow in one 360° room that walks to another; placing it again moves it; max 6 per room. Returns all the venue's arrows |
| DELETE | `/venues/:id/tour-links/:linkId` | owner of it, admin | remove an arrow |
| DELETE | `/venues/:id/media/:mediaId` | owner of it, admin | delete a photo or room and its file |
| GET | `/favorites` | couple | saved venues, most recent first (only live ones; a venue an admin takes down comes back by itself once it's approved again) |
| GET | `/favorites/ids` | couple | just the saved venue ids, to fill in every heart |
| PUT / DELETE | `/favorites/:venueId` | couple | save / unsave a venue (204; repeating either is fine) |
| POST | `/booking-requests` | couple | `{ venueId, eventDate: "YYYY-MM-DD", guestCount, budget, contactPhone, contactMethod: call / whatsapp / email, message? }` for an approved venue. The date can't be in the past (Lebanon's date) or more than 5 years ahead. One open request per couple per venue (409 otherwise) |
| GET | `/booking-requests/mine` | couple | own requests with their venue and status |
| PATCH | `/booking-requests/:id/cancel` | couple who sent it | while it's `new` or `contacted` |
| GET | `/booking-requests/received` | owner | requests for any of their venues, with the couple's name, email and phone; optional `?status=`; also returns `newCount` (unhandled, whatever the filter) for the tab badge |
| PATCH | `/booking-requests/:id/status` | owner of the venue | `{ status: contacted / booked / declined }`, in any order; a request the couple cancelled can't be changed |
| GET | `/venues/:id/reviews` | anyone who can see the venue | its reviews, newest first: `rating` (1–5), `comment`, `author.name`, dates. The average and count are on the venue itself (`ratingAvg`, `ratingCount`) |
| GET | `/venues/:id/reviews/mine` | couple | `{ review, canReview, waitUntil }`: their review (or null), whether they may write one, and the date of a booked wedding still to come |
| PUT | `/venues/:id/reviews/mine` | couple | `{ rating, comment? }` writes their review (201) or replaces it (200). A first review needs a request there marked `booked` whose wedding day has come (403 otherwise) |
| DELETE | `/venues/:id/reviews/mine` | couple | delete their own review (204, also if there was none) |
| DELETE | `/venues/:id/reviews/:reviewId` | admin | remove an abusive or fake review |
| GET | `/styles`, `/amenities`, `/regions` | anyone | lists for filters and forms |
| POST | `/amenities` | owner, admin | `{ name }` add an amenity; returns the existing one (200) if the name matches in any case, else 201 |
| GET | `/health` (no `/api/v1`) | anyone | API and database status |
| GET | `/uploads/...` (no `/api/v1`) | anyone | uploaded photo files |
| GET | `/viewer/#{tour}` (no `/api/v1`) | anyone | the 360° tour page the app opens in a WebView |

**Emails:** one account per email, whatever the capitals: the API lowercases emails, and the database refuses anything that isn't stored lowercase (migration 015), so `Omar@gmail.com` can't sit next to `omar@gmail.com` even if added by a script or by hand. New accounts confirm their email with a 6-digit code before they can sign in (`services/emailVerification.service.js`); accounts that existed before count as confirmed. Only an HMAC of each code is stored. Sending is set in `api/.env`: `MAIL_TRANSPORT=console` (default) prints each email in the API's terminal, so on your laptop you copy the code from there; `MAIL_TRANSPORT=smtp` really sends it through Gmail (with an App Password) or Brevo, see `.env.example`. The API refuses to start in production without real sending.

**Booking requests (no calendar):** a couple picks a date and fills in a form (guests, budget, phone, how to reach them, a message). There's no availability calendar and no double-booking check: the venue's team contacts the couple privately, arranges everything outside the app, and only records how it went (`new` → `contacted` → `booked` or `declined`; the couple can cancel while it's open). The couple follows it in the Bookings tab; owners handle them in the Requests tab, which can call, WhatsApp or email the couple directly. Every status change is written to `booking_status_history`. Someone else's request answers 404, so request ids can't be probed.

**Reviews:** a couple may review a venue once a request there was marked `booked` and the wedding day has come (Lebanon's date), one review per couple per venue, which they can edit or delete. Every change recomputes `venues.rating_avg` / `rating_count` from the reviews in the same transaction, with the venue's row locked, so two reviews saved at once can't leave a wrong average. For demos, `npm run db:seed` adds past booked weddings: `couple2@demo.lb` (Nour & Karim) has reviewed two venues, and `couple@demo.lb` can write a review live. It uses Cedar Garden Estate and Batroun Shore Club, or Lamar Venue and Cedars Venue if those demo venues are gone (the first approved venue on each list in `scripts/seed.js`). This step also runs on databases seeded earlier, never adds anything twice, and says what it added or skipped.

**Review rule:** anything new that couples would see goes to an admin first, but an approved venue never disappears while it waits (migration 016, `api/src/services/venueDraft.js`). When an owner (not an admin) edits the details, uploads a photo or 360° room, or renames a room of a **live** venue, the change is *staged* beside it: new details in `venues.pending_details`, new media with `venue_media.is_pending`, new room names in `venue_media.pending_title`, and `venues.changes_status` becomes `pending`. Couples keep seeing the approved version, including in search; the owner and admins see the version with the changes. Approving copies the changes into the live venue; rejecting keeps the live venue as it is and shows the owner the reason, so they can fix it and save again. If the owner undoes every change, nothing is left to review. A venue that was never approved changes in place and goes back to `pending` when the owner fixes it after a rejection. Deleting media, changing the order or cover, placing tour arrows and hiding the price only rearrange content an admin has already seen, so they apply at once (an arrow to a room that isn't approved yet stays hidden from couples). The app says all this before the owner saves.

**What changed (for the admin):** when an admin approves or rejects a venue, the API saves what it looks like at that moment (`venues.reviewed_snapshot`). When a venue waits for review, `GET /venues/:id` gives admins a `review` object: either `{ isNew: true }` (never reviewed) or the last decision, its reason, and a `changes` list (details with before/after, styles and amenities added/removed, new photos, a new cover, 360° rooms added/removed/renamed). For a live venue the comparison is between the approved version and the owner's changes. The app shows it above Approve / Reject ("Approve changes" / "Reject changes" for a live venue), and the queue marks each venue "New venue" or "Changes to review". It compares two versions rather than logging every edit, so a change the owner undid doesn't show. Built in `api/src/services/venueChanges.js` (unit-tested in `api/test/venueChanges.test.js`).

**360° tours:** `api/public/viewer/` is a small web page built on [Photo Sphere Viewer](https://photo-sphere-viewer.js.org) (MIT). The app passes the rooms and arrows in the address after `#` (format at the top of `viewer.js`). In **tour** mode (Virtual Tour plugin) couples look around, tap arrows on the floor to walk from room to room (each arrow shows the next room's name; arrows pointing nearly the same way are spaced out along the floor so they don't overlap), go back with a "Back to …" button that remembers the rooms visited, open a strip of rooms to jump anywhere, zoom, and look around by moving the phone. In **edit** mode the owner sees a crosshair and a "Place arrow here" button, and existing arrows as labels; the page tells the app what was tapped (`place`, `link-tap`) and the app saves it through the API. Venue details include the arrows as `tourLinks`. The libraries are served from `node_modules`, so the page needs no internet access. Next steps: VR headset mode, a floor-plan mini-map, then Gaussian-splat 3D tours with Spark.

**Photo storage:** uploaded files are saved in `api/uploads/` (ignored by git) and served at `/uploads/...`. The type is checked from the file's bytes, not the name the phone sends, and files get random names. Everything goes through `api/src/storage/`, so moving to cloud storage (S3 / Cloudflare R2 + CDN, as in the design document) means writing one adapter file and changing `storage/index.js`.

## How the describe-your-venue search works

`api/src/services/venueSearch/` reads what a couple types, with no external AI service:

1. **`vocabulary.js`**: the words couples use, mapped to the database's style tags and amenities ("nature" means Garden / Mountain View / Outdoor Ceremony Area, "sea" means Beach, "getting ready" means Bridal Suite…), plus Lebanese place names mapped to regions. Teach it a new word by adding it here.
2. **`parseQuery.js`**: finds the budget ("30k", "$25,000"), guest count ("200 guests"), places, and the vocabulary phrases (longest first, so "sea view" isn't read as "view"). Owner-added amenities are matched too. Leftover words become keywords.
3. **`scoreVenue.js`**: region, guests and budget are strict filters (done in SQL). Every other wish adds points: a matching style 3, an amenity 2, a size/price hint 2, a keyword found in the description 1. Venues matching none are left out; the rest are sorted best first, with the reasons shown on each card.

This is the same content-based approach the recommendation engine will use. Run the unit tests with `npm test` in `api/`.

## Adding a module

Reviews and booking requests are complete examples to copy (`review.*` and `bookingRequest.*` in each folder of `api/src/`). Each module has:

1. **Validator** in `api/src/validators/`: returns a list of messages; an empty list means valid.
2. **Repository** in `api/src/repositories/`: SQL only, `$1` placeholders, functions take a `db` so they can run inside a transaction.
3. **Service** in `api/src/services/`: rules and permissions; changes that touch several rows run in one `withTransaction`.
4. **Controller** in `api/src/controllers/`: thin, reads the request and sends the answer.
5. **Route** in `api/src/routes/`, mounted in `api/src/routes/index.js`.
6. **App**: an API file in `mobile/src/api/`, a hook in `mobile/src/hooks/`, and the screens.

Built: accounts, venues with admin review, describe-your-venue search, photos and 360° tours, favorites, booking requests, couples' reviews. Still to build: notifications (e.g. tell the owner about a new request), Gaussian splat tours, admin review of owner-added amenities. The couple's "For You" tab and the owner's "Blocked dates" tab were removed: the describe-your-venue search covers recommendations, and venues arrange dates privately.

## Changes from the original ERD

The migrations fix gaps between the ERD and the system design document. Update the ERD diagram to match:

| Table | Change |
|---|---|
| `users` | added `role` (couple / owner / admin) and `is_active` |
| `venue_owners` | added `user_id` (unique) so owners sign in as users |
| `refresh_tokens` | **new**: hashed refresh tokens, so sessions can be revoked |
| `venues` | added `description`, `latitude`, `longitude`, `price_min`, `price_max`, `status` (pending / approved / rejected), `rating_avg`, `rating_count`, `updated_at` |
| `amenities`, `venue_amenities` | **new** (were in the design doc, missing from the ERD) |
| `venue_availability` | **new**: owner-blocked dates (not used by the app: venues arrange dates privately with the couple) |
| `bookings` | added `notes`, `updated_at`; partial unique index stops two confirmed bookings for the same venue and date |
| `booking_status_history` | **new**: audit trail of status changes |
| `reviews` | one review per couple per venue (unique `user_id, venue_id`); migration 014 added `updated_at`, no blank comments (NULL instead), and an index for the newest-first list |
| `favorites` | **new** |
| `user_preferences` | one row per user; added `region`, `updated_at`; free-text `preferred_style` replaced by the `user_preference_styles` bridge table to `style_tags` |
| `venue_media` (migration 010) | added `title` (the room name; required for `360` media) |
| `tour_links` (migration 011) | new: arrows between 360° rooms (from, to, yaw, pitch); both rooms must belong to the same venue, and deleting a room deletes its arrows |
| `venues` (migration 009) | added `show_price` (default true). When false, couples get "Price on request" (no numbers in any response), but the price is still used for budget filters and searches |
| `users` (migration 015) | emails must be stored lowercase without spaces (so they're unique whatever the capitals); added `email_verified_at` (existing accounts count as verified) |
| `email_verification_codes` (migration 015) | **new**: one live code per account, stored as an HMAC, with expiry, tries and when it was sent |
| `bookings` (migration 013) | now **booking requests**: added `budget`, `contact_phone`, `contact_method` (call / whatsapp / email); `notes` renamed `message`; statuses `new` / `contacted` / `booked` / `declined` / `cancelled`; the one-confirmed-booking-per-date index is gone (no calendar); one open request per couple per venue; deleted with their venue |
| `venues`, `venue_media` (migration 016) | owner edits to a live venue wait beside it: `venues.pending_details` (JSONB), `changes_status` (pending / rejected), `changes_rejection_reason`; `venue_media.is_pending`, `pending_title`. Only a live venue can have them (CHECK) |
| `venues` (migration 012) | added `reviewed_snapshot` (JSONB): the venue as it was when last approved or rejected, so admins see what changed since |
| `venues` (migration 008) | added `rejection_reason` (required when rejected, cleared otherwise), `reviewed_at`, `reviewed_by` |
| `amenities` | added `created_by` (NULL = built-in, otherwise the owner who added it) and `created_at`; names unique ignoring case (migration 007) |

That makes 18 tables: 14 from the design document plus `refresh_tokens`, `user_preference_styles`, `tour_links` and `email_verification_codes`. All primary keys are UUIDs generated by PostgreSQL. Prices are whole US dollars for the whole event.
