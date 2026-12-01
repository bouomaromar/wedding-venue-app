const express = require("express");
const bookingRequestController = require("../controllers/bookingRequest.controller");
const validate = require("../middleware/validate.middleware");
const { requireAuth, requireRole } = require("../middleware/auth.middleware");
const { ROLES } = require("../config/constants");
const {
    validateBookingRequest,
    validateBookingStatus,
    validateBookingQuery
} = require("../validators/bookingRequest.validator");

// Booking requests: couples send them, the venue's owner handles them.
const router = express.Router();

const coupleOnly = [requireAuth, requireRole(ROLES.COUPLE)];
const ownerOnly = [requireAuth, requireRole(ROLES.OWNER)];

// couples
router.post("/", ...coupleOnly, validate(validateBookingRequest), bookingRequestController.sendRequest);
router.get("/mine", ...coupleOnly, bookingRequestController.listMyRequests);
router.patch("/:id/cancel", ...coupleOnly, bookingRequestController.cancelRequest);

// venue owners: requests sent to any of their venues
router.get("/received", ...ownerOnly, validate(validateBookingQuery, "query"), bookingRequestController.listReceivedRequests);
router.patch("/:id/status", ...ownerOnly, validate(validateBookingStatus), bookingRequestController.updateRequestStatus);

module.exports = router;
