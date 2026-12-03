const { withTransaction } = require("../config/db");
const { ROLES } = require("../config/constants");
const venueRepository = require("../repositories/venue.repository");
const venueOwnerRepository = require("../repositories/venueOwner.repository");
const mediaRepository = require("../repositories/media.repository");
const lookupRepository = require("../repositories/lookup.repository");
const { parseQuery } = require("./venueSearch/parseQuery");
const { scoreVenue } = require("./venueSearch/scoreVenue");
const { toSnapshot, describeChanges } = require("./venueChanges");
const { DETAIL_FIELDS, publicView, workingView, stagedDetailsFor } = require("./venueDraft");
const bookingRequestRepository = require("../repositories/bookingRequest.repository");
const storage = require("../storage");
const PG = require("../utils/pgErrors");
const { getPagination, toPage } = require("../utils/pagination");
const { isUuid } = require("../utils/validation");
const { badRequest, conflict, forbidden, notFound } = require("../utils/AppError");

const venueNotFound = () => notFound("Venue not found");

// Admins see everything; an owner sees their own venue in any status.
const canManage = (venue, user) =>
    Boolean(user) && (user.role === ROLES.ADMIN || venue.ownerUserId === user.id);

// An owner can hide their price from couples. The real price stays in the
// database (budget searches still use it) but isn't sent to people who
// aren't allowed to see it: they get priceHidden: true and no numbers.
const applyPriceVisibility = (venue, canSeePrice) => {
    if (venue.showPrice || canSeePrice) {
        return { ...venue, priceHidden: false };
    }
    const { priceMin, priceMax, showPrice, ...rest } = venue;
    return { ...rest, priceMin: null, priceMax: null, priceHidden: true };
};

// What the admin compares a live venue's staged changes with: the live
// version, as the last decision left it (rejected changes keep their reason,
// so the admin can check it was fixed).
const liveSnapshot = (venue) => toSnapshot({
    ...publicView(venue),
    status: venue.changesRejectionReason ? "rejected" : "approved",
    rejectionReason: venue.changesRejectionReason
});

// Couples get the live venue only (venueDraft.js). The owner and admins get
// the working version (the live one with the owner's staged changes), with
// the review status and details: why it was rejected, when, hidden prices.
// Admins looking at a pending venue also get `review`: what changed since
// they last approved or rejected it (venueChanges.js).
const toPublicVenue = (venue, user) => {
    if (!canManage(venue, user)) {
        const { ownerUserId, rejectionReason, reviewedAt, reviewedSnapshot, ...live } = publicView(venue);
        return applyPriceVisibility(live, false);
    }
    const { ownerUserId, reviewedSnapshot, ...working } = workingView(venue);
    const isAdminReview = user.role === ROLES.ADMIN && working.status === "pending";
    const review = !isAdminReview ? null
        : working.isLive ? describeChanges(liveSnapshot(venue), working)
        : describeChanges(reviewedSnapshot, working);
    return {
        ...applyPriceVisibility(working, true),
        ...(review && { review })
    };
};

// Review fields are for the owner and admins. "Reviewed before?" only matters
// in the admin's queue ("New venue" vs "Changes to review").
const hideReviewFlag = ({ wasReviewed, reviewStatus, isLive, ...venue }) => venue;

// In the owner's and admin's lists, `status` is the review status: "pending"
// while a live venue's edits wait for review (it stays live, `isLive`).
const toManagedListItem = ({ reviewStatus, ...venue }) => ({ ...venue, status: reviewStatus });

// A venue in a couple's list (favorites): no review flag, prices only if shown.
const toCoupleListItem = (venue) => applyPriceVisibility(hideReviewFlag(venue), false);

const sameIds = (a, b) => a.length === b.length && [...a].sort().join() === [...b].sort().join();

// True when the submitted venue differs from what's saved, so a "Save" with
// no real changes doesn't send an approved venue back for review.
const hasChanges = (current, data) =>
    current.name !== data.name
    || (current.description ?? null) !== data.description
    || current.region !== data.region
    || (current.address ?? null) !== data.address
    || (current.latitude ?? null) !== data.latitude
    || (current.longitude ?? null) !== data.longitude
    || current.capacityMin !== data.capacityMin
    || current.capacityMax !== data.capacityMax
    || current.priceMin !== data.priceMin
    || current.priceMax !== data.priceMax
    || (data.styleIds !== undefined && !sameIds(current.styles.map((s) => s.id), data.styleIds))
    || (data.amenityIds !== undefined && !sameIds(current.amenities.map((a) => a.id), data.amenityIds));

