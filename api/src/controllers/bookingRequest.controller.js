const bookingRequestService = require("../services/bookingRequest.service");

const sendRequest = async (req, res) => {
    const { venueId, eventDate, guestCount, budget, contactPhone, contactMethod, message } = req.body;
    const request = await bookingRequestService.sendRequest(req.user, {
        venueId, eventDate, guestCount, budget, contactPhone, contactMethod, message
    });
    res.status(201).json(request);
};

const listMyRequests = async (req, res) => {
    res.status(200).json(await bookingRequestService.listMyRequests(req.user, req.query));
};

const listReceivedRequests = async (req, res) => {
    res.status(200).json(await bookingRequestService.listReceivedRequests(req.user, req.query));
};

const cancelRequest = async (req, res) => {
    res.status(200).json(await bookingRequestService.cancelRequest(req.params.id, req.user));
};

const updateRequestStatus = async (req, res) => {
    res.status(200).json(await bookingRequestService.updateRequestStatus(req.params.id, req.body.status, req.user));
};

module.exports = {
    sendRequest,
    listMyRequests,
    listReceivedRequests,
    cancelRequest,
    updateRequestStatus
};
