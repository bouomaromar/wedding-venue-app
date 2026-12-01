const tourLinkService = require("../services/tourLink.service");

// Both actions answer with all of the venue's arrows, so the editor can
// redraw without a second request.

const placeLink = async (req, res) => {
    const { fromMediaId, toMediaId, yaw, pitch } = req.body;
    const links = await tourLinkService.placeLink(req.params.id, { fromMediaId, toMediaId, yaw, pitch }, req.user);
    res.status(200).json(links);
};

const removeLink = async (req, res) => {
    const links = await tourLinkService.removeLink(req.params.id, req.params.linkId, req.user);
    res.status(200).json(links);
};

module.exports = {
    placeLink,
    removeLink
};
