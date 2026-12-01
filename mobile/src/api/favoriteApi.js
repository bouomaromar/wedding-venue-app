import apiFetch from "./apiFetch";
import handleResponse from "./handleResponse";

// A couple's saved venues. Saving or removing twice is fine (the API ignores repeats).

// { data: [venue...], page, totalPages, ... } for the Favorites tab
export const getFavorites = async ({ page } = {}) =>
    handleResponse(await apiFetch(`/favorites?page=${page ?? 1}`));

// just the ids, to fill in every heart
export const getFavoriteIds = async () =>
    handleResponse(await apiFetch("/favorites/ids"));

export const addFavorite = async (venueId) =>
    handleResponse(await apiFetch(`/favorites/${encodeURIComponent(venueId)}`, { method: "PUT" }));

export const removeFavorite = async (venueId) =>
    handleResponse(await apiFetch(`/favorites/${encodeURIComponent(venueId)}`, { method: "DELETE" }));
