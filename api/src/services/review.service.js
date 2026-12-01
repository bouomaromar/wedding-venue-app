const { withTransaction } = require("../config/db");
const reviewRepository = require("../repositories/review.repository");
const venueRepository = require("../repositories/venue.repository");
const { canManage } = require("./venue.service");
const { forbidden, notFound } = require("../utils/AppError");
const { getPagination, toPage } = require("../utils/pagination");
const { isUuid } = require("../utils/validation");
const { todayInLebanon } = require("../utils/dates");

// Reviews: a couple may review a venue once their request there was marked
// "booked" and the wedding day has come (honest reviews come after the event).
// They can edit or delete their own; admins can delete any. Every change
// recomputes the venue's rating average in the same transaction.

const venueNotFound = () => notFound("Venue not found");

// Reviews are visible wherever the venue is: approved venues for everyone,
// others only for their owner and admins (the same rule as the venue page).
const findVisibleVenue = async (venueId, user) => {
    const venue = isUuid(venueId) ? await venueRepository.findOwnership(venueId) : null;
    if (!venue || (venue.status !== "approved" && !canManage(venue, user))) {
        throw venueNotFound();
    }
    return venue;
};

// What the couple may do: review once a booked wedding day has come;
// otherwise `waitUntil` is their next booked date, if any.
const eligibility = async (userId, venueId, now) => {
    const today = todayInLebanon(now);
    const booked = await reviewRepository.findBookedDates(userId, venueId);
    const canReview = booked.some((date) => date <= today);
    return {
        canReview,
        waitUntil: canReview ? null : booked.find((date) => date > today) ?? null
    };
};

const listReviews = async (venueId, user, query) => {
    await findVisibleVenue(venueId, user);
    const pagination = getPagination(query);
    const { reviews, total } = await reviewRepository.findByVenue(venueId, pagination);
    return toPage(reviews, total, pagination);
};

// For the couple's "Your review" box on the venue page:
//   { review, canReview, waitUntil }
// review: theirs or null. canReview: may write (or keep editing) one.
// waitUntil: "YYYY-MM-DD" of a booked wedding still to come, else null.
const getMyReview = async (venueId, user, now = new Date()) => {
    await findVisibleVenue(venueId, user);
    const review = (await reviewRepository.findMine(user.id, venueId)) ?? null;
    if (review) {
        return { review, canReview: true, waitUntil: null };
    }
    return { review: null, ...(await eligibility(user.id, venueId, now)) };
};

// Writes or replaces the couple's review. A first review needs a booked
// wedding whose day has come; editing an existing one is always allowed.
// Returns { review, created }.
const saveMyReview = async (venueId, user, { rating, comment }, now = new Date()) => {
    const venue = await findVisibleVenue(venueId, user);
    if (venue.status !== "approved") {
        throw venueNotFound();
    }

    const existing = await reviewRepository.findMine(user.id, venueId);
    if (!existing) {
        const { canReview, waitUntil } = await eligibility(user.id, venueId, now);
        if (!canReview) {
            throw forbidden(waitUntil
                ? `You can review this venue after your wedding on ${waitUntil}`
                : "Only couples whose wedding the venue booked can review it, after the wedding day");
        }
    }

    const created = await withTransaction(async (client) => {
        await venueRepository.lock(venueId, client);
        const isNew = await reviewRepository.save(client, {
            userId: user.id,
            venueId,
            rating: Number(rating),
            comment: comment?.trim() || null
        });
        await reviewRepository.refreshVenueRating(client, venueId);
        return isNew;
    });
    return { review: await reviewRepository.findMine(user.id, venueId), created };
};

// Deleting a review that isn't there is fine (nothing to do).
const deleteMyReview = async (venueId, user) => {
    if (!isUuid(venueId)) {
        return;
    }
    await withTransaction(async (client) => {
        await venueRepository.lock(venueId, client);
        if (await reviewRepository.removeMine(client, user.id, venueId)) {
            await reviewRepository.refreshVenueRating(client, venueId);
        }
    });
};

// Admins remove abusive or fake reviews.
const removeReview = async (venueId, reviewId) => {
    if (!isUuid(venueId) || !isUuid(reviewId)) {
        throw notFound("Review not found");
    }
    const removed = await withTransaction(async (client) => {
        await venueRepository.lock(venueId, client);
        const done = await reviewRepository.removeById(client, venueId, reviewId);
        if (done) {
            await reviewRepository.refreshVenueRating(client, venueId);
        }
        return done;
    });
    if (!removed) {
        throw notFound("Review not found");
    }
};

module.exports = {
    listReviews,
    getMyReview,
    saveMyReview,
    deleteMyReview,
    removeReview
};
