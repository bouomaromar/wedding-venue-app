// Values shared by validators, services and the seed script.

const ROLES = Object.freeze({
    COUPLE: "couple",
    OWNER: "owner",
    ADMIN: "admin"
});

// roles a person can pick when signing up; admins are created by hand
const SELF_REGISTER_ROLES = [ROLES.COUPLE, ROLES.OWNER];

const VENUE_STATUSES = ["pending", "approved", "rejected"];

// Lebanon's governorates
const REGIONS = [
    "Beirut",
    "Mount Lebanon",
    "Keserwan-Jbeil",
    "North Lebanon",
    "Akkar",
    "Bekaa",
    "Baalbek-Hermel",
    "South Lebanon",
    "Nabatieh"
];

// A couple's booking request (no calendar: the venue arranges the rest privately).
// The couple sends it ("new") and may cancel it while it's open; the venue's
// owner moves it to contacted / booked / declined.
const BOOKING_STATUS = Object.freeze({
    NEW: "new",
    CONTACTED: "contacted",
    BOOKED: "booked",
    DECLINED: "declined",
    CANCELLED: "cancelled"
});
const OPEN_BOOKING_STATUSES = [BOOKING_STATUS.NEW, BOOKING_STATUS.CONTACTED];
const OWNER_BOOKING_STATUSES = [BOOKING_STATUS.CONTACTED, BOOKING_STATUS.BOOKED, BOOKING_STATUS.DECLINED];

// how the couple would like the venue to reach them
const CONTACT_METHODS = ["call", "whatsapp", "email"];

// wedding dates are calendar days in Lebanon, whatever the server's clock says
const APP_TIMEZONE = "Asia/Beirut";

const PAGINATION = Object.freeze({
    DEFAULT_LIMIT: 20,
    MAX_LIMIT: 50
});

module.exports = {
    ROLES,
    SELF_REGISTER_ROLES,
    VENUE_STATUSES,
    REGIONS,
    BOOKING_STATUS,
    OPEN_BOOKING_STATUSES,
    OWNER_BOOKING_STATUSES,
    CONTACT_METHODS,
    APP_TIMEZONE,
    PAGINATION
};