// A style/amenity id that doesn't exist fails the foreign key check.
const translateTagErrors = (error) => {
    if (error.code === PG.FOREIGN_KEY_VIOLATION) {
        return badRequest("One or more style or amenity ids don't exist");
    }
    return error;
};

const getOwnerProfile = async (user) => {
    const owner = await venueOwnerRepository.findByUserId(user.id);
    if (!owner) {
        throw forbidden("Your account has no venue owner profile");
    }
    return owner;
};

// Loads the venue and checks the caller may change it (404 if it doesn't exist, 403 if not theirs).
const assertCanManage = async (id, user) => {
    const venue = isUuid(id) ? await venueRepository.findOwnership(id) : null;
    if (!venue) {
        throw venueNotFound();
    }
    if (!canManage(venue, user)) {
        throw forbidden("You can only manage your own venues");
    }
    return venue;
};

// An owner's (not an admin's) changes go to an admin before couples see them.
// `venue` needs `status` (findOwnership has it).
//   stagesChanges: the venue is live, so the edit is staged beside it and
//                  couples keep the approved version (venueDraft.js)
//   needsReview:   a rejected venue nobody else can see changes in place
//                  and goes back to "pending"
const stagesChanges = (venue, user) => user.role === ROLES.OWNER && venue.status === "approved";
const needsReview = (venue, user) => user.role === ROLES.OWNER && venue.status === "rejected";

// Call inside the transaction, before an owner's change that sends the venue
// for review. Venues reviewed before snapshots existed have none yet, and at
// this moment the venue still matches what the admin last saw, so that's the
// snapshot to compare against. Venues that already have one keep it.
const keepReviewedVersion = async (venueId, client) => {
    const venue = await venueRepository.findById(venueId, client);
    if (venue && !venue.reviewedSnapshot) {
        await venueRepository.saveReviewedSnapshot(venueId, toSnapshot(venue), { onlyIfMissing: true }, client);
    }
};

const saveTags = async (venueId, { styleIds, amenityIds }, client) => {
    if (styleIds) {
        await venueRepository.setStyles(venueId, styleIds, client);
    }
    if (amenityIds) {
        await venueRepository.setAmenities(venueId, amenityIds, client);
    }
};

// Public search. Guests and couples only see approved venues; an admin can
// pass ?status= to see the moderation queue.
const listVenues = async (query, user) => {
    const pagination = getPagination(query);
    const isAdmin = user?.role === ROLES.ADMIN;

    const filters = {
        // an admin's ?status= is the review status (a live venue whose edits
        // wait for review counts as "pending"); everyone else gets live venues
        ...(isAdmin && query.status ? { reviewStatuses: [query.status] } : { statuses: ["approved"] }),
        region: query.region,
        guests: query.guests ? Number(query.guests) : undefined,
        budget: query.budget ? Number(query.budget) : undefined,
        styleId: query.styleId,
        amenityId: query.amenityId,
        featured: query.featured ? query.featured === "true" : undefined,
        search: query.search?.trim()
    };

    // public lists hide hidden prices from everyone but admins
    // (owners see their own prices in "My venues")
    const canSeePrices = isAdmin;

    if (query.q?.trim()) {
        return describeSearch(query.q, filters, pagination, canSeePrices);
    }

    const { venues, total } = await venueRepository.findAll(filters, pagination);
    return toPage(
        venues.map((venue) => applyPriceVisibility(isAdmin ? toManagedListItem(venue) : hideReviewFlag(venue), canSeePrices)),
        total,
        pagination
    );
};

