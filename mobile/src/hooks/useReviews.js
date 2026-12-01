import { useCallback } from "react";
import * as reviewApi from "../api/reviewApi";
import useFetch from "./useFetch";
import usePaginatedList from "./usePaginatedList";

// A venue's reviews, newest first, page by page.
export const useVenueReviews = (venueId) => {
    const fetchPage = useCallback((page) => reviewApi.getVenueReviews(venueId, { page }), [venueId]);
    return usePaginatedList(fetchPage);
};

// The signed-in couple's own review of a venue and whether they may write one.
// Pass enabled = false for everyone else (nothing is fetched).
export const useMyReview = (venueId, enabled = true) => {
    const fetchMine = useCallback(
        () => (enabled ? reviewApi.getMyReview(venueId) : Promise.resolve(null)),
        [venueId, enabled]
    );
    return useFetch(fetchMine);
};
