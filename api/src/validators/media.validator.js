const { isUuidList } = require("../utils/validation");

// PUT /venues/:id/media/order  { mediaIds: [...] }
const validateMediaOrder = (body) =>
    isUuidList(body.mediaIds) && body.mediaIds.length > 0 && body.mediaIds.length <= 100
        ? []
        : ["mediaIds must be a non-empty list of photo ids"];

module.exports = { validateMediaOrder };
