// Works out an image's real type from its first bytes ("magic numbers").
// The type a phone *says* it sent can be faked, so this is what decides whether
// an upload is accepted. Returns "jpg", "png", "webp", "heic" or null.
const detectImageType = (buffer) => {
    if (!Buffer.isBuffer(buffer) || buffer.length < 12) {
        return null;
    }

    // JPEG: FF D8 FF
    if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
        return "jpg";
    }

    // PNG: 89 50 4E 47 0D 0A 1A 0A
    if (buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) {
        return "png";
    }

    // WebP: "RIFF" ???? "WEBP"
    if (buffer.toString("ascii", 0, 4) === "RIFF" && buffer.toString("ascii", 8, 12) === "WEBP") {
        return "webp";
    }

    // HEIC / HEIF (iPhone photos): "ftyp" at byte 4 followed by a HEIF brand
    if (buffer.toString("ascii", 4, 8) === "ftyp") {
        const brand = buffer.toString("ascii", 8, 12);
        if (["heic", "heix", "hevc", "hevx", "mif1", "msf1"].includes(brand)) {
            return "heic";
        }
    }

    return null;
};

module.exports = detectImageType;
