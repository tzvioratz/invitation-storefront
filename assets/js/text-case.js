// text-case.js - letter case for a line's text, applied when the card is drawn.
// The customer's typing is never changed; this only changes what the card shows.
//
//   ""      as typed
//   "upper" ALL CAPS
//   "lower" all lowercase
//   "title" Title Case (small words like "and", "of", "the" stay lowercase)
//   "name"  each word starts with a capital, the rest as typed (used for name lines
//           that have no case of their own, so "McDonald" stays "McDonald")

const SMALL = new Set([
    "a", "an", "and", "as", "at", "but", "by", "for", "from", "in",
    "of", "on", "or", "the", "to", "with"
]);

function capitalizeWords(s) {
    let first = true;
    return s.replace(/[\p{L}\p{M}'\u2019]+/gu, (word) => {
        const keep = !first && SMALL.has(word.toLowerCase());
        first = false;
        return keep ? word : word.charAt(0).toUpperCase() + word.slice(1);
    });
}

export function applyCase(text, mode) {
    const s = String(text ?? "");
    switch (mode) {
        case "upper": return s.toUpperCase();
        case "lower": return s.toLowerCase();
        case "title": return capitalizeWords(s.toLowerCase());
        case "name": return capitalizeWords(s);
        default: return s;
    }
}

// The case a piece of text is written in: "upper", "lower", or "" (mixed, or no English letters).
export function detectCase(text) {
    const s = String(text || "");
    if (!/[A-Za-z]/.test(s)) return "";
    if (s === s.toUpperCase()) return "upper";
    if (s === s.toLowerCase()) return "lower";
    return "";
}

// Lines whose words should start with a capital: names and parents' names.
// Separate from the color menu's "Just the names", so each can include different lines.
// A template can decide per line with data-capitalize="true" or "false".
const PERSON_RE = /name|chosson|chatan|chasan|kallah|kalla|bride|groom|parents|bochur|שם|שמות/i;
const NOT_PERSON_RE = /venue|hall|place|location|address|street|city|event|shul|parsha|title|caption|heading|honorific|connector|prefix|suffix|date|time|day|year/i;

export function isCapitalizedLine(f) {
    const node = f.occurrences?.[0]?.node;
    const flag = node?.closest?.("[data-capitalize]")?.getAttribute("data-capitalize");
    if (flag === "true") return true;
    if (flag === "false") return false;
    if (node?.getAttribute?.("data-extra-line") === "true") return false;   // added lines
    const text = `${f.id} ${f.label || ""}`;
    return PERSON_RE.test(text) && !NOT_PERSON_RE.test(text);
}