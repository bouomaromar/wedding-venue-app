import { Platform } from "react-native";
import { File } from "expo-file-system";
import apiFetch from "./apiFetch";
import handleResponse from "./handleResponse";

// builds "?region=Beirut&page=2", leaving out empty filters
const toQuery = (params = {}) => {
    const entries = Object.entries(params).filter(([, value]) => value !== undefined && value !== null && value !== "");
    return entries.length > 0 ? `?${new URLSearchParams(entries).toString()}` : "";
};

// filters: { page, limit, region, guests, budget, styleId, amenityId, featured, search }
export const getVenues = async (filters) =>
    handleResponse(await apiFetch(`/venues${toQuery(filters)}`));

export const getVenue = async (id) =>
    handleResponse(await apiFetch(`/venues/${encodeURIComponent(id)}`));

export const getMyVenues = async (filters) =>
    handleResponse(await apiFetch(`/venues/mine${toQuery(filters)}`));

export const createVenue = async (venue) =>
    handleResponse(await apiFetch("/venues", { method: "POST", body: venue }));

export const updateVenue = async (id, venue) =>
    handleResponse(await apiFetch(`/venues/${encodeURIComponent(id)}`, { method: "PUT", body: venue }));

export const deleteVenue = async (id) =>
    handleResponse(await apiFetch(`/venues/${encodeURIComponent(id)}`, { method: "DELETE" }));

// --- photos and 360° rooms. Each call answers with the venue's full, ordered media list.

// Builds the upload form from an image-picker asset (after preparePhoto).
// Expo's fetch only uploads real file objects, not React Native's old
// { uri, name, type } shortcut ("Unsupported FormDataPart implementation"),
// so on a phone the photo is wrapped in expo-file-system's File, which reads
// the bytes from the phone's storage. In a web browser the picker already
// gives a File.
// Text fields go before the file so the API reads them first.
const toPhotoForm = async (asset, fields = {}) => {
    const form = new FormData();
    for (const [key, value] of Object.entries(fields)) {
        form.append(key, value);
    }

    if (Platform.OS === "web") {
        const file = asset.file ?? (await (await fetch(asset.uri)).blob());
        form.append("file", file, asset.fileName || "photo.jpg");
        return form;
    }

    form.append("file", new File(asset.uri));
    return form;
};

export const uploadVenuePhoto = async (venueId, asset) =>
    handleResponse(await apiFetch(`/venues/${encodeURIComponent(venueId)}/media`, {
        method: "POST",
        body: await toPhotoForm(asset)
    }));

// A 360° photo is one room of the virtual tour, so it needs a name ("Garden").
export const uploadVenuePanorama = async (venueId, asset, title) =>
    handleResponse(await apiFetch(`/venues/${encodeURIComponent(venueId)}/media`, {
        method: "POST",
        body: await toPhotoForm(asset, { type: "360", title })
    }));

export const renameVenueMedia = async (venueId, mediaId, title) =>
    handleResponse(await apiFetch(
        `/venues/${encodeURIComponent(venueId)}/media/${encodeURIComponent(mediaId)}`,
        { method: "PATCH", body: { title } }
    ));

export const deleteVenueMedia = async (venueId, mediaId) =>
    handleResponse(await apiFetch(
        `/venues/${encodeURIComponent(venueId)}/media/${encodeURIComponent(mediaId)}`,
        { method: "DELETE" }
    ));

// mediaIds in the new order; the first photo becomes the cover and the
// first 360° photo the room the tour starts in
export const reorderVenueMedia = async (venueId, mediaIds) =>
    handleResponse(await apiFetch(`/venues/${encodeURIComponent(venueId)}/media/order`, {
        method: "PUT",
        body: { mediaIds }
    }));

// --- 360° tour arrows. Each call answers with all of the venue's arrows.

// An arrow in room `fromMediaId`, pointing (yaw, pitch) in radians, that takes
// people to room `toMediaId`. Placing it again moves it.
export const placeTourLink = async (venueId, { fromMediaId, toMediaId, yaw, pitch }) =>
    handleResponse(await apiFetch(`/venues/${encodeURIComponent(venueId)}/tour-links`, {
        method: "POST",
        body: { fromMediaId, toMediaId, yaw, pitch }
    }));

export const removeTourLink = async (venueId, linkId) =>
    handleResponse(await apiFetch(
        `/venues/${encodeURIComponent(venueId)}/tour-links/${encodeURIComponent(linkId)}`,
        { method: "DELETE" }
    ));

// --- admin moderation
// changes: { status: "approved" | "rejected" | "pending" } and/or { isFeatured: true | false }
export const moderateVenue = async (id, changes) =>
    handleResponse(await apiFetch(`/venues/${encodeURIComponent(id)}/status`, { method: "PATCH", body: changes }));
