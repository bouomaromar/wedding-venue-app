// Letters (any language, so Arabic works too), numbers, spaces and a few
// symbols that appear in real amenity names ("Kids' area", "Bar & lounge").
const AMENITY_PATTERN = /^[\p{L}\p{N} &'’\-/().]+$/u;

const validateAmenity = (body) => {
    const name = typeof body.name === "string" ? body.name.trim().replace(/\s+/g, " ") : "";

    if (name.length < 2 || name.length > 50) {
        return ["Amenity name must be between 2 and 50 characters"];
    }
    if (!AMENITY_PATTERN.test(name)) {
        return ["Amenity name can only use letters, numbers, spaces and & ' - / ( ) ."];
    }
    return [];
};

module.exports = { validateAmenity };
