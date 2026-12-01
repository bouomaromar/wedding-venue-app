// Run with: npm test
const test = require("node:test");
const assert = require("node:assert/strict");
const { toSnapshot, describeChanges } = require("../src/services/venueChanges");

// A venue shaped like venueRepository.findById's result.
const baseVenue = () => ({
    name: "Cedar Garden Estate",
    description: "Pine trees and a lawn",
    region: "Mount Lebanon",
    address: null,
    latitude: null,
    longitude: null,
    capacityMin: 100,
    capacityMax: 300,
    priceMin: 15000,
    priceMax: 40000,
    showPrice: true,
    status: "approved",
    rejectionReason: null,
    reviewedAt: "2026-12-01T10:00:00.000Z",
    styles: [{ id: "s1", name: "Garden" }],
    amenities: [{ id: "a1", name: "Parking" }],
    media: [
        { id: "p1", type: "photo", url: "/uploads/p1.jpg", title: null },
        { id: "p2", type: "photo", url: "/uploads/p2.jpg", title: null },
        { id: "r1", type: "360", url: "/uploads/r1.jpg", title: "Garden" }
    ]
});

// JSON round trip, as the snapshot is stored in a JSONB column
const snapshotOf = (venue) => JSON.parse(JSON.stringify(toSnapshot(venue)));

test("a venue never reviewed is reported as new", () => {
    assert.deepEqual(describeChanges(null, baseVenue()), { isNew: true });
});

test("no changes since the review: an empty list, with the last decision", () => {
    const venue = baseVenue();
    const review = describeChanges(snapshotOf(venue), { ...venue, status: "pending" });
    assert.equal(review.isNew, false);
    assert.equal(review.lastDecision, "approved");
    assert.deepEqual(review.changes, []);
});

test("detail changes come with before and after texts", () => {
    const before = baseVenue();
    const after = { ...baseVenue(), name: "Cedar Gardens", priceMax: 45000, capacityMin: 80, showPrice: false, address: "Broummana" };
    const changes = describeChanges(snapshotOf(before), after).changes;

    assert.deepEqual(changes, [
        { kind: "field", label: "Name", before: "Cedar Garden Estate", after: "Cedar Gardens" },
        { kind: "field", label: "Address", before: "(none)", after: "Broummana" },
        { kind: "field", label: "Guests", before: "100–300", after: "80–300" },
        { kind: "field", label: "Price", before: "$15,000 – $40,000", after: "$15,000 – $45,000" },
        { kind: "field", label: "Price shown to couples", before: "Yes", after: "No" }
    ]);
});

test("empty and missing text count as the same, so nothing is reported", () => {
    const before = baseVenue();
    assert.deepEqual(describeChanges(snapshotOf(before), { ...baseVenue(), address: "" }).changes, []);
});

test("styles and amenities show what was added and removed", () => {
    const before = baseVenue();
    const after = {
        ...baseVenue(),
        styles: [{ id: "s2", name: "Mountain View" }],
        amenities: [{ id: "a1", name: "Parking" }, { id: "a2", name: "Bridal Suite" }]
    };
    assert.deepEqual(describeChanges(snapshotOf(before), after).changes, [
        { kind: "list", label: "Styles", added: ["Mountain View"], removed: ["Garden"] },
        { kind: "list", label: "Amenities", added: ["Bridal Suite"], removed: [] }
    ]);
});

test("new and removed photos, and a new cover", () => {
    const before = baseVenue();
    const after = {
        ...baseVenue(),
        // p1 (the old cover) deleted, p3 added at the front
        media: [
            { id: "p3", type: "photo", url: "/uploads/p3.jpg", title: null },
            { id: "p2", type: "photo", url: "/uploads/p2.jpg", title: null },
            { id: "r1", type: "360", url: "/uploads/r1.jpg", title: "Garden" }
        ]
    };
    assert.deepEqual(describeChanges(snapshotOf(before), after).changes, [
        { kind: "photos", added: [{ id: "p3", url: "/uploads/p3.jpg" }], removedCount: 1 },
        { kind: "cover", url: "/uploads/p3.jpg" }
    ]);
});

test("a photo added at the end doesn't change the cover", () => {
    const before = baseVenue();
    const after = baseVenue();
    after.media.push({ id: "p4", type: "photo", url: "/uploads/p4.jpg", title: null });
    const kinds = describeChanges(snapshotOf(before), after).changes.map((change) => change.kind);
    assert.deepEqual(kinds, ["photos"]);
});

test("360° rooms: added, removed and renamed", () => {
    const before = baseVenue();
    before.media.push({ id: "r2", type: "360", url: "/uploads/r2.jpg", title: "Hall" });
    const after = baseVenue();
    after.media[2] = { ...after.media[2], title: "Rose garden" };
    after.media.push({ id: "r3", type: "360", url: "/uploads/r3.jpg", title: "Terrace" });

    assert.deepEqual(describeChanges(snapshotOf(before), after).changes, [{
        kind: "rooms",
        added: [{ id: "r3", title: "Terrace", url: "/uploads/r3.jpg" }],
        removed: ["Hall"],
        renamed: [{ id: "r1", from: "Garden", to: "Rose garden" }]
    }]);
});

test("a change that was undone isn't reported", () => {
    const before = baseVenue();
    const after = { ...baseVenue(), priceMax: 40000, name: "Cedar Garden Estate" };
    assert.deepEqual(describeChanges(snapshotOf(before), after).changes, []);
});

test("after a rejection, the reason is kept so the admin can check it was fixed", () => {
    const rejected = { ...baseVenue(), status: "rejected", rejectionReason: "Photos are too dark" };
    const review = describeChanges(snapshotOf(rejected), { ...baseVenue(), status: "pending" });
    assert.equal(review.lastDecision, "rejected");
    assert.equal(review.lastReason, "Photos are too dark");
});
