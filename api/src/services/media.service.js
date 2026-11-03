const mediaRepository = require("../repositories/media.repository");
const { assertCanManage } = require("./venue.service");
const storage = require("../storage");
const detectImageType = require("../utils/imageType");
const { isUuid } = require("../utils/validation");
const { badRequest, conflict, notFound } = require("../utils/AppError");

const MAX_PHOTOS_PER_VENUE = 20;

// Every function first checks the caller owns the venue (or is an admin),
// using the same check as editing the venue itself.

const listMedia = (venueId) => mediaRepository.findByVenue(venueId);

const uploadPhoto = async (venueId, file, user) => {
    await assertCanManage(venueId, user);

    const extension = detectImageType(file.buffer);
    if (!extension) {
        throw badRequest("Photos must be JPEG, PNG, WebP or HEIC images");
    }

    const photoCount = await mediaRepository.countByVenue(venueId, "photo");
    if (photoCount >= MAX_PHOTOS_PER_VENUE) {
        throw conflict(`A venue can have at most ${MAX_PHOTOS_PER_VENUE} photos. Delete one to add another.`);
    }

    const url = await storage.save({ buffer: file.buffer, folder: `venues/${venueId}`, extension });

    try {
        await mediaRepository.create({ venueId, type: "photo", url });
    } catch (error) {
        // don't leave a file on disk that nothing points to
        await storage.remove(url);
        throw error;
    }

    return listMedia(venueId);
};

const deleteMedia = async (venueId, mediaId, user) => {
    await assertCanManage(venueId, user);

    const removed = isUuid(mediaId) ? await mediaRepository.remove(venueId, mediaId) : null;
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
    uploadPhoto,
    deleteMedia,
    reorderMedia
};
