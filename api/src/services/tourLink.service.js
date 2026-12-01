const tourLinkRepository = require("../repositories/tourLink.repository");
const mediaRepository = require("../repositories/media.repository");
const { assertCanManage } = require("./venue.service");
const { isUuid } = require("../utils/validation");
const { badRequest, conflict, notFound } = require("../utils/AppError");

// More arrows than this in one spot clutters the view.
const MAX_LINKS_PER_SPOT = 6;

const FULL_TURN = 2 * Math.PI;

// The viewer may send any angle (e.g. -0.5 or 7); store it as 0 .. 2π.
const normalizeYaw = (yaw) => ((yaw % FULL_TURN) + FULL_TURN) % FULL_TURN;

const listLinks = (venueId) => tourLinkRepository.findByVenue(venueId);

// Places an arrow in spot `fromMediaId`, pointing (yaw, pitch), that takes
// people to spot `toMediaId`. Placing it again moves it.
const placeLink = async (venueId, { fromMediaId, toMediaId, yaw, pitch }, user) => {
    await assertCanManage(venueId, user);

    if (fromMediaId === toMediaId) {
        throw badRequest("An arrow has to lead to a different spot");
    }

    // both must be 360° spots of this venue (the database also checks the venue)
    const spots = new Map((await mediaRepository.findByVenue(venueId))
        .filter((item) => item.type === "360")
        .map((item) => [item.id, item]));
    if (!spots.has(fromMediaId) || !spots.has(toMediaId)) {
        throw notFound("Spot not found in this venue's tour");
    }

    if ((await tourLinkRepository.countFrom(fromMediaId, toMediaId)) >= MAX_LINKS_PER_SPOT) {
        throw conflict(`A spot can have at most ${MAX_LINKS_PER_SPOT} arrows. Remove one to add another.`);
    }

    await tourLinkRepository.upsert({ venueId, fromMediaId, toMediaId, yaw: normalizeYaw(yaw), pitch });
    return listLinks(venueId);
};

const removeLink = async (venueId, linkId, user) => {
    await assertCanManage(venueId, user);

    const removed = isUuid(linkId) ? await tourLinkRepository.remove(venueId, linkId) : null;
    if (!removed) {
        throw notFound("Arrow not found");
    }
    return listLinks(venueId);
};

module.exports = {
    MAX_LINKS_PER_SPOT,
    normalizeYaw,
    placeLink,
    removeLink
};
