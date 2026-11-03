const mediaService = require("../services/media.service");

// Each action answers with the venue's full, ordered media list, so the app
// can redraw its photo grid without a second request.

const uploadPhoto = async (req, res) => {
    const media = await mediaService.uploadPhoto(req.params.id, req.file, req.user);
    res.status(201).json(media);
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
    uploadPhoto,
    deleteMedia,
    reorderMedia
};
