// Run with: npm test
const test = require("node:test");
const assert = require("node:assert/strict");
const { validateReview } = require("../src/validators/review.validator");
const { todayInLebanon } = require("../src/utils/dates");

test("a rating of 1 to 5 whole stars, with or without a comment", () => {
    for (const rating of [1, 3, 5, "4"]) {
        assert.deepEqual(validateReview({ rating }), [], String(rating));
    }
    assert.deepEqual(validateReview({ rating: 5, comment: "Beautiful garden, great team" }), []);
    assert.deepEqual(validateReview({ rating: 5, comment: "" }), []);
});

test("ratings outside 1 to 5, or half stars, are refused", () => {
    for (const rating of [0, 6, 4.5, -1, "five", undefined, null]) {
        assert.equal(validateReview({ rating }).length, 1, String(rating));
    }
});

test("comments are at most 1000 characters", () => {
    assert.deepEqual(validateReview({ rating: 4, comment: "x".repeat(1000) }), []);
    assert.equal(validateReview({ rating: 4, comment: "x".repeat(1001) }).length, 1);
    assert.equal(validateReview({ rating: 4, comment: 42 }).length, 1);
});

test("the wedding day counts in Lebanon's time zone", () => {
    // 22:30 UTC on 4 May is already 5 May in Beirut: a 5 May wedding can be reviewed
    assert.equal(todayInLebanon(new Date("2027-05-04T22:30:00Z")), "2027-05-05");
    assert.equal(todayInLebanon(new Date("2027-05-04T20:30:00Z")), "2027-05-04");
});
