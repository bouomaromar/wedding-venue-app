const lookupService = require("../services/lookup.service");

const getStyles = async (req, res) => {
    res.status(200).json(await lookupService.getStyles());
};

const getAmenities = async (req, res) => {
    res.status(200).json(await lookupService.getAmenities());
};

const getRegions = (req, res) => {
    res.status(200).json(lookupService.getRegions());
};

// 201 when a new amenity was made, 200 when an existing one was reused
const addAmenity = async (req, res) => {
    const { amenity, created } = await lookupService.addAmenity(req.body.name, req.user);
    res.status(created ? 201 : 200).json(amenity);
};

module.exports = {
    getStyles,
    getAmenities,
    getRegions,
    addAmenity
};
