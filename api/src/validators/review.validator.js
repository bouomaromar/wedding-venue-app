const { isMissing, isText, isWholeNumber } = require("../utils/validation");

// PUT /venues/:venueId/reviews/mine  { rating: 1-5, comment? }
const validateReview = (body) => {
    const errors = [];
    if (!isWholeNumber(body.rating, { min: 1, max: 5 })) {
        errors.push("Rating must be a whole number of stars from 1 to 5");
    }
    if (!isMissing(body.comment) && !isText(body.comment, { min: 0, max: 1000 })) {
        errors.push("Comment must be text of at most 1000 characters");
    }
    return errors;
};

module.exports = { validateReview };
