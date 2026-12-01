import apiFetch from "./apiFetch";
import handleResponse from "./handleResponse";

// Reviews. Couples can write one per venue once a booked wedding day there has come.

const base = (venueId) => `/venues/${encodeURIComponent(venueId)}/reviews`;

// { data: [{ id, rating, comment, createdAt, updatedAt, author: { name } }], page, totalPages, total }
export const getVenueReviews = async (venueId, { page } = {}) =>
    handleResponse(await apiFetch(`${base(venueId)}?page=${page ?? 1}`));

// couples: { review (or null), canReview, waitUntil ("YYYY-MM-DD" or null) }
export const getMyReview = async (venueId) =>
    handleResponse(await apiFetch(`${base(venueId)}/mine`));

// writes it, or replaces the couple's earlier one
export const saveMyReview = async (venueId, { rating, comment }) =>
    handleResponse(await apiFetch(`${base(venueId)}/mine`, { method: "PUT", body: { rating, comment } }));

export const deleteMyReview = async (venueId) =>
    handleResponse(await apiFetch(`${base(venueId)}/mine`, { method: "DELETE" }));

// admins: remove an abusive or fake review
export const removeReview = async (venueId, reviewId) =>
    handleResponse(await apiFetch(`${base(venueId)}/${encodeURIComponent(reviewId)}`, { method: "DELETE" }));
