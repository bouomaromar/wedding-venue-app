const mediaService = require("../services/media.service");

// Each action answers with the venue's full, ordered media list, so the app
// can redraw its photo grid without a second request.

const uploadMedia = async (req, res) => {
    const type = req.body.type ?? "photo";
    const title = typeof req.body.title === "string" ? req.body.title.trim() : null;
    const media = await mediaService.uploadMedia(req.params.id, req.file, { type, title }, req.user);
    res.status(201).json(media);
};

const renameMedia = async (req, res) => {
    const media = await mediaService.renameMedia(req.params.id, req.params.mediaId, req.body.title.trim(), req.user);
    res.status(200).json(media);
};

const deleteMedia = async (req, res) => {
    const media = await mediaService.deleteMedia(req.params.id, req.params.mediaId, req.user);
    res.status(200).json(media);
};

const reorderMedia = async (req, res) => {
    const media = await mediaService.reorderMedia(req.params.id, req.body.mediaIds, req.user);
    res.status(200).json(media);
};

module.exports = {
    uploadMedia,
    renameMedia,
    deleteMedia,
    reorderMedia
};
