const { CONCEPTS, REGION_PLACES, SIZE_HINTS, PRICE_HINTS, STOPWORDS } = require("./vocabulary");

// Turns what a couple typed into something the database can use:
//   "Outdoor garden wedding near Batroun for 200 guests, budget 30k, need parking"
//   -> concepts: Outdoor, Garden, Parking   (used for ranking)
//      regions: North Lebanon, guests: 200, budget: 30000   (strict filters)
//      keywords: words left over, matched against venue descriptions
//
// It's rule-based on purpose: every result can be explained ("matched
// because you wrote 'garden'"), it needs no external service, and it's the
// same content-based approach as the recommendation engine.

// Lowercase, accents and punctuation removed, plurals made singular, so
// "Gardens!" and "garden" compare equal.
const singular = (word) => {
    if (word.length > 4 && word.endsWith("ies")) return `${word.slice(0, -3)}y`;
    if (word.length > 3 && word.endsWith("s") && !word.endsWith("ss")) return word.slice(0, -1);
    return word;
};

const normalize = (text) => text
    .toLowerCase()
    .normalize("NFD").replace(/[̀-ͯ]/g, "")
    .replace(/[’']/g, "")
    .replace(/[–—]/g, "-")
    .replace(/[^a-z0-9$.,\s-]/g, " ")
    // keep "." and "," only inside numbers ("25,000", "1.5k"), not after words
    .replace(/(?<!\d)[.,]|[.,](?!\d)/g, " ")
    // a dash between two numbers is a range: "15-30k", "$15,000 - $30,000"
    .replace(/([\dk])\s*-\s*(?=[\d$])/g, "$1 to ")
    .replace(/-/g, " ")
    .split(/\s+/)
    .filter(Boolean)
    .map(singular)
    .join(" ");

const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const parseAmount = (digits, unit) => {
    const value = Number.parseFloat(digits.replace(/,/g, ""));
    if (!Number.isFinite(value)) return null;
    const multiplied = unit ? value * 1000 : value;
    // "budget 30" almost always means 30k for a wedding venue
    return Math.round(multiplied < 1000 ? multiplied * 1000 : multiplied);
};

// One amount of money inside a range: optional "$", the digits, optional
// "k"/"thousand", optional "usd"/"dollar" after it.
const AMOUNT = String.raw`(\$\s*)?(?<![\d,.])(\d[\d,.]*)\s*(k|thousand)?(\s*(?:\$|usd|dollar))?`;
const GUEST_WORDS = String.raw`(?:guest|people|person|pax|invitee|attendee|ppl)\b`;

// "budget of 15000 up to 30000", "between 20k and 30k", "$15,000 - $30,000",
// "15-30k" (normalize already turned the dash into "to"). Not followed by a
// guest word, so "150 to 200 guests" stays a guest count.
const RANGE_PATTERN = new RegExp(
    String.raw`(?:\b(?:between|from)\s+)?${AMOUNT}\s+(?:to|up to|and|till|until|through)\s+${AMOUNT}(?!\s*\+?\s*${GUEST_WORDS})`
);
const MONEY_WORDS = /\b(?:budget|price|cost|spend|afford|usd|dollar)/;

// Returns { min, max } for a money range, or null. Two plain numbers count as
// money only when something says so ("$", "k", "budget"...) or both are in
// the thousands, so "between 150 and 200" isn't read as dollars.
const extractBudgetRange = (text) => {
    const match = text.match(RANGE_PATTERN);
    if (!match) return null;

    const [whole, dollar1, digits1, unit1, currency1, dollar2, digits2, unit2, currency2] = match;
    const plain1 = Number.parseFloat(digits1.replace(/,/g, ""));
    const plain2 = Number.parseFloat(digits2.replace(/,/g, ""));
    const looksLikeMoney = Boolean(dollar1 || unit1 || currency1 || dollar2 || unit2 || currency2)
        || MONEY_WORDS.test(text)
        || (plain1 >= 1000 && plain2 >= 1000);
    if (!looksLikeMoney) return null;

    // "15 to 30k": the "k" belongs to both numbers
    const first = parseAmount(digits1, unit1 ?? unit2);
    const second = parseAmount(digits2, unit2);
    if (first === null || second === null) return null;

    return { min: Math.min(first, second), max: Math.max(first, second), matched: whole };
};

// Finds the budget ("$25,000", "20k", "30 thousand", "15000 usd", "budget 40k",
// or a range like "15000 up to 30000") and the guest count ("200 guests",
// "for 150 people"), and removes them from the text so their numbers aren't
// read twice. `budget` is the most the couple can spend; `budgetMin` is the
// lower end of a range, kept only to show the couple how they were understood.
const extractNumbers = (text) => {
    let rest = ` ${text} `;
    let budget = null;
    let budgetMin = null;
    let guests = null;

    const range = extractBudgetRange(rest);
    if (range) {
        budget = range.max;
        budgetMin = range.min < range.max ? range.min : null;
        rest = rest.replace(range.matched, " ");
    }

    const budgetPatterns = [
        /\$\s*(\d[\d,.]*)\s*(k|thousand)?\b/,
        /\b(\d[\d,.]*)\s*(k|thousand)\b(?:\s*(?:\$|usd|dollar))?/,
        /\b(\d[\d,.]*)\s*(?:\$|usd|dollar)/,
        /\bbudget\s*(?:of|is|around|about|under|max|up to)?\s*(\d[\d,.]*)\s*(k|thousand)?/
    ];
    for (const pattern of range ? [] : budgetPatterns) {
        const match = rest.match(pattern);
        if (match) {
            budget = parseAmount(match[1], match[2]);
            rest = rest.replace(match[0], " ");
            break;
        }
    }

    const guestPatterns = [
        /\b(\d{2,4})\s*\+?\s*(?:guest|people|person|pax|invitee|attendee|ppl)\b/,
        /\b(?:guest list of|for|around|about|up to|approximately)\s+(\d{2,4})\b/
    ];
    for (const pattern of guestPatterns) {
        const match = rest.match(pattern);
        const count = match && Number(match[1]);
        if (count && count >= 10 && count <= 3000) {
            guests = count;
            rest = rest.replace(match[0], " ");
            break;
        }
    }

    return { budget, budgetMin, guests, rest };
};

// Everything the text can match, longest phrases first, so "sea view" wins
// over "view" and "bridal room" over "room".
const buildMatchers = (amenityNames) => {
    const matchers = [];
    const addPhrase = (phrase, target) => {
        const normalized = normalize(phrase);
        if (normalized) matchers.push({ phrase: normalized, ...target });
    };

    for (const concept of CONCEPTS) {
        concept.phrases.forEach((phrase) => addPhrase(phrase, { kind: "concept", concept }));
    }

    // amenities owners added themselves ("Infinity pool") become searchable too,
    // by their full name and by their main word ("pool")
    const known = new Set(CONCEPTS.flatMap((concept) => concept.amenities ?? []).map((name) => name.toLowerCase()));
    for (const name of amenityNames) {
        if (known.has(name.toLowerCase())) continue;
        const concept = { label: name, amenities: [name] };
        addPhrase(name, { kind: "concept", concept });
        const words = normalize(name).split(" ").filter((word) => word.length >= 4 && !STOPWORDS.has(word));
        if (words.length > 1) addPhrase(words[words.length - 1], { kind: "concept", concept });
    }

    for (const [region, places] of Object.entries(REGION_PLACES)) {
        places.forEach((place) => addPhrase(place, { kind: "region", region }));
    }
    for (const hint of SIZE_HINTS) {
        hint.phrases.forEach((phrase) => addPhrase(phrase, { kind: "size", hint }));
    }
    for (const hint of PRICE_HINTS) {
        hint.phrases.forEach((phrase) => addPhrase(phrase, { kind: "price", hint }));
    }

    return matchers.sort((a, b) => b.phrase.length - a.phrase.length);
};

const dollars = (amount) => `$${amount.toLocaleString("en-US")}`;
const budgetLabel = (min, max) => (min ? `${dollars(min)} – ${dollars(max)}` : `Up to ${dollars(max)}`);

// Returns what the text asks for, plus `understood`: the list shown to the
// couple as "Looking for: ..." so they can see how their words were read.
const parseQuery = (rawText, { amenityNames = [] } = {}) => {
    const { budget, budgetMin, guests, rest } = extractNumbers(` ${normalize(rawText)} `);
    let text = rest;

    const concepts = new Map();
    const regions = new Set();
    const sizeHints = new Set();
    const priceHints = new Set();

    for (const matcher of buildMatchers(amenityNames)) {
        const pattern = new RegExp(`(^|\\s)${escapeRegex(matcher.phrase)}(?=\\s|$)`, "g");
        if (!pattern.test(text)) continue;

        // remove the phrase so shorter phrases inside it don't match again
        text = text.replace(pattern, " ");

        if (matcher.kind === "concept") concepts.set(matcher.concept.label, matcher.concept);
        if (matcher.kind === "region") regions.add(matcher.region);
        if (matcher.kind === "size") sizeHints.add(matcher.hint);
        if (matcher.kind === "price") priceHints.add(matcher.hint);
    }

    // what's left: meaningful words to look for in names and descriptions
    const keywords = [...new Set(
        // numbers ("2027", "30k") are never description words
        text.split(/\s+/).filter((word) => word.length >= 3 && !STOPWORDS.has(word) && !/^[\d$.,]+(k|thousand)?$/.test(word))
    )].slice(0, 8);

    const understood = [
        ...[...concepts.values()].map((concept) => ({ kind: "feature", label: concept.label })),
        ...[...sizeHints].map((hint) => ({ kind: "feature", label: hint.label })),
        ...[...priceHints].map((hint) => ({ kind: "feature", label: hint.label })),
        ...[...regions].map((region) => ({ kind: "region", label: region })),
        ...(guests ? [{ kind: "guests", label: `${guests} guests` }] : []),
        ...(budget ? [{ kind: "budget", label: budgetLabel(budgetMin, budget) }] : []),
        ...keywords.map((word) => ({ kind: "keyword", label: `“${word}”` }))
    ];

    return {
        concepts: [...concepts.values()],
        sizeHints: [...sizeHints],
        priceHints: [...priceHints],
        regions: [...regions],
        guests,
        budget,
        budgetMin,
        keywords,
        understood
    };
};

module.exports = { parseQuery, normalize };
