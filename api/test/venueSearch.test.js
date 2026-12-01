// Run with: npm test
const test = require("node:test");
const assert = require("node:assert/strict");
const { parseQuery } = require("../src/services/venueSearch/parseQuery");
const { scoreVenue } = require("../src/services/venueSearch/scoreVenue");

const labels = (parsed) => parsed.concepts.map((concept) => concept.label).sort();

test("short interests: 'nature and outdoor'", () => {
    const parsed = parseQuery("nature and outdoor");
    assert.deepEqual(labels(parsed), ["Nature", "Outdoor"]);
    assert.deepEqual(parsed.keywords, []);
    assert.equal(parsed.guests, null);
});

test("full description with numbers, place and amenities", () => {
    const parsed = parseQuery(
        "We dream of an outdoor garden wedding near Batroun for about 200 guests, budget around $30,000. We need parking and a bridal suite!"
    );
    assert.deepEqual(labels(parsed), ["Bridal suite", "Garden", "Outdoor", "Parking"]);
    assert.deepEqual(parsed.regions, ["North Lebanon"]);
    assert.equal(parsed.guests, 200);
    assert.equal(parsed.budget, 30000);
});

test("budget formats", () => {
    assert.equal(parseQuery("budget 25k").budget, 25000);
    assert.equal(parseQuery("max 15000 usd").budget, 15000);
    assert.equal(parseQuery("around 40 thousand dollars").budget, 40000);
    assert.equal(parseQuery("$12,500").budget, 12500);
});

test("guest formats", () => {
    assert.equal(parseQuery("150 people").guests, 150);
    assert.equal(parseQuery("for 300").guests, 300);
    assert.equal(parseQuery("a 2027 summer wedding").guests, null);
});

test("longest phrase wins: 'sea view' is beach, not mountain view", () => {
    assert.deepEqual(labels(parseQuery("sea view terrace")), ["Beach / sea", "Rooftop"]);
});

test("plurals and capitals", () => {
    assert.deepEqual(labels(parseQuery("GARDENS with Trees")), ["Garden", "Nature"]);
});

test("leftover words become keywords", () => {
    const parsed = parseQuery("olive trees and arched courtyards with a fountain");
    assert.ok(parsed.keywords.includes("fountain"));
    assert.ok(labels(parsed).includes("Heritage"));
});

test("owner-added amenities are searchable by their main word", () => {
    const parsed = parseQuery("must have a pool", { amenityNames: ["Infinity pool", "Parking"] });
    assert.deepEqual(labels(parsed), ["Infinity pool"]);
});

test("size and price hints", () => {
    const parsed = parseQuery("small affordable wedding");
    assert.deepEqual(parsed.sizeHints.map((hint) => hint.label), ["Intimate"]);
    assert.deepEqual(parsed.priceHints.map((hint) => hint.label), ["Affordable"]);
});

test("scoring explains the match", () => {
    const venue = {
        name: "Cedar Garden Estate",
        description: "Open-air garden venue surrounded by old olive trees.",
        address: "Broummana",
        styles: ["Garden", "Mountain View"],
        amenities: ["Parking", "Outdoor Ceremony Area"],
        capacityMin: 100, capacityMax: 450, priceMin: 15000
    };
    const result = scoreVenue(venue, parseQuery("nature outdoor with parking and a fountain"));
    assert.equal(result.score, 8); // Nature 3 (style) + Outdoor 3 (style) + Parking 2 (amenity); no fountain
    assert.equal(result.maxScore, 9);
    assert.ok(result.reasons.includes("Garden"));
    assert.ok(result.reasons.includes("Parking"));

    const beach = { ...venue, name: "Shore Club", address: "Batroun", styles: ["Beach"], amenities: [], description: "" };
    assert.equal(scoreVenue(beach, parseQuery("mountain view")).score, 0);
});

test("a style match outranks an amenity-only match", () => {
    const parsed = parseQuery("nature");
    const garden = { name: "A", description: "", styles: ["Garden"], amenities: [], capacityMin: 0, capacityMax: 1, priceMin: 0 };
    const beachClub = { name: "B", description: "", styles: ["Beach"], amenities: ["Outdoor Ceremony Area"], capacityMin: 0, capacityMax: 1, priceMin: 0 };
    assert.ok(scoreVenue(garden, parsed).score > scoreVenue(beachClub, parsed).score);
});

test("a concept found only in the description still counts, weakly", () => {
    const untagged = { name: "Lamar", description: "Seaside terrace with sunset views.", styles: [], amenities: [], capacityMin: 0, capacityMax: 1, priceMin: 0 };
    const result = scoreVenue(untagged, parseQuery("sunset by the sea"));
    assert.equal(result.score, 1);
    assert.ok(result.reasons[0].startsWith("mentions"));
});
