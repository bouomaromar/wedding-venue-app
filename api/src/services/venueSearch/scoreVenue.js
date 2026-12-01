const { normalize } = require("./parseQuery");

// How much each kind of match counts. A style or amenity the venue really
// has is strong evidence; a word that only appears in its description is weak.
const WEIGHTS = {
    style: 3,     // the venue's style tags (Garden, Beach...) say what it *is*
    amenity: 2,   // amenities say what it *has*
    hint: 2,      // size / price hints
    keyword: 1    // a word found in its name or description
};

// Scores one venue against a parsed description and explains why.
// `venue` needs: name, description, address, styles (names), amenities (names),
// capacityMin, capacityMax, priceMin.
// Returns { score, maxScore, reasons } where reasons are short labels shown
// on the card, e.g. ["Garden", "Outdoor Ceremony Area", "mentions “olive”"].
const scoreVenue = (venue, parsed) => {
    const venueTags = new Set([...venue.styles, ...venue.amenities].map((name) => name.toLowerCase()));
    const venueText = ` ${normalize(`${venue.name} ${venue.description ?? ""} ${venue.address ?? ""}`)} `;

    let score = 0;
    let maxScore = 0;
    const reasons = [];
    const addReason = (label) => {
        if (!reasons.includes(label)) reasons.push(label);
    };

    // A concept ("Nature") counts once: full points when a style matches,
    // fewer when only an amenity does (a beach club with an outdoor ceremony
    // area is somewhat "nature", a garden estate is fully).
    for (const concept of parsed.concepts) {
        const styles = (concept.styles ?? []).filter((tag) => venueTags.has(tag.toLowerCase()));
        const amenities = (concept.amenities ?? []).filter((tag) => venueTags.has(tag.toLowerCase()));
        maxScore += concept.styles?.length ? WEIGHTS.style : WEIGHTS.amenity;

        if (styles.length > 0) {
            score += WEIGHTS.style;
        } else if (amenities.length > 0) {
            score += WEIGHTS.amenity;
        } else {
            // no matching tag, but the owner's description may still say it
            // ("seaside terrace" for a venue nobody tagged as Beach): weaker evidence
            const phrase = (concept.phrases ?? []).map(normalize).find((p) => p && venueText.includes(` ${p} `));
            if (phrase) {
                score += WEIGHTS.keyword;
                addReason(`mentions “${phrase}”`);
            }
        }
        [...styles, ...amenities].forEach(addReason);
    }

    for (const hint of [...parsed.sizeHints, ...parsed.priceHints]) {
        maxScore += WEIGHTS.hint;
        if (hint.fits(venue)) {
            score += WEIGHTS.hint;
            addReason(hint.label);
        }
    }

    for (const word of parsed.keywords) {
        maxScore += WEIGHTS.keyword;
        if (venueText.includes(` ${word} `)) {
            score += WEIGHTS.keyword;
            addReason(`mentions “${word}”`);
        }
    }

    return { score, maxScore, reasons };
};

module.exports = { scoreVenue, WEIGHTS };
