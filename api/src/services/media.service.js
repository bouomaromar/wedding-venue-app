const { withTransaction } = require("../config/db");
const mediaRepository = require("../repositories/media.repository");
const venueRepository = require("../repositories/venue.repository");
const { assertCanManage, stagesChanges, needsReview, keepReviewedVersion } = require("./venue.service");
const storage = require("../storage");
const { imageSize } = require("image-size");
const detectImageType = require("../utils/imageType");
const { isUuid } = require("../utils/validation");
const { badRequest, conflict, notFound } = require("../utils/AppError");

const MAX_PHOTOS_PER_VENUE = 20;
const MAX_PANORAMAS_PER_VENUE = 10;

// A 360° photo (equirectangular) is exactly twice as wide as it is tall.
// Allow a little rounding, and a minimum width so it isn't blurry in VR.
const PANORAMA_RATIO = { min: 1.95, max: 2.05 };
const PANORAMA_MIN_WIDTH = 2000;

// Reads width/height from the file. Only called after detectImageType has
// confirmed it's a JPEG/PNG/WebP, so the parser never sees other formats.
const readSize = (buffer) => {
    try {
        return imageSize(buffer);
    } catch {
        return null;
    }
};

// Checks specific to 360° photos. HEIC isn't accepted here because the
// 360 viewer runs in a web view, and not every phone's web view can show HEIC.
const checkPanorama = (buffer, extension) => {
    if (!["jpg", "png", "webp"].includes(extension)) {
        throw badRequest("360° photos must be JPEG, PNG or WebP images");
    }
    const size = readSize(buffer);
    const ratio = size ? size.width / size.height : 0;
    if (!size || ratio < PANORAMA_RATIO.min || ratio > PANORAMA_RATIO.max) {
        throw badRequest("This isn't a 360° photo: a 360° photo is exactly twice as wide as it is tall (for example 4096 × 2048)");
    }
    if (size.width < PANORAMA_MIN_WIDTH) {
        throw badRequest(`360° photos must be at least ${PANORAMA_MIN_WIDTH} pixels wide to look sharp`);
    }
};

// Every function first checks the caller owns the venue (or is an admin),
// using the same check as editing the venue itself.
//
// Moderation: a new photo, a new 360° room or a new room name is content
// couples would see, so an admin approves it first (same rule as editing the
// details):
//   - on a live venue it's staged: couples keep seeing the venue without it
//     until it's approved (migration 016, venueDraft.js)
//   - a rejected venue goes back to "pending" in the same transaction
// Deleting, reordering and tour arrows only rearrange content an admin has
// already seen, so they apply straight away.

const listMedia = (venueId) => mediaRepository.findByVenue(venueId);

// Uploads a normal photo (type "photo") or a 360° room panorama (type "360",
// which needs a room name: `title`).
const uploadMedia = async (venueId, file, { type, title }, user) => {
    const venue = await assertCanManage(venueId, user);

    const extension = detectImageType(file.buffer);
    if (!extension) {
        throw badRequest("Photos must be JPEG, PNG, WebP or HEIC images");
    }

    if (type === "360") {
        checkPanorama(file.buffer, extension);
    }

    const limit = type === "360" ? MAX_PANORAMAS_PER_VENUE : MAX_PHOTOS_PER_VENUE;
    if ((await mediaRepository.countByVenue(venueId, type)) >= limit) {
        throw conflict(type === "360"
            ? `A virtual tour can have at most ${limit} rooms. Delete one to add another.`
            : `A venue can have at most ${limit} photos. Delete one to add another.`);
    }

    const url = await storage.save({ buffer: file.buffer, folder: `venues/${venueId}`, extension });

    try {
        await withTransaction(async (client) => {
            const staged = stagesChanges(venue, user);
            const review = needsReview(venue, user);
            if (review) {
                await keepReviewedVersion(venueId, client);
            }
            await mediaRepository.create(
                { venueId, type, url, title: type === "360" ? title : null, isPending: staged },
                client
            );
            if (staged) {
                await venueRepository.refreshChangesStatus(venueId, { resubmit: true }, client);
            }
            if (review) {
                await venueRepository.sendForReview(venueId, client);
            }
        });
    } catch (error) {
        // don't leave a file on disk that nothing points to
        await storage.remove(url);
        throw error;
    }

    return listMedia(venueId);
};

// Renames a tour room (or captions a photo).
const renameMedia = async (venueId, mediaId, title, user) => {
    const venue = await assertCanManage(venueId, user);

    const media = await listMedia(venueId);
    const item = isUuid(mediaId) ? media.find((entry) => entry.id === mediaId) : null;
    if (!item) {
        throw notFound("Photo not found");
    }
    // saving the same name again changes nothing, so it doesn't need a review
    if (item.title === title) {
        return media;
    }

    await withTransaction(async (client) => {
        // a live room keeps its name for couples until the new one is approved;
        // a room that isn't live yet (staged itself) is simply renamed
        if (stagesChanges(venue, user) && !item.isPending) {
            await mediaRepository.setPendingTitle(venueId, mediaId, title === item.liveTitle ? null : title, client);
            await venueRepository.refreshChangesStatus(venueId, { resubmit: true }, client);
            return;
        }
        const review = needsReview(venue, user);
        if (review) {
            await keepReviewedVersion(venueId, client);
        }
        await mediaRepository.updateTitle(venueId, mediaId, title, client);
        if (stagesChanges(venue, user)) {
            await venueRepository.refreshChangesStatus(venueId, { resubmit: true }, client);
        }
        if (review) {
            await venueRepository.sendForReview(venueId, client);
        }
    });
    return listMedia(venueId);
};

const deleteMedia = async (venueId, mediaId, user) => {
    const venue = await assertCanManage(venueId, user);

    const removed = !isUuid(mediaId) ? null : await withTransaction(async (client) => {
        const row = await mediaRepository.remove(venueId, mediaId, client);
        // deleting the last staged photo or room leaves nothing to review
        if (row && venue.status === "approved") {
            await venueRepository.refreshChangesStatus(venueId, { resubmit: false }, client);
        }
        return row;
    });
    if (!removed) {
        throw notFound("Photo not found");
    }

    await storage.remove(removed.url);
    return listMedia(venueId);
};

// `mediaIds` is the venue's media in the new order; the first one is the cover.
// It must list every item exactly once, so nothing gets lost or duplicated.
const reorderMedia = async (venueId, mediaIds, user) => {
    await assertCanManage(venueId, user);

    const current = await mediaRepository.findByVenue(venueId);
    const currentIds = new Set(current.map((item) => item.id));
    const sameItems = mediaIds.length === currentIds.size
        && new Set(mediaIds).size === mediaIds.length
        && mediaIds.every((id) => currentIds.has(id));

    if (!sameItems) {
        throw badRequest("mediaIds must list each of this venue's photos exactly once");
    }

    await mediaRepository.setOrder(venueId, mediaIds);
    return listMedia(venueId);
};

module.exports = {
    MAX_PHOTOS_PER_VENUE,
    MAX_PANORAMAS_PER_VENUE,
    uploadMedia,
    renameMedia,
    deleteMedia,
    reorderMedia
};
