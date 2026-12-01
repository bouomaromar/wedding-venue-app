const { isUuidList, isText } = require("../utils/validation");

const isTitle = (value) => isText(value, { min: 1, max: 60 });

// PUT /venues/:id/media/order  { mediaIds: [...] }
const validateMediaOrder = (body) =>
    isUuidList(body.mediaIds) && body.mediaIds.length > 0 && body.mediaIds.length <= 100
        ? []
        : ["mediaIds must be a non-empty list of photo ids"];

const MEDIA_TYPES = ["photo", "360"];

// Text fields sent with an upload (multipart form): type and, for 360° rooms, title.
// Runs after the file is read, because multer fills req.body.
const validateMediaUpload = (body) => {
    const errors = [];
    const type = body.type ?? "photo";

    if (!MEDIA_TYPES.includes(type)) {
        errors.push(`type must be one of: ${MEDIA_TYPES.join(", ")}`);
    }
    if (type === "360" && !isTitle(body.title)) {
        errors.push("Give this 360° photo a room name (1 to 60 characters), e.g. \"Garden\"");
    }
    return errors;
};

// PATCH /venues/:id/media/:mediaId  { title }
const validateMediaTitle = (body) => (isTitle(body.title) ? [] : ["title must be 1 to 60 characters"]);

module.exports = { validateMediaOrder, validateMediaUpload, validateMediaTitle };
