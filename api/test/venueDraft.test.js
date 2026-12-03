// Run with: npm test
const test = require("node:test");
const assert = require("node:assert/strict");
const { publicView, workingView, stagedDetailsFor } = require("../src/services/venueDraft");

// A live venue with staged changes, shaped like venueRepository.findById's result.
const liveVenue = () => ({
    id: "v1",
    name: "Lamar Venue",
    description: "Gardens and a ballroom",
    region: "North Lebanon",
    address: null,
    latitude: null,
    longitude: null,
    capacityMin: 100,
    capacityMax: 400,
    priceMin: 10000,
    priceMax: 30000,
    showPrice: true,
    status: "approved",
    rejectionReason: null,
    styles: [{ id: "s1", name: "Garden" }],
    amenities: [{ id: "a1", name: "Parking" }],
    pendingDetails: null,
    changesStatus: null,
    changesRejectionReason: null,
    media: [
        { id: "p1", type: "photo", url: "/u/p1.jpg", title: null, isPending: false, pendingTitle: null },
        { id: "r1", type: "360", url: "/u/r1.jpg", title: "etrance", isPending: false, pendingTitle: "Entrance" },
        { id: "r2", type: "360", url: "/u/r2.jpg", title: "Hall", isPending: false, pendingTitle: null },
        { id: "r3", type: "360", url: "/u/r3.jpg", title: "Terrace", isPending: true, pendingTitle: null },
        { id: "p2", type: "photo", url: "/u/p2.jpg", title: null, isPending: true, pendingTitle: null }
    ],
    tourLinks: [
        { id: "l1", fromMediaId: "r1", toMediaId: "r2" },
        { id: "l2", fromMediaId: "r2", toMediaId: "r3" }
    ]
});

const stagedDetails = () => ({
    name: "Lamar Venue & Gardens",
    description: "Gardens and a ballroom",
    region: "North Lebanon",
    address: null,
    latitude: null,
    longitude: null,
    capacityMin: 100,
    capacityMax: 500,
    priceMin: 10000,
    priceMax: 30000,
    styles: [{ id: "s1", name: "Garden" }, { id: "s2", name: "Modern" }],
    amenities: [{ id: "a1", name: "Parking" }]
});

test("couples see the live venue: no staged photos, rooms, names or details", () => {
    const venue = { ...liveVenue(), pendingDetails: stagedDetails(), changesStatus: "pending" };
    const shown = publicView(venue);

    assert.equal(shown.name, "Lamar Venue");
    assert.equal(shown.capacityMax, 400);
    assert.deepEqual(shown.styles, [{ id: "s1", name: "Garden" }]);
    assert.deepEqual(shown.media.map((item) => item.id), ["p1", "r1", "r2"]);
    assert.equal(shown.media.find((item) => item.id === "r1").title, "etrance");
    // no staging fields leak out
    assert.equal("pendingDetails" in shown, false);
    assert.equal("changesStatus" in shown, false);
    assert.equal("pendingTitle" in shown.media[0], false);
});

test("an arrow to a room that isn't approved yet is hidden from couples", () => {
    assert.deepEqual(publicView(liveVenue()).tourLinks.map((link) => link.id), ["l1"]);
});

test("the owner and admin see the live venue with the staged changes applied", () => {
    const venue = { ...liveVenue(), pendingDetails: stagedDetails(), changesStatus: "pending" };
    const working = workingView(venue);

    assert.equal(working.name, "Lamar Venue & Gardens");
    assert.equal(working.capacityMax, 500);
    assert.equal(working.styles.length, 2);
    assert.equal(working.status, "pending");
    assert.equal(working.isLive, true);
    assert.deepEqual(working.media.map((item) => item.id), ["p1", "r1", "r2", "r3", "p2"]);
    assert.deepEqual(working.media.find((item) => item.id === "r1"), {
        id: "r1", type: "360", url: "/u/r1.jpg", title: "Entrance", isPending: false, renamePending: true
    });
    assert.equal(working.media.find((item) => item.id === "r3").isPending, true);
    assert.equal(working.tourLinks.length, 2);
});

test("rejected changes: the owner sees why, and the venue is still live", () => {
    const venue = {
        ...liveVenue(),
        pendingDetails: stagedDetails(),
        changesStatus: "rejected",
        changesRejectionReason: "Please add the terrace photos too"
    };
    const working = workingView(venue);
    assert.equal(working.status, "rejected");
    assert.equal(working.isLive, true);
    assert.equal(working.rejectionReason, "Please add the terrace photos too");
});

test("a venue that was never approved isn't live", () => {
    const working = workingView({ ...liveVenue(), status: "pending" });
    assert.equal(working.status, "pending");
    assert.equal(working.isLive, false);
});

test("an edit back to exactly the live version stages nothing", () => {
    const live = liveVenue();
    const same = { ...stagedDetails(), name: live.name, capacityMax: live.capacityMax, styles: live.styles };
    assert.equal(stagedDetailsFor(live, same), null);
});

test("any real difference is staged, including tags in another order", () => {
    const live = liveVenue();
    assert.deepEqual(stagedDetailsFor(live, stagedDetails()), stagedDetails());

    const reordered = { ...stagedDetails(), name: live.name, capacityMax: live.capacityMax,
        amenities: [{ id: "a1", name: "Parking" }], styles: [{ id: "s1", name: "Garden" }] };
    assert.equal(stagedDetailsFor({ ...live, styles: [{ id: "s1", name: "Garden" }] }, reordered), null);
});
