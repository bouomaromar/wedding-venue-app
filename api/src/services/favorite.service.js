const favoriteRepository = require("../repositories/favorite.repository");
const venueRepository = require("../repositories/venue.repository");
const { toCoupleListItem } = require("./venue.service");
const { notFound } = require("../utils/AppError");
const { getPagination, toPage } = require("../utils/pagination");
const { isUuid } = require("../utils/validation");

// Couples save venues to come back to them. Saving and removing can be
// repeated safely (tapping the heart twice quickly doesn't fail).

const listFavorites = async (user, query) => {
    const pagination = getPagination(query);
    const { venues, total } = await venueRepository.findFavorites(user.id, pagination);
    return toPage(venues.map(toCoupleListItem), total, pagination);
};

const listFavoriteIds = (user) => favoriteRepository.findIds(user.id);

// Only venues couples can see can be saved.
const addFavorite = async (user, venueId) => {
    const venue = isUuid(venueId) ? await venueRepository.findOwnership(venueId) : null;
    if (!venue || venue.status !== "approved") {
        throw notFound("Venue not found");
    }
    await favoriteRepository.add(user.id, venueId);
};

// Removing works even if the venue is hidden now, so a couple can always tidy up.
const removeFavorite = async (user, venueId) => {
    if (isUuid(venueId)) {
        await favoriteRepository.remove(user.id, venueId);
    }
};

module.exports = {
    listFavorites,
    listFavoriteIds,
    addFavorite,
    removeFavorite
};