// "Describe your venue" search (GET /venues?q=...).
// 1. parseQuery reads the text: styles/amenities/keywords (for ranking) and
//    region, guest count, budget (strict filters).
// 2. The database returns the venues that pass the strict filters.
// 3. Each one is scored on how many of the wanted features it has; venues
//    with none are left out, the rest are sorted best match first.
// The response adds `understood` (how the text was read) and, per venue,
// `match.reasons` (why it's in the list).
const describeSearch = async (text, filters, pagination, canSeePrices) => {
    const amenityNames = (await lookupRepository.findAllAmenities()).map((amenity) => amenity.name);
    const parsed = parseQuery(text, { amenityNames });

    const strictFilters = {
        ...filters,
        // a region chip the couple tapped beats a place named in the text
        regions: filters.region ? undefined : parsed.regions,
        guests: filters.guests ?? parsed.guests ?? undefined,
        budget: filters.budget ?? parsed.budget ?? undefined
    };

    const candidates = await venueRepository.findSearchCandidates(strictFilters);
    const wantsFeatures = parsed.concepts.length + parsed.sizeHints.length + parsed.priceHints.length + parsed.keywords.length > 0;

    const ranked = candidates
        .map((venue) => ({ venue, match: scoreVenue(venue, parsed) }))
        .filter(({ match }) => !wantsFeatures || match.score > 0)
        // best score first; candidates arrive featured/top-rated first, and
        // JavaScript's sort keeps that order for equal scores
        .sort((a, b) => b.match.score - a.match.score)
        .map(({ venue: { description, address, amenities, createdAt, ...venue }, match }) => ({
            ...applyPriceVisibility(hideReviewFlag(venue), canSeePrices),
            match: {
                // every venue in a budget search fits the budget (SQL already
                // checked, hidden prices included); "Affordable" isn't shown
                // for a hidden price because it would give the price away
                reasons: [
                    ...(strictFilters.budget !== undefined ? ["Fits your budget"] : []),
                    ...match.reasons.filter((reason) => venue.showPrice || canSeePrices || reason !== "Affordable")
                ],
                // share of the wanted features this venue has, 0-100
                percent: match.maxScore > 0 ? Math.round((match.score / match.maxScore) * 100) : null
            }
        }));

    const pageItems = ranked.slice(pagination.offset, pagination.offset + pagination.limit);
    return { ...toPage(pageItems, ranked.length, pagination), understood: parsed.understood };
};

// The signed-in owner's venues, in every status.
const listMyVenues = async (query, user) => {
    const owner = await getOwnerProfile(user);
    const pagination = getPagination(query);
    const { venues, total } = await venueRepository.findAll({ ownerId: owner.id }, pagination);
    return toPage(
        venues.map(({ wasReviewed, ...venue }) => applyPriceVisibility(toManagedListItem(venue), true)),
        total,
        pagination
    );
};

const getVenueById = async (id, user) => {
    const venue = isUuid(id) ? await venueRepository.findById(id) : null;

    // unapproved venues are hidden from everyone except their owner and admins
    if (!venue || (venue.status !== "approved" && !canManage(venue, user))) {
        throw venueNotFound();
    }

    return toPublicVenue(venue, user);
};

// New venues start as "pending" until an admin approves them.
const createVenue = async (data, user) => {
    const owner = await getOwnerProfile(user);

    try {
        const venueId = await withTransaction(async (client) => {
            const id = await venueRepository.create(owner.id, data, client);
            await saveTags(id, data, client);
            return id;
        });
        return getVenueById(venueId, user);
    } catch (error) {
        throw translateTagErrors(error);
    }
};

// An owner's (not an admin's) real change goes to an admin first. A live
// venue's edit is staged beside it, so couples keep the approved version
// (stageVenueEdit). A rejected venue changes in place and goes back to
// "pending": that's how the owner resubmits it after fixing it.
const updateVenue = async (id, data, user) => {
    const venue = await assertCanManage(id, user);
    const current = await venueRepository.findById(id);

    if (stagesChanges(venue, user)) {
        await stageVenueEdit(current, data);
        return getVenueById(id, user);
    }

    const sendForReview = needsReview(venue, user) && hasChanges(current, data);

    try {
        await withTransaction(async (client) => {
            if (sendForReview) {
                await keepReviewedVersion(id, client);
            }
            await venueRepository.update(id, data, { sendForReview }, client);
            await saveTags(id, data, client);
        });
    } catch (error) {
        throw translateTagErrors(error);
    }

    return getVenueById(id, user);
};

