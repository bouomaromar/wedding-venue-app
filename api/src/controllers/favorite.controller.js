const favoriteService = require("../services/favorite.service");

const listFavorites = async (req, res) => {
    res.status(200).json(await favoriteService.listFavorites(req.user, req.query));
};

const listFavoriteIds = async (req, res) => {
    res.status(200).json(await favoriteService.listFavoriteIds(req.user));
};

const addFavorite = async (req, res) => {
    await favoriteService.addFavorite(req.user, req.params.venueId);
    res.status(204).end();
};

const removeFavorite = async (req, res) => {
    await favoriteService.removeFavorite(req.user, req.params.venueId);
    res.status(204).end();
};

module.exports = {
    listFavorites,
    listFavoriteIds,
    addFavorite,
    removeFavorite
};
