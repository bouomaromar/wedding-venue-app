// Everything about the venue form that isn't UI: starting values, converting
// between the API's venue and the form's fields, and validation. Keeping it out
// of the screen makes the screen shorter and these rules easy to read and test.

// Text inputs always hold strings, so numbers are kept as strings until saving.
export const emptyVenueForm = {
    name: "",
    region: null,
    address: "",
    description: "",
    capacityMin: "",
    capacityMax: "",
    priceMin: "",
    priceMax: "",
    // false: couples see "Price on request", but budget searches still use the price
    showPrice: true,
    styleIds: [],
    amenityIds: [],
    // not editable on this screen yet (the map picker comes with media/location),
    // but carried along so editing a venue doesn't erase its location
    latitude: null,
    longitude: null
};

// API venue (from GET /venues/:id) -> form fields, for the edit screen.
export const toFormValues = (venue) => ({
    name: venue.name,
    region: venue.region,
    address: venue.address ?? "",
    description: venue.description ?? "",
    capacityMin: String(venue.capacityMin),
    capacityMax: String(venue.capacityMax),
    priceMin: String(venue.priceMin),
    priceMax: String(venue.priceMax),
    showPrice: venue.showPrice ?? true,
    styleIds: venue.styles.map((style) => style.id),
    amenityIds: venue.amenities.map((amenity) => amenity.id),
    latitude: venue.latitude,
    longitude: venue.longitude
});

// Form fields -> the body POST /venues and PUT /venues/:id expect.
export const toPayload = (form) => ({
    name: form.name.trim(),
    region: form.region,
    address: form.address.trim() || null,
    description: form.description.trim() || null,
    capacityMin: Number(form.capacityMin),
    capacityMax: Number(form.capacityMax),
    priceMin: Number(form.priceMin),
    priceMax: Number(form.priceMax),
    showPrice: form.showPrice,
    styleIds: form.styleIds,
    amenityIds: form.amenityIds,
    latitude: form.latitude,
    longitude: form.longitude
});

const isWholeNumber = (value) => /^\d+$/.test(value.trim());

// Same rules as the API's venue.validator.js, checked here first so the owner
// gets instant feedback. The API still checks everything again.
// Returns { fieldName: "message" }; an empty object means the form is valid.
export const validateVenueForm = (form) => {
    const errors = {};
    const name = form.name.trim();

    if (name.length < 2 || name.length > 150) {
        errors.name = "Name must be between 2 and 150 characters";
    }

    if (!form.region) {
        errors.region = "Choose the region";
    }

    if (!isWholeNumber(form.capacityMin) || !isWholeNumber(form.capacityMax)) {
        errors.capacity = "Enter both capacities as whole numbers";
    } else if (Number(form.capacityMax) < 1) {
        errors.capacity = "Maximum capacity must be at least 1";
    } else if (Number(form.capacityMax) < Number(form.capacityMin)) {
        errors.capacity = "Maximum can't be less than minimum";
    }

    if (!isWholeNumber(form.priceMin) || !isWholeNumber(form.priceMax)) {
        errors.price = "Enter both prices as whole numbers (USD)";
    } else if (Number(form.priceMax) < Number(form.priceMin)) {
        errors.price = "Maximum can't be less than minimum";
    }

    if (form.description.trim().length > 2000) {
        errors.description = "Description can be at most 2000 characters";
    }

    return errors;
};