// An owner's edit of a live venue: saved beside it, not over it. Couples keep
// the approved details until an admin approves these. Hiding or showing the
// price applies at once (it needs no review).
const stageVenueEdit = async (current, data) => {
    const working = workingView(current);
    const styleIds = data.styleIds ?? working.styles.map((tag) => tag.id);
    const amenityIds = data.amenityIds ?? working.amenities.map((tag) => tag.id);

    const tags = await venueRepository.findTagsByIds(styleIds, amenityIds);
    if (tags.styles.length !== new Set(styleIds).size || tags.amenities.length !== new Set(amenityIds).size) {
        throw badRequest("One or more style or amenity ids don't exist");
    }
    const details = {
        ...Object.fromEntries(DETAIL_FIELDS.map((field) => [field, data[field] ?? null])),
        styles: tags.styles,
        amenities: tags.amenities
    };

    await withTransaction(async (client) => {
        await venueRepository.lock(current.id, client);
        // a "Save" with no real changes leaves the review status alone
        if (hasChanges(working, { ...data, styleIds, amenityIds })) {
            await venueRepository.saveStagedDetails(current.id, stagedDetailsFor(current, details), client);
            await venueRepository.refreshChangesStatus(current.id, { resubmit: true }, client);
        }
        if (data.showPrice !== undefined && data.showPrice !== current.showPrice) {
            await venueRepository.updateShowPrice(current.id, data.showPrice, client);
        }
    });
};

// The admin's decision on a live venue's staged changes. Approving copies the
// staged details into the live venue and publishes staged photos, rooms and
// room names; rejecting leaves the live venue as it is. Either way couples
// never lose the venue.
const moderateStagedChanges = async (venue, { status, reason, isFeatured }, user) => {
    if (status === "pending") {
        throw badRequest("This venue's changes are already waiting for review");
    }
    await withTransaction(async (client) => {
        await venueRepository.lock(venue.id, client);
        if (status === "rejected") {
            await venueRepository.rejectStagedChanges(venue.id, reason, user.id, client);
        } else {
            const staged = venue.pendingDetails;
            if (staged) {
                await venueRepository.update(venue.id, staged, {}, client);
                await venueRepository.setStyles(venue.id, staged.styles.map((tag) => tag.id), client);
                await venueRepository.setAmenities(venue.id, staged.amenities.map((tag) => tag.id), client);
            }
            await venueRepository.publishStagedChanges(venue.id, user.id, client);
            const approved = await venueRepository.findById(venue.id, client);
            await venueRepository.saveReviewedSnapshot(venue.id, toSnapshot(approved), {}, client);
        }
        if (isFeatured !== undefined) {
            await venueRepository.updateModeration(venue.id, { isFeatured }, user.id, client);
        }
    });
};

// Approving or rejecting also records what the venue looks like now, so if
// the owner changes it later the admin sees only what's different. (Featuring
// alone isn't a review, so it doesn't.)
const moderateVenue = async (id, changes, user) => {
    const current = isUuid(id) ? await venueRepository.findById(id) : null;
    if (current?.changesStatus && changes.status) {
        await moderateStagedChanges(current, changes, user);
        return getVenueById(id, user);
    }

    const updatedId = !isUuid(id) ? null : await withTransaction(async (client) => {
        const updated = await venueRepository.updateModeration(id, changes, user.id, client);
        if (updated && (changes.status === "approved" || changes.status === "rejected")) {
            const venue = await venueRepository.findById(id, client);
            await venueRepository.saveReviewedSnapshot(id, toSnapshot(venue), {}, client);
        }
        return updated;
    });
    if (!updatedId) {
        throw venueNotFound();
    }
    return getVenueById(id, user);
};

const deleteVenue = async (id, user) => {
    await assertCanManage(id, user);

    // the media rows go with the venue (ON DELETE CASCADE), but the files
    // don't, so note them first and delete them once the venue is gone
    const media = await mediaRepository.findByVenue(id);

    // Booking requests go with the venue (migration 013), but a couple must
    // never lose an open or booked request without being told, so those block
    // the delete: the owner declines them first, and the couple sees it.
    // Checked and deleted in one transaction, with the venue locked, so no
    // request can arrive in between.
    await withTransaction(async (client) => {
        await venueRepository.lock(id, client);
        const active = await bookingRequestRepository.countActiveForVenue(id, client);
        if (active > 0) {
            const one = active === 1;
            throw conflict(
                `This venue has ${active} open or booked ${one ? "request" : "requests"}. `
                + `Mark ${one ? "it" : "them"} declined in Requests first, so the ${one ? "couple knows" : "couples know"}, then delete the venue.`
            );
        }
        await venueRepository.remove(id, client);
    });

    // best effort: a file left behind wastes space but breaks nothing
    await Promise.allSettled(media.map((item) => storage.remove(item.url)));
};

module.exports = {
    listVenues,
    listMyVenues,
    getVenueById,
    createVenue,
    updateVenue,
    moderateVenue,
    deleteVenue,
    assertCanManage,
    stagesChanges,
    needsReview,
    keepReviewedVersion,
    toCoupleListItem,
    canManage
};
