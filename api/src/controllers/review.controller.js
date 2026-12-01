const reviewService = require("../services/review.service");

const listReviews = async (req, res) => {
    res.status(200).json(await reviewService.listReviews(req.params.venueId, req.user, req.query));
};

const getMyReview = async (req, res) => {
    res.status(200).json(await reviewService.getMyReview(req.params.venueId, req.user));
};

// 201 for a first review, 200 when it replaced the couple's earlier one
const saveMyReview = async (req, res) => {
    const { rating, comment } = req.body;
    const { review, created } = await reviewService.saveMyReview(req.params.venueId, req.user, { rating, comment });
    res.status(created ? 201 : 200).json(review);
};

const deleteMyReview = async (req, res) => {
    await reviewService.deleteMyReview(req.params.venueId, req.user);
    res.status(204).end();
};

const removeReview = async (req, res) => {
    await reviewService.removeReview(req.params.venueId, req.params.reviewId);
    res.status(204).end();
};

module.exports = {
    listReviews,
    getMyReview,
    saveMyReview,
    deleteMyReview,
    removeReview
};
