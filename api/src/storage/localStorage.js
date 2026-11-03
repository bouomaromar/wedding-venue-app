const fs = require("fs/promises");
const path = require("path");
const crypto = require("crypto");

// Saves uploaded files on this computer, in api/uploads/, and app.js serves
// them at /uploads/... . Fine for development and the demo.
//
// The design document puts media in cloud object storage (S3 / Cloudflare R2)
// behind a CDN. To switch, write a cloudStorage.js with the same three
// functions (save, remove, isOwnUrl) and change the one line in storage/index.js.
// Nothing else in the API needs to change.

const UPLOADS_DIR = path.join(__dirname, "..", "..", "uploads");
const PUBLIC_PREFIX = "/uploads/";

// Saves the bytes under uploads/<folder>/<random name>.<extension> and returns
// the URL to store in the database. The file name is random, never the
// name the phone sent, so nobody can overwrite or guess another file.
const save = async ({ buffer, folder, extension }) => {
    const fileName = `${crypto.randomUUID()}.${extension}`;
    const directory = path.join(UPLOADS_DIR, folder);

    await fs.mkdir(directory, { recursive: true });
    await fs.writeFile(path.join(directory, fileName), buffer);

    return `${PUBLIC_PREFIX}${folder}/${fileName}`;
};

// True for URLs this adapter created (seeded demo photos are external links).
const isOwnUrl = (url) => typeof url === "string" && url.startsWith(PUBLIC_PREFIX);

// Deletes a file this adapter saved. Ignores anything else, and anything that
// would resolve outside the uploads folder (e.g. "/uploads/../.env").
const remove = async (url) => {
    if (!isOwnUrl(url)) {
        return;
    }

    const filePath = path.resolve(UPLOADS_DIR, url.slice(PUBLIC_PREFIX.length));
    if (!filePath.startsWith(UPLOADS_DIR + path.sep)) {
        return;
    }

    try {
        await fs.unlink(filePath);
    } catch (error) {
        if (error.code !== "ENOENT") {
            throw error;
        }
    }
};

module.exports = {
    UPLOADS_DIR,
    PUBLIC_PREFIX,
    save,
    remove,
    isOwnUrl
};
