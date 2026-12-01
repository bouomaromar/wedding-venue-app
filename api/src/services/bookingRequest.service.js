const { withTransaction } = require("../config/db");
const bookingRequestRepository = require("../repositories/bookingRequest.repository");
const venueRepository = require("../repositories/venue.repository");
const { BOOKING_STATUS, OPEN_BOOKING_STATUSES } = require("../config/constants");
const { conflict, forbidden, notFound } = require("../utils/AppError");
const { getPagination, toPage } = require("../utils/pagination");
const { isUuid } = require("../utils/validation");
const PG_ERRORS = require("../utils/pgErrors");

// Booking requests: no calendar. The couple sends what they have in mind, the
// venue's team contacts them privately and arranges everything outside the
// app, then records how it went (contacted / booked / declined).

const requestNotFound = () => notFound("Booking request not found");

// permission fields are for the checks here, not for the app
const toCoupleView = ({ coupleUserId, ownerUserId, couple, ...request }) => request;
const toOwnerView = ({ coupleUserId, ownerUserId, ...request }) => request;

const sendRequest = async (user, { venueId, eventDate, guestCount, budget, contactPhone, contactMethod, message }) => {
    // only live venues take requests (the same rule as being visible to couples)
    const venue = await venueRepository.findOwnership(venueId);
    if (!venue || venue.status !== "approved") {
        throw notFound("Venue not found");
    }

    try {
        const id = await withTransaction((client) => bookingRequestRepository.create(client, {
            userId: user.id,
            venueId,
            eventDate,
            guestCount: Number(guestCount),
            budget: Number(budget),
            contactPhone: contactPhone.trim(),
            contactMethod,
            message: message?.trim() || null
        }));
        return toCoupleView(await bookingRequestRepository.findById(id));
    } catch (error) {
        if (error.code === PG_ERRORS.UNIQUE_VIOLATION) {
            throw conflict("You already sent this venue a request. You can follow it in Bookings, or cancel it to send a new one.");
        }
        throw error;
    }
};

const listMyRequests = async (user, query) => {
    const pagination = getPagination(query);
    const { requests, total } = await bookingRequestRepository.findByCouple(user.id, pagination);
    return toPage(requests.map(toCoupleView), total, pagination);
};

const listReceivedRequests = async (user, query) => {
    const pagination = getPagination(query);
    const { requests, total, newCount } = await bookingRequestRepository.findForOwner(
        user.id,
        { status: query.status },
        pagination
    );
    return { ...toPage(requests.map(toOwnerView), total, pagination), newCount };
};

// Loads a request and makes sure this user may act on it. Someone else's
// request answers 404, not 403, so ids can't be probed.
const findAllowed = async (id, user, side) => {
    const request = isUuid(id) ? await bookingRequestRepository.findById(id) : null;
    const allowed = request && (side === "couple" ? request.coupleUserId === user.id : request.ownerUserId === user.id);
    if (!allowed) {
        throw requestNotFound();
    }
    return request;
};

const changeStatus = async (request, toStatus, user) => {
    const changed = await withTransaction((client) => bookingRequestRepository.updateStatus(client, request.id, {
        fromStatus: request.status,
        toStatus,
        userId: user.id
    }));
    if (!changed) {
        throw conflict("This request was just changed by someone else. Pull down to refresh.");
    }
};

// The couple withdraws a request that's still open.
const cancelRequest = async (id, user) => {
    const request = await findAllowed(id, user, "couple");
    if (!OPEN_BOOKING_STATUSES.includes(request.status)) {
        throw conflict(`This request is already ${request.status}, so it can't be cancelled`);
    }
    await changeStatus(request, BOOKING_STATUS.CANCELLED, user);
    return toCoupleView(await bookingRequestRepository.findById(id));
};

// The venue's owner records how it's going. Any of contacted / booked /
// declined, in any order (plans change), but a cancelled request is final.
const updateRequestStatus = async (id, status, user) => {
    const request = await findAllowed(id, user, "owner");
    if (request.status === BOOKING_STATUS.CANCELLED) {
        throw forbidden("The couple cancelled this request");
    }
    if (request.status !== status) {
        await changeStatus(request, status, user);
    }
    return toOwnerView(await bookingRequestRepository.findById(id));
};

module.exports = {
    sendRequest,
    listMyRequests,
    listReceivedRequests,
    cancelRequest,
    updateRequestStatus
};
