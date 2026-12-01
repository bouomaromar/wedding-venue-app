// Run with: npm test
const test = require("node:test");
const assert = require("node:assert/strict");
const {
    validateBookingRequest,
    validateBookingStatus,
    validateBookingQuery,
    todayInLebanon
} = require("../src/validators/bookingRequest.validator");

// 1 Dec 2026, 10:00 in Beirut
const NOW = new Date("2026-12-01T08:00:00Z");

const valid = () => ({
    venueId: "5f0c8a52-1d2e-4c1b-9a3f-2b7e6d5c4a10",
    eventDate: "2027-06-12",
    guestCount: 250,
    budget: 30000,
    contactPhone: "+961 3 123 456",
    contactMethod: "whatsapp",
    message: "We'd love a sunset ceremony"
});

const errorsFor = (changes) => validateBookingRequest({ ...valid(), ...changes }, NOW);

test("a complete request is valid; the message is optional", () => {
    assert.deepEqual(errorsFor({}), []);
    assert.deepEqual(errorsFor({ message: undefined }), []);
    assert.deepEqual(errorsFor({ message: "" }), []);
});

test("today in Lebanon, not the server's day", () => {
    // 23:30 UTC on 30 Nov is already 1 Dec in Beirut (UTC+2)
    assert.equal(todayInLebanon(new Date("2026-11-30T23:30:00Z")), "2026-12-01");
    assert.equal(todayInLebanon(NOW), "2026-12-01");
});

test("wedding date: a real day, not in the past, within 5 years", () => {
    assert.deepEqual(errorsFor({ eventDate: "2026-12-01" }), [], "today is fine");
    assert.deepEqual(errorsFor({ eventDate: "2026-11-30" }), ["Wedding date can't be in the past"]);
    assert.deepEqual(errorsFor({ eventDate: "2031-12-01" }), [], "exactly 5 years ahead is fine");
    assert.deepEqual(errorsFor({ eventDate: "2031-12-02" }), ["Wedding date must be within the next 5 years"]);

    for (const bad of ["2027-02-30", "12/06/2027", "2027-6-12", "", null, 20270612]) {
        assert.deepEqual(errorsFor({ eventDate: bad }), ["Wedding date must be a date like 2027-06-12"], String(bad));
    }
});

test("guests and budget are whole positive numbers", () => {
    assert.deepEqual(errorsFor({ guestCount: "250", budget: "30000" }), [], "numbers sent as text are fine");
    assert.equal(errorsFor({ guestCount: 0 }).length, 1);
    assert.equal(errorsFor({ guestCount: 12.5 }).length, 1);
    assert.equal(errorsFor({ guestCount: 10001 }).length, 1);
    assert.equal(errorsFor({ budget: 0 }).length, 1);
    assert.equal(errorsFor({ budget: undefined }).length, 1);
});

test("phone numbers in the usual Lebanese formats", () => {
    for (const phone of ["+961 3 123 456", "03-123456", "(03) 123 456", "71123456"]) {
        assert.deepEqual(errorsFor({ contactPhone: phone }), [], phone);
    }
    for (const phone of ["12345", "call me", "+961 3 123 456 ext. 2", "", undefined]) {
        assert.equal(errorsFor({ contactPhone: phone }).length, 1, String(phone));
    }
});

test("contact method, message length and venue id", () => {
    assert.equal(errorsFor({ contactMethod: "sms" }).length, 1);
    assert.equal(errorsFor({ message: "x".repeat(1001) }).length, 1);
    assert.equal(errorsFor({ venueId: "not-an-id" }).length, 1);
});

test("owners may set contacted, booked or declined; nothing else", () => {
    for (const status of ["contacted", "booked", "declined"]) {
        assert.deepEqual(validateBookingStatus({ status }), [], status);
    }
    for (const status of ["new", "cancelled", "confirmed", undefined]) {
        assert.equal(validateBookingStatus({ status }).length, 1, String(status));
    }
});

test("the owner's list can be filtered by any status", () => {
    assert.deepEqual(validateBookingQuery({}), []);
    assert.deepEqual(validateBookingQuery({ status: "new" }), []);
    assert.equal(validateBookingQuery({ status: "pending" }).length, 1);
});
