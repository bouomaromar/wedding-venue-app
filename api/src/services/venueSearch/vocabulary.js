// The words couples use, mapped to what the database knows about venues.
// This is the "knowledge" of the description search: to teach it a new
// word, add it here. Phrases are lowercase; plurals are handled automatically
// ("gardens" matches "garden"), so list the singular.
//
// Each concept links a set of phrases to style tags and/or amenities (names
// exactly as in the style_tags / amenities tables). A venue matches a concept
// when it has at least one of them.

const CONCEPTS = [
    {
        label: "Nature",
        phrases: ["nature", "natural", "green", "greenery", "tree", "forest", "pine", "olive", "wood", "woodland", "flower", "floral", "park", "lush"],
        styles: ["Garden", "Mountain View"],
        amenities: ["Outdoor Ceremony Area"]
    },
    {
        label: "Outdoor",
        phrases: ["outdoor", "outdoors", "outside", "open air", "open-air", "al fresco", "under the sky", "under the stars", "fresh air"],
        styles: ["Garden", "Beach", "Rooftop", "Mountain View"],
        amenities: ["Outdoor Ceremony Area"]
    },
    {
        label: "Indoor",
        phrases: ["indoor", "indoors", "inside", "hall", "covered", "air conditioned", "ac"],
        styles: ["Ballroom"],
        amenities: ["Indoor Backup"]
    },
    {
        label: "Garden",
        phrases: ["garden", "lawn", "orchard", "botanical"],
        styles: ["Garden"]
    },
    {
        label: "Beach / sea",
        phrases: ["beach", "sea", "seaside", "sea view", "seafront", "beachfront", "coast", "coastal", "shore", "waterfront", "marina", "port", "sunset", "mediterranean", "ocean", "sand"],
        styles: ["Beach"]
    },
    {
        label: "Mountain view",
        phrases: ["mountain", "mountain view", "hill", "hilltop", "valley", "view", "panoramic", "scenic", "cedar"],
        styles: ["Mountain View"]
    },
    {
        label: "Ballroom",
        phrases: ["ballroom", "grand hall", "chandelier", "glamorous", "glam", "black tie", "formal"],
        styles: ["Ballroom"]
    },
    {
        label: "Rooftop",
        phrases: ["rooftop", "roof", "terrace", "skyline", "city view", "city light"],
        styles: ["Rooftop"]
    },
    {
        label: "Rustic",
        phrases: ["rustic", "barn", "countryside", "village", "farm", "boho", "bohemian", "earthy", "vineyard", "winery"],
        styles: ["Rustic"]
    },
    {
        label: "Heritage",
        phrases: ["heritage", "historic", "historical", "old", "ancient", "palace", "castle", "traditional", "authentic", "ottoman", "stone", "arch", "arched", "courtyard", "lebanese house", "classic"],
        styles: ["Heritage"]
    },
    {
        label: "Modern",
        phrases: ["modern", "contemporary", "minimal", "minimalist", "chic", "sleek", "trendy", "industrial"],
        styles: ["Modern"]
    },
    {
        label: "Luxury",
        phrases: ["luxury", "luxurious", "elegant", "elegance", "upscale", "high end", "fancy", "lavish", "exclusive", "five star", "5 star"],
        styles: ["Ballroom", "Heritage"]
    },
    { label: "Parking", phrases: ["parking", "car park", "park the car", "cars"], amenities: ["Parking"] },
    { label: "Valet", phrases: ["valet"], amenities: ["Valet"] },
    { label: "Catering", phrases: ["catering", "caterer", "food", "dinner", "buffet", "menu", "in house catering", "chef"], amenities: ["In-house Catering"] },
    { label: "Bridal suite", phrases: ["bridal suite", "bridal room", "getting ready", "dressing room", "bride room"], amenities: ["Bridal Suite"] },
    { label: "Outdoor ceremony", phrases: ["outdoor ceremony", "ceremony outside", "ceremony area"], amenities: ["Outdoor Ceremony Area"] },
    { label: "Rain backup", phrases: ["rain", "winter", "backup", "bad weather", "rain plan"], amenities: ["Indoor Backup"] },
    { label: "Accommodation", phrases: ["accommodation", "hotel", "stay", "overnight", "room", "rooms", "sleep", "guest room", "resort"], amenities: ["Accommodation"] },
    { label: "Generator", phrases: ["generator", "electricity", "power", "power cut", "backup power"], amenities: ["Generator"] },
    { label: "Wheelchair access", phrases: ["wheelchair", "accessible", "accessibility", "elderly", "disabled", "step free"], amenities: ["Wheelchair Access"] },
    { label: "Sound system", phrases: ["sound system", "sound", "dj", "music", "dance floor", "dancing", "speakers", "band", "dabke", "zaffe"], amenities: ["Sound System"] }
];

