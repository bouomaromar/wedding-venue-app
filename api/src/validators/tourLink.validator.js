const { isUuid } = require("../utils/validation");

const isAngle = (value, min, max) =>
    typeof value === "number" && Number.isFinite(value) && value >= min && value <= max;

// POST /venues/:id/tour-links  { fromMediaId, toMediaId, yaw, pitch }  (radians)
const validateTourLink = (body) => {
    const errors = [];
    if (!isUuid(body.fromMediaId)) {
        errors.push("fromMediaId must be the id of a 360° spot");
    }
    if (!isUuid(body.toMediaId)) {
        errors.push("toMediaId must be the id of a 360° spot");
    }
    // any number of turns is fine for yaw; the service brings it into 0 .. 2π
    if (!isAngle(body.yaw, -100, 100)) {
        errors.push("yaw must be an angle in radians");
    }
    if (!isAngle(body.pitch, -Math.PI / 2, Math.PI / 2)) {
        errors.push("pitch must be an angle in radians between -π/2 and π/2");
    }
    return errors;
};

module.exports = { validateTourLink };
