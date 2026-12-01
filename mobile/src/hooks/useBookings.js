import { useCallback } from "react";
import * as bookingApi from "../api/bookingApi";
import * as favoriteApi from "../api/favoriteApi";
import usePaginatedList from "./usePaginatedList";

// The couple's saved venues (Favorites tab).
export const useFavoriteVenues = () => {
    const fetchPage = useCallback((page) => favoriteApi.getFavorites({ page }), []);
    return usePaginatedList(fetchPage);
};

// The couple's booking requests (Bookings tab).
export const useMyBookingRequests = () => {
    const fetchPage = useCallback((page) => bookingApi.getMyBookingRequests({ page }), []);
    return usePaginatedList(fetchPage);
};

// Requests sent to the owner's venues; `status` filters ("" = all).
// meta.newCount is how many are still unhandled (for the tab badge).
export const useReceivedRequests = (status) => {
    const fetchPage = useCallback((page) => bookingApi.getReceivedRequests({ page, status }), [status]);
    return usePaginatedList(fetchPage);
};
