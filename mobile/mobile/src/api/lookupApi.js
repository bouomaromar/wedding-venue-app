import apiFetch from "./apiFetch";
import handleResponse from "./handleResponse";

export const getRegions = async () => handleResponse(await apiFetch("/regions"));

export const getStyles = async () => handleResponse(await apiFetch("/styles"));

export const getAmenities = async () => handleResponse(await apiFetch("/amenities"));

// Owners can add an amenity that isn't in the list. If it already exists
// (any upper/lower case), the API returns the existing one.
export const addAmenity = async (name) =>
    handleResponse(await apiFetch("/amenities", { method: "POST", body: { name } }));
