// "What changed since the admin last looked?"
//
// When an admin approves or rejects a venue, toSnapshot() records what the
// venue looked like at that moment (venues.reviewed_snapshot). When the owner
// later changes it and it comes back as "pending", describeChanges() compares
// that snapshot with the venue now, so the admin reviews only the differences.
//
// Comparing two versions (instead of logging every edit) means a change the
// owner made and then undid doesn't show up: there's nothing new to review.

const SNAPSHOT_VERSION = 1;

const DETAIL_FIELDS = [
    "name", "description", "region", "address", "latitude", "longitude",
    "capacityMin", "capacityMax", "priceMin", "priceMax", "showPrice"
];

// `venue` is a full venue as venueRepository.findById returns it.
const toSnapshot = (venue) => ({
    version: SNAPSHOT_VERSION,
    decision: venue.status, // "approved" | "rejected"
    reason: venue.rejectionReason ?? null,
    reviewedAt: venue.reviewedAt ?? null,
    details: Object.fromEntries(DETAIL_FIELDS.map((field) => [field, venue[field] ?? null])),
    styles: venue.styles.map((style) => style.name),
    amenities: venue.amenities.map((amenity) => amenity.name),
    media: venue.media.map(({ id, type, title, url }) => ({ id, type, title: title ?? null, url }))
});

// Empty text and missing text are the same thing to a reader.
const same = (a, b) => (a ?? "") === (b ?? "");

const dollars = (amount) => `$${Number(amount).toLocaleString("en-US")}`;
const orNone = (text) => (text === null || text === undefined || text === "" ? "(none)" : String(text));
const yesNo = (value) => (value ? "Yes" : "No");
const location = (lat, lng) => (lat === null || lng === null ? "(not set)" : `${lat}, ${lng}`);

const fieldChange = (label, before, after) => ({ kind: "field", label, before, after });

const detailChanges = (old, now) => {
    const changes = [];
    const simple = [["name", "Name"], ["region", "Region"], ["address", "Address"], ["description", "Description"]];
    for (const [field, label] of simple) {
        if (!same(old[field], now[field])) {
            changes.push(fieldChange(label, orNone(old[field]), orNone(now[field])));
        }
    }

    if (old.capacityMin !== now.capacityMin || old.capacityMax !== now.capacityMax) {
        changes.push(fieldChange("Guests", `${old.capacityMin}–${old.capacityMax}`, `${now.capacityMin}–${now.capacityMax}`));
    }
    if (old.priceMin !== now.priceMin || old.priceMax !== now.priceMax) {
        changes.push(fieldChange(
            "Price",
            `${dollars(old.priceMin)} – ${dollars(old.priceMax)}`,
            `${dollars(now.priceMin)} – ${dollars(now.priceMax)}`
        ));
    }
    if (Boolean(old.showPrice) !== Boolean(now.showPrice)) {
        changes.push(fieldChange("Price shown to couples", yesNo(old.showPrice), yesNo(now.showPrice)));
    }
    if (old.latitude !== now.latitude || old.longitude !== now.longitude) {
        changes.push(fieldChange("Map location", location(old.latitude, old.longitude), location(now.latitude, now.longitude)));
    }
    return changes;
};

const listChange = (label, before, after) => {
    const added = after.filter((name) => !before.includes(name));
    const removed = before.filter((name) => !after.includes(name));
    return added.length || removed.length ? [{ kind: "list", label, added, removed }] : [];
};

const mediaChanges = (oldMedia, nowMedia) => {
    const changes = [];
    const oldById = new Map(oldMedia.map((item) => [item.id, item]));
    const nowIds = new Set(nowMedia.map((item) => item.id));
    const ofType = (list, type) => list.filter((item) => item.type === type);

    // photos: new ones are shown so the admin can look at them; removed
    // files no longer exist, so those are only counted
    const newPhotos = ofType(nowMedia, "photo").filter((item) => !oldById.has(item.id));
    const removedPhotos = ofType(oldMedia, "photo").filter((item) => !nowIds.has(item.id));
    if (newPhotos.length || removedPhotos.length) {
        changes.push({
            kind: "photos",
            added: newPhotos.map(({ id, url }) => ({ id, url })),
            removedCount: removedPhotos.length
        });
    }

    // the cover is the first photo couples see in search results
    const oldCover = ofType(oldMedia, "photo")[0];
    const nowCover = ofType(nowMedia, "photo")[0];
    if (nowCover && nowCover.id !== oldCover?.id) {
        changes.push({ kind: "cover", url: nowCover.url });
    }

    const newRooms = ofType(nowMedia, "360").filter((item) => !oldById.has(item.id));
    const removedRooms = ofType(oldMedia, "360").filter((item) => !nowIds.has(item.id));
    const renamedRooms = ofType(nowMedia, "360")
        .filter((item) => oldById.has(item.id) && !same(oldById.get(item.id).title, item.title))
        .map((item) => ({ id: item.id, from: oldById.get(item.id).title, to: item.title }));
    if (newRooms.length || removedRooms.length || renamedRooms.length) {
        changes.push({
            kind: "rooms",
            added: newRooms.map(({ id, title, url }) => ({ id, title, url })),
            removed: removedRooms.map((item) => item.title),
            renamed: renamedRooms
        });
    }

    return changes;
};

// What the admin sees above Approve / Reject for a pending venue:
//   { isNew: true }  never reviewed before: everything is new
//   { isNew: false, lastDecision, lastReason, lastReviewedAt, changes: [...] }
// Each change is one of:
//   { kind: "field", label, before, after }        texts ready to show
//   { kind: "list", label, added: [], removed: [] } styles, amenities
//   { kind: "photos", added: [{ id, url }], removedCount }
//   { kind: "cover", url }
//   { kind: "rooms", added: [{ id, title, url }], removed: [title], renamed: [{ id, from, to }] }
const describeChanges = (snapshot, venue) => {
    if (!snapshot || snapshot.version !== SNAPSHOT_VERSION) {
        return { isNew: true };
    }

    const now = toSnapshot(venue);
    return {
        isNew: false,
        lastDecision: snapshot.decision,
        lastReason: snapshot.reason,
        lastReviewedAt: snapshot.reviewedAt,
        changes: [
            ...detailChanges(snapshot.details, now.details),
            ...listChange("Styles", snapshot.styles, now.styles),
            ...listChange("Amenities", snapshot.amenities, now.amenities),
            ...mediaChanges(snapshot.media, now.media)
        ]
    };
};

module.exports = { toSnapshot, describeChanges };