// Place names -> Lebanon's governorates (the venues.region values).
const REGION_PLACES = {
    Beirut: ["beirut", "gemmayzeh", "achrafieh", "ashrafieh", "hamra", "mar mikhael", "downtown", "verdun", "raouche"],
    "Mount Lebanon": ["mount lebanon", "broummana", "beit mery", "aley", "baabda", "chouf", "shouf", "metn", "deir el qamar", "beiteddine", "bhamdoun", "dbayeh", "rabieh"],
    "Keserwan-Jbeil": ["keserwan", "kesrouan", "jbeil", "byblos", "jounieh", "harissa", "faraya", "kaslik", "ghazir", "adma"],
    "North Lebanon": ["north lebanon", "the north", "north", "batroun", "tripoli", "anfeh", "chekka", "koura", "ehden", "zgharta", "bsharri", "bcharre"],
    Akkar: ["akkar", "halba", "qoubaiyat"],
    Bekaa: ["bekaa", "beqaa", "zahle", "zahleh", "chtaura", "anjar", "rayak"],
    "Baalbek-Hermel": ["baalbek", "hermel"],
    "South Lebanon": ["south lebanon", "the south", "south", "tyre", "sour", "saida", "sidon", "jezzine", "naqoura"],
    Nabatieh: ["nabatieh", "marjayoun", "hasbaya"]
};

// "small/intimate" and "big" weddings are about size, not a fixed number,
// so they nudge the ranking instead of filtering.
const SIZE_HINTS = [
    { label: "Intimate", phrases: ["small", "intimate", "cozy", "cosy", "close family", "few guests", "micro wedding", "elopement"], fits: (venue) => venue.capacityMin <= 80 },
    { label: "Large wedding", phrases: ["big", "large", "huge", "grand wedding", "lots of guests", "many guests"], fits: (venue) => venue.capacityMax >= 400 }
];

const PRICE_HINTS = [
    { label: "Affordable", phrases: ["cheap", "affordable", "budget friendly", "budget-friendly", "low budget", "inexpensive", "economical", "reasonable"], fits: (venue) => venue.priceMin <= 10000 }
];

// Words that carry no meaning for matching.
const STOPWORDS = new Set(`
a an and are as at be but by can could do does for from get got has have i if in into is it its like
looking look me more most much my near need needs no not of on or our place please prefer really so some
something somewhere such that the their them then there these they this those to us very want wanted wants
was we wedding weddings venue venues where which while who will wish with would you your event events celebration
party reception ceremony marry married marriage day perfect beautiful nice lovely amazing dream dreamy best good
great guest guests people person persons pax around about approximately approx up budget usd dollar dollars max maximum
under below less than within between till until through range thousand k plus also too all any one two three both kind sort type style feel vibe vibes
`.trim().split(/\s+/));

module.exports = {
    CONCEPTS,
    REGION_PLACES,
    SIZE_HINTS,
    PRICE_HINTS,
    STOPWORDS
};
