const {
    BOOKING_STATUS,
    CONTACT_METHODS,
    OWNER_BOOKING_STATUSES,
    APP_TIMEZONE
} = require("../config/constants");
const { isMissing, isText, isWholeNumber, isUuid } = require("../utils/validation");

const MAX_GUESTS = 10000;
const MAX_BUDGET = 10000000; // USD, same ceiling as venue prices
const MAX_YEARS_AHEAD = 5;
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
// digits with the usual separators: "+961 3 123 456", "03-123456", "(03) 123456"
const PHONE_PATTERN = /^\+?[\d\s()-]+$/;

// Today's date in Lebanon as "YYYY-MM-DD" (en-CA formats dates that way).
const todayInLebanon = (now = new Date()) =>
    new Intl.DateTimeFormat("en-CA", { timeZone: APP_TIMEZONE }).format(now);

// A real calendar day ("2027-02-30" is not), as "YYYY-MM-DD".
const isCalendarDate = (value) => {
    if (typeof value !== "string" || !DATE_PATTERN.test(value)) {
        return false;
    }
    const date = new Date(`${value}T00:00:00Z`);
    return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
};

const addYears = (isoDate, years) => `${Number(isoDate.slice(0, 4)) + years}${isoDate.slice(4)}`;

const isPhone = (value) =>
    typeof value === "string"
    && value.trim().length <= 30
    && PHONE_PATTERN.test(value.trim())
    && value.replace(/\D/g, "").length >= 6;

// POST /booking-requests
// { venueId, eventDate: "YYYY-MM-DD", guestCount, budget, contactPhone, contactMethod, message? }
// `now` is only passed by tests.
const validateBookingRequest = (body, now = new Date()) => {
    const errors = [];

    if (!isUuid(body.venueId)) {
        errors.push("venueId must be a venue id");
    }

    if (!isCalendarDate(body.eventDate)) {
        errors.push("Wedding date must be a date like 2027-06-12");
    } else {
        const today = todayInLebanon(now);
        if (body.eventDate < today) {
            errors.push("Wedding date can't be in the past");
        } else if (body.eventDate > addYears(today, MAX_YEARS_AHEAD)) {
            errors.push(`Wedding date must be within the next ${MAX_YEARS_AHEAD} years`);
        }
    }

    if (!isWholeNumber(body.guestCount, { min: 1, max: MAX_GUESTS })) {
        errors.push(`Number of guests must be a whole number from 1 to ${MAX_GUESTS}`);
    }

    if (!isWholeNumber(body.budget, { min: 1, max: MAX_BUDGET })) {
        errors.push("Budget must be a whole number of US dollars");
    }

    if (!isPhone(body.contactPhone)) {
        errors.push("Phone number must have at least 6 digits (spaces, +, - and brackets are fine)");
    }

    if (!CONTACT_METHODS.includes(body.contactMethod)) {
        errors.push(`How to contact you must be one of: ${CONTACT_METHODS.join(", ")}`);
    }

    if (!isMissing(body.message) && !isText(body.message, { min: 0, max: 1000 })) {
        errors.push("Message must be text of at most 1000 characters");
    }

    return errors;
};

// PATCH /booking-requests/:id/status  { status }  (the venue's owner)
const validateBookingStatus = (body) =>
    OWNER_BOOKING_STATUSES.includes(body.status)
        ? []
        : [`Status must be one of: ${OWNER_BOOKING_STATUSES.join(", ")}`];

// GET /booking-requests/received?status=new
const validateBookingQuery = (query) =>
    isMissing(query.status) || Object.values(BOOKING_STATUS).includes(query.status)
        ? []
        : [`status must be one of: ${Object.values(BOOKING_STATUS).join(", ")}`];

module.exports = {
    validateBookingRequest,
    validateBookingStatus,
    validateBookingQuery,
    todayInLebanon
};
