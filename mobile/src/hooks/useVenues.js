import { useCallback } from "react";
import * as venueApi from "../api/venueApi";
import * as lookupApi from "../api/lookupApi";
import useFetch from "./useFetch";
import usePaginatedList from "./usePaginatedList";

// Domain hooks: screens ask for "venues", not for URLs and pages.

// Public search. `filters` should be memoized (useMemo) by the caller.
export const useVenues = (filters) => {
    const fetchPage = useCallback((page) => venueApi.getVenues({ ...filters, page }), [filters]);
    return usePaginatedList(fetchPage);
};

// The signed-in owner's venues, in every status.
export const useMyVenues = () => {
    const fetchPage = useCallback((page) => venueApi.getMyVenues({ page }), []);
    return usePaginatedList(fetchPage);
};

export const useVenue = (id) => {
    const fetchVenue = useCallback(() => venueApi.getVenue(id), [id]);
    return useFetch(fetchVenue);
};

// Everything the add/edit venue form needs, loaded in parallel.
// `id` is undefined when adding a new venue.
export const useVenueFormData = (id) => {
    const loadFormData = useCallback(async () => {
        const [regions, styleTags, amenities, venue] = await Promise.all([
            lookupApi.getRegions(),
            lookupApi.getStyles(),
            lookupApi.getAmenities(),
            id ? venueApi.getVenue(id) : Promise.resolve(null)
        ]);
        return { regions, styleTags, amenities, venue };
    }, [id]);

    return useFetch(loadFormData);
};
