const express = require("express");
const favoriteController = require("../controllers/favorite.controller");
const { requireAuth, requireRole } = require("../middleware/auth.middleware");
const { ROLES } = require("../config/constants");

// A couple's saved venues.
const router = express.Router();
router.use(requireAuth, requireRole(ROLES.COUPLE));

router.get("/", favoriteController.listFavorites);            // the venues, for the Favorites tab
router.get("/ids", favoriteController.listFavoriteIds);       // just ids, to fill in the hearts
router.put("/:venueId", favoriteController.addFavorite);       // save (repeating it is fine)
router.delete("/:venueId", favoriteController.removeFavorite); // unsave (repeating it is fine)

module.exports = router;
