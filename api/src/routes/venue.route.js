const express = require("express");
const venueController = require("../controllers/venue.controller");
const mediaController = require("../controllers/media.controller");
const tourLinkController = require("../controllers/tourLink.controller");
const { uploadPhoto } = require("../middleware/upload.middleware");
const validate = require("../middleware/validate.middleware");
const { requireAuth, optionalAuth, requireRole } = require("../middleware/auth.middleware");
const { ROLES } = require("../config/constants");
const { validateVenue, validateVenueStatus, validateVenueQuery } = require("../validators/venue.validator");
const { validateMediaOrder, validateMediaUpload, validateMediaTitle } = require("../validators/media.validator");
const { validateTourLink } = require("../validators/tourLink.validator");

const router = express.Router();

const ownerOnly = [requireAuth, requireRole(ROLES.OWNER)];
const ownerOrAdmin = [requireAuth, requireRole(ROLES.OWNER, ROLES.ADMIN)];
const adminOnly = [requireAuth, requireRole(ROLES.ADMIN)];

// public (guests can browse; a token just unlocks extra visibility)
router.get("/", optionalAuth, validate(validateVenueQuery, "query"), venueController.listVenues);

// "/mine" must come before "/:id", otherwise "mine" would be read as an id
router.get("/mine", ...ownerOnly, venueController.listMyVenues);
router.get("/:id", optionalAuth, venueController.getVenueById);

router.post("/", ...ownerOnly, validate(validateVenue), venueController.createVenue);
router.put("/:id", ...ownerOrAdmin, validate(validateVenue), venueController.updateVenue);
router.patch("/:id/status", ...adminOnly, validate(validateVenueStatus), venueController.moderateVenue);
router.delete("/:id", ...ownerOrAdmin, venueController.deleteVenue);

// photos and 360° tour spots (form fields: file, type = "photo" | "360", title);
// sign-in and role are checked before the upload is read
router.post("/:id/media", ...ownerOrAdmin, uploadPhoto, validate(validateMediaUpload), mediaController.uploadMedia);
router.put("/:id/media/order", ...ownerOrAdmin, validate(validateMediaOrder), mediaController.reorderMedia);
router.patch("/:id/media/:mediaId", ...ownerOrAdmin, validate(validateMediaTitle), mediaController.renameMedia);
router.delete("/:id/media/:mediaId", ...ownerOrAdmin, mediaController.deleteMedia);

// 360° tour arrows between spots (couples get them with the venue details)
router.post("/:id/tour-links", ...ownerOrAdmin, validate(validateTourLink), tourLinkController.placeLink);
router.delete("/:id/tour-links/:linkId", ...ownerOrAdmin, tourLinkController.removeLink);

module.exports = router;
