// Wedding dates are calendar days ("2027-06-12"), never times, so they're
// handled as text and built from the phone's local date: no time zone can
// shift them to the day before.

const pad = (number) => String(number).padStart(2, "0");

// a Date (local) -> "YYYY-MM-DD"
export const toIsoDay = (date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

// "YYYY-MM-DD" -> a local Date at midnight
export const fromIsoDay = (iso) => {
    const [year, month, day] = iso.split("-").map(Number);
    return new Date(year, month - 1, day);
};

export const todayIso = () => toIsoDay(new Date());

// "2027-06-12" -> "Saturday, 12 June 2027"
export const formatDayLong = (iso) =>
    fromIsoDay(iso).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric" });

// "2027-06-12" -> "Sat 12 Jun 2027"
export const formatDayShort = (iso) =>
    fromIsoDay(iso).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric" });

// an ISO timestamp from the API -> "1 Dec 2026"
export const formatSentDate = (timestamp) =>
    new Date(timestamp).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
