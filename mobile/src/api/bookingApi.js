import apiFetch from "./apiFetch";
import handleResponse from "./handleResponse";

// Booking requests. No calendar: the couple sends what they have in mind and
// the venue's team contacts them privately to arrange the rest.

// couples
// request: { venueId, eventDate: "YYYY-MM-DD", guestCount, budget, contactPhone, contactMethod, message }
export const sendBookingRequest = async (request) =>
    handleResponse(await apiFetch("/booking-requests", { method: "POST", body: request }));

export const getMyBookingRequests = async ({ page } = {}) =>
    handleResponse(await apiFetch(`/booking-requests/mine?page=${page ?? 1}`));

export const cancelBookingRequest = async (id) =>
    handleResponse(await apiFetch(`/booking-requests/${encodeURIComponent(id)}/cancel`, { method: "PATCH" }));

// venue owners. Answers { data, ..., newCount } (newCount: still unhandled, any filter)
export const getReceivedRequests = async ({ page, status } = {}) => {
    const query = new URLSearchParams({ page: String(page ?? 1), ...(status ? { status } : {}) });
    return handleResponse(await apiFetch(`/booking-requests/received?${query}`));
};

// status: "contacted" | "booked" | "declined"
export const updateRequestStatus = async (id, status) =>
    handleResponse(await apiFetch(`/booking-requests/${encodeURIComponent(id)}/status`, { method: "PATCH", body: { status } }));
