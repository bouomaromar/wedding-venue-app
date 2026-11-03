const lookupRepository = require("../repositories/lookup.repository");
const { REGIONS } = require("../config/constants");

const getStyles = () => lookupRepository.findAllStyles();

const getAmenities = () => lookupRepository.findAllAmenities();

const getRegions = () => REGIONS;

// "  infinity   pool " -> "Infinity pool": tidy spacing and capitalise the
// first letter, so lists look consistent whoever typed them.
const tidyName = (name) => {
    const spaced = name.trim().replace(/\s+/g, " ");
    return spaced.charAt(0).toUpperCase() + spaced.slice(1);
};

// Adds an amenity an owner typed. If it already exists (in any upper/lower
// case) the existing one is returned instead of making a duplicate.
// Returns { amenity, created } so the controller can answer 201 or 200.
const addAmenity = async (rawName, user) => {
    const name = tidyName(rawName);

    const created = await lookupRepository.createAmenity(name, user.id);
    if (created) {
        return { amenity: created, created: true };
    }

    return { amenity: await lookupRepository.findAmenityByName(name), created: false };
};

module.exports = {
    getStyles,
    getAmenities,
    getRegions,
    addAmenity
};
