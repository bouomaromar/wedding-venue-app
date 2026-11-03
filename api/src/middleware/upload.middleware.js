const multer = require("multer");
const { badRequest, AppError } = require("../utils/AppError");

const MAX_PHOTO_MB = 10;

// Reads one file from a multipart/form-data request into memory (req.file).
// The bytes stay in memory so the service can check the real file type before
// anything is written to disk.
const parser = multer({
    storage: multer.memoryStorage(),
    limits: {
        fileSize: MAX_PHOTO_MB * 1024 * 1024,
        files: 1,
        fields: 5
    }
}).single("file");

// Wraps multer so its errors come back in the API's usual error shape.
const uploadPhoto = (req, res, next) => {
    parser(req, res, (error) => {
        if (!error) {
            if (!req.file) {
                return next(badRequest("Attach a photo in the \"file\" field"));
            }
            return next();
        }

        // the rest of the upload won't be read, so tell the phone to close the
        // connection after this answer instead of reusing a half-sent request
        res.set("Connection", "close");

        if (error instanceof multer.MulterError) {
            if (error.code === "LIMIT_FILE_SIZE") {
                return next(new AppError(413, "FILE_TOO_LARGE", `Photos can be at most ${MAX_PHOTO_MB} MB`));
            }
            return next(badRequest("Send one photo in the \"file\" field"));
        }

        next(error);
    });
};

module.exports = { uploadPhoto, MAX_PHOTO_MB };
