// A live venue and the owner's changes waiting beside it (migration 016).
//
// An approved venue stays live exactly as the admin approved it. When its
// owner edits it, the edits are staged: new details and tags in
// `pendingDetails`, new photos and rooms as media with `isPending`, new room
// names in `pendingTitle`. Then:
//   publicView(venue)   what couples see: the live venue, nothing staged
//   workingView(venue)  what the owner edits and the admin reviews: the live
//                       venue with the staged changes applied
// `venue` is a full venue as venueRepository.findById returns it.
//
// Deleting a photo or a room, reordering, and placing tour arrows aren't
// staged (an admin has seen that content already); they apply to the live
// venue straight away, as before. An arrow that leads to or from a staged
// room only shows once that room is approved.

const DETAIL_FIELDS = [
    "name", "description", "region", "address", "latitude", "longitude",
    "capacityMin", "capacityMax", "priceMin", "priceMax"
];

const withoutStaging = ({ isPending, pendingTitle, ...item }) => item;

const publicView = ({ pendingDetails, changesStatus, changesRejectionReason, ...venue }) => {
    const media = venue.media.filter((item) => !item.isPending).map(withoutStaging);
    const shown = new Set(media.map((item) => item.id));
    return {
        ...venue,
        media,
        tourLinks: venue.tourLinks.filter((link) => shown.has(link.fromMediaId) && shown.has(link.toMediaId))
    };
};

// `status` here is the review status the owner and admin care about:
// "pending" while staged changes wait, "rejected" if an admin turned them
// down, else the venue's own status. `isLive`: couples can see the venue
// (its approved version).
const workingView = ({ pendingDetails, changesStatus, changesRejectionReason, ...venue }) => ({
    ...venue,
    ...(pendingDetails ?? {}),
    status: changesStatus ?? venue.status,
    isLive: venue.status === "approved",
    // a live venue's own rejection reason is always empty; show the one
    // for its staged changes instead
    rejectionReason: changesStatus ? changesRejectionReason : venue.rejectionReason,
    // `isPending`: new, not approved yet; `renamePending`: its new name isn't
    media: venue.media.map((item) => ({
        ...withoutStaging(item),
        title: item.pendingTitle ?? item.title,
        isPending: Boolean(item.isPending),
        renamePending: item.pendingTitle !== null && item.pendingTitle !== undefined
    }))
});

// The staged details to save for an edit of a live venue: null when the
// edit brings the venue back to exactly its live version (nothing to review).
// `details` holds every DETAIL_FIELDS value plus `styles` and `amenities`
// ([{ id, name }]).
const sameTags = (a, b) => a.map((tag) => tag.id).sort().join() === b.map((tag) => tag.id).sort().join();

const stagedDetailsFor = (liveVenue, details) => {
    const unchanged = DETAIL_FIELDS.every((field) => (liveVenue[field] ?? null) === (details[field] ?? null))
        && sameTags(liveVenue.styles, details.styles)
        && sameTags(liveVenue.amenities, details.amenities);
    return unchanged ? null : details;
};

module.exports = { DETAIL_FIELDS, publicView, workingView, stagedDetailsFor };
