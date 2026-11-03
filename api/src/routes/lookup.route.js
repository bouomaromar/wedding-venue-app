const express = require("express");
const lookupController = require("../controllers/lookup.controller");
const validate = require("../middleware/validate.middleware");
const { requireAuth, requireRole } = require("../middleware/auth.middleware");
const { ROLES } = require("../config/constants");
const { validateAmenity } = require("../validators/lookup.validator");

// Lists the app uses to build filters and forms. Reading is public.
const router = express.Router();

router.get("/styles", lookupController.getStyles);
router.get("/amenities", lookupController.getAmenities);
router.get("/regions", lookupController.getRegions);

// owners (and admins) can add an amenity that isn't in the list yet
router.post(
    "/amenities",
    requireAuth,
    requireRole(ROLES.OWNER, ROLES.ADMIN),
    validate(validateAmenity),
    lookupController.addAmenity
);

module.exports = router;
