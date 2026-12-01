const express = require("express");
const reviewController = require("../controllers/review.controller");
const validate = require("../middleware/validate.middleware");
const { requireAuth, optionalAuth, requireRole } = require("../middleware/auth.middleware");
const { ROLES } = require("../config/constants");
const { validateReview } = require("../validators/review.validator");

// Mounted at /venues/:venueId/reviews (mergeParams gives access to :venueId).
const router = express.Router({ mergeParams: true });

const coupleOnly = [requireAuth, requireRole(ROLES.COUPLE)];
const adminOnly = [requireAuth, requireRole(ROLES.ADMIN)];

router.get("/", optionalAuth, reviewController.listReviews);

// the couple's own review ("/mine" before "/:reviewId")
router.get("/mine", ...coupleOnly, reviewController.getMyReview);
router.put("/mine", ...coupleOnly, validate(validateReview), reviewController.saveMyReview);
router.delete("/mine", ...coupleOnly, reviewController.deleteMyReview);

router.delete("/:reviewId", ...adminOnly, reviewController.removeReview);

module.exports = router;
