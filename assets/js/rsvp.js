// rsvp.js
//
// Online RSVP: the rules every page shares (customizer, print page, RSVP page, host page).
//
// Templates opt in with three things. Usually that's the reply-card add-on's design(s)
// (AddOnDesigns tab); an invitation page works the same way.
//
//   1. The link name the customer types, as an ordinary field with the id "rsvpSlug".
//      Usually an inline <tspan> after fixed text, so the card reads "…/rsvp/oratzsmith":
//        <text x="200" y="560" text-anchor="middle">RSVP at simchatations.com/rsvp/<tspan
//            data-field="rsvpSlug" data-label="RSVP link name" data-placeholder="yournames"
//            data-maxlength="40" data-advanced="false" data-required="true">yournames</tspan></text>
//      Whatever is typed is cleaned up as they type ("Oratz & Smith" -> "oratz-smith").
//      Until they type a name, the sample text shows and the code is a faded placeholder.
//
//   2. Where the QR code goes: an empty square with data-rsvp="qr".
//        <rect data-rsvp="qr" x="150" y="420" width="100" height="100" fill="none"/>
//      The code is drawn inside it in black, and follows the design's ink color options
//      (a gold-only card prints a gold code). data-qr-color="#26384d" picks its own color.
//      In an HTML page, use any element: <div data-rsvp="qr" style="width:1in;height:1in"></div>
//
//   3. Optional: any element with data-rsvp="link" shows the whole link as text.
//
// The link only depends on the name, so the code is right on the proof even before the
// RSVP page has been set up (that's done from the print page).

import { CONFIG } from "./config.js";
import { qrMatrix, qrPath } from "./qr.js";

export const SLUG_FIELD = "rsvpSlug";
const SVG_NS = "http://www.w3.org/2000/svg";

// Names that can never be an event's link.
export const RESERVED_SLUGS = new Set([
    "admin", "manage", "host", "api", "assets", "rsvp", "new", "edit", "test",
    "index", "www", "help", "login", "settings", "yournames", "yourname", "sample", "example"
]);

// Drawn faded until the customer picks a name, so the card's layout shows (it leads nowhere:
// that name is reserved).
const SAMPLE_SLUG = "yournames";

const siteUrl = () => String(CONFIG.siteUrl || location.origin).replace(/\/+$/, "");

// "Oratz & Smith Wedding!" -> "oratz-smith-wedding". Only a–z, 0–9 and single hyphens.
export function normalizeSlug(text) {
    return String(text || "")
        .normalize("NFKD").replace(/[\u0300-\u036f]/g, "")   // é -> e
        .toLowerCase()
        .replace(/['’]/g, "")                                // o'brien -> obrien
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "")
        .slice(0, 40)
        .replace(/-+$/, "");
}

// null when fine, otherwise why not.
export function slugProblem(slug) {
    if (!slug) return "Enter a name for the RSVP link.";
    if (slug.length < 3) return "The link name needs at least 3 letters or numbers.";
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug)) return "Use only English letters, numbers and hyphens.";
    if (RESERVED_SLUGS.has(slug)) return `"${slug}" is reserved. Please choose another name.`;
    return null;
}

export const isValidSlug = (slug) => !slugProblem(slug);

export const rsvpUrl = (slug) => `${siteUrl()}/rsvp/${slug}`;

// The link as printed: no "https://" or "www.".
export const rsvpDisplay = (slug) => rsvpUrl(slug).replace(/^https?:\/\/(www\.)?/, "");

// The slug an order's wording asks for, cleaned up. "" when the design has no RSVP link or the
// customer hasn't filled it in yet (the template's sample name doesn't count).
export function slugFromWording(wording, fields = []) {
    const field = fields.find((f) => f.id === SLUG_FIELD);
    const slug = normalizeSlug(wording?.[SLUG_FIELD] ?? "");
    const sample = normalizeSlug(field?.defaultValue ?? "");
    return slug && slug !== sample ? slug : "";
}

// Does a rendered design have an RSVP link or code?
export function hasRsvp(rendered) {
    return !!rendered?.fields?.some((f) => f.id === SLUG_FIELD) ||
        !!rendered?.pages?.some((p) => p.element?.querySelector?.("[data-rsvp]"));
}

// ---------------------------------------------------------------------------
// Drawing (called by template-renderer.js right after the wording is applied)
// ---------------------------------------------------------------------------

export function applyRsvp(pages, fields, wording = {}) {
    const field = fields.find((f) => f.id === SLUG_FIELD);
    const anyRsvp = field || pages.some((p) => p.element?.querySelector?.("[data-rsvp]"));
    if (!anyRsvp) return;

    const slug = slugFromWording(wording, fields);
    const valid = isValidSlug(slug);
    const shown = slug || normalizeSlug(field?.defaultValue) || field?.placeholder || SAMPLE_SLUG;
    // Nothing typed yet: a faded sample. Typed but not usable (too short…): no code at all.
    const sample = !slug;
    const qrText = valid ? rsvpUrl(slug) : sample ? rsvpUrl(SAMPLE_SLUG) : "";

    // The name as it will really be in the link.
    field?.occurrences.forEach((o) => {
        if (o.node.textContent !== shown) o.node.textContent = shown;
    });

    pages.forEach(({ element }) => {
        if (!element?.querySelectorAll) return;
        element.querySelectorAll("[data-rsvp='link']").forEach((n) => {
            const text = rsvpDisplay(shown);
            if (n.textContent !== text) n.textContent = text;
        });
        element.querySelectorAll("[data-rsvp='qr']").forEach((n) => {
            n.namespaceURI === SVG_NS ? drawSvgQr(n, qrText) : drawHtmlQr(n, qrText);
            const drawn = n.namespaceURI === SVG_NS ? n.nextElementSibling : n.firstElementChild;
            if (drawn?.hasAttribute("data-rsvp-drawn")) {
                if (sample) drawn.setAttribute("opacity", "0.25");
                else drawn.removeAttribute("opacity");
            }
        });
    });
}

const lastText = new WeakMap();   // box -> text it was drawn for, so typing elsewhere doesn't redraw it

function drawSvgQr(box, url) {
    let path = box.nextElementSibling;
    if (!path || !path.hasAttribute("data-rsvp-drawn")) {
        path = document.createElementNS(SVG_NS, "path");
        path.setAttribute("data-rsvp-drawn", "");
        path.setAttribute("fill", box.getAttribute("data-qr-color") || "#000000");
        path.setAttribute("shape-rendering", "crispEdges");
        const t = box.getAttribute("transform");
        if (t) path.setAttribute("transform", t);
        box.after(path);
    }
    if (lastText.get(box) === url) return;
    lastText.set(box, url);

    const matrix = url ? qrMatrix(url) : null;
    if (!matrix) {
        path.setAttribute("d", "");
        path.setAttribute("display", "none");
        return;
    }
    const x = parseFloat(box.getAttribute("x")) || 0;
    const y = parseFloat(box.getAttribute("y")) || 0;
    const w = parseFloat(box.getAttribute("width")) || 0;
    const h = parseFloat(box.getAttribute("height")) || 0;
    const size = Math.min(w, h);
    path.setAttribute("d", qrPath(matrix, x + (w - size) / 2, y + (h - size) / 2, size));
    path.removeAttribute("display");
}

function drawHtmlQr(box, url) {
    if (lastText.get(box) === url) return;
    lastText.set(box, url);
    box.replaceChildren();
    const matrix = url ? qrMatrix(url) : null;
    if (!matrix) return;
    const svg = document.createElementNS(SVG_NS, "svg");
    svg.setAttribute("viewBox", "0 0 100 100");
    svg.setAttribute("width", "100%");
    svg.setAttribute("height", "100%");
    svg.setAttribute("data-rsvp-drawn", "");
    const path = document.createElementNS(SVG_NS, "path");
    path.setAttribute("d", qrPath(matrix, 0, 0, 100));
    path.setAttribute("fill", box.getAttribute("data-qr-color") || "#000000");
    path.setAttribute("shape-rendering", "crispEdges");
    svg.append(path);
    box.append(svg);
}

// A QR code as a standalone SVG string (for downloads and the host page).
export function qrSvgString(url, size = 300, color = "#000000") {
    const matrix = qrMatrix(url);
    if (!matrix) return "";
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" width="${size}" height="${size}">` +
        `<rect width="${size}" height="${size}" fill="#fff"/>` +
        `<path d="${qrPath(matrix, 0, 0, size, 4)}" fill="${color}" shape-rendering="crispEdges"/></svg>`;
}

// ---------------------------------------------------------------------------
// Event settings (what the RSVP page shows and asks)
// ---------------------------------------------------------------------------

// Defaults for a new event. Stored as JSON in the RsvpEvents tab.
export const DEFAULT_SETTINGS = {
    maxGuests: 45,         // most people one reply can count (0 = just yes/no); not shown to customers
    meals: [],             // no longer used: the meal question was removed (always empty)
    askPhone: false,
    askEmail: false,
    askNote: true,
    message: "",           // text at the top of the page, before the form (e.g. wedding info)
    after: "",             // text at the bottom, after the form (e.g. a registry link)
    questions: [],         // this event's own extra questions (see cleanQuestion)
    skipDefaults: [],      // ids of every-event questions this event doesn't ask
    choices: []            // the reply choices (see cleanChoices); empty = plain accept / decline
};

// ---------------------------------------------------------------------------
// Reply choices: what a guest picks at the top of the form.
//   [{ label: "Dinner", kind: "yes" }, { label: "Chuppah only", kind: "other" },
//    { label: "Can't attend", kind: "no" }]
//   kind: "yes" = coming (counted, asked the "if attending" questions),
//         "other" = replied but not counted (no questions), "no" = not coming.
// The guest page sends { attending: kind, reply: label }. When the label is one of the stored
// choices, the backend takes the kind from here. Same rules as rsvpChoices_() in Code.gs.
// ---------------------------------------------------------------------------

export const REPLY_KINDS = [["yes", "Coming"], ["other", "Coming, not counted"], ["no", "Not coming"]];
const KIND_IDS = REPLY_KINDS.map(([k]) => k);

export function cleanChoices(raw) {
    const out = [], seen = new Set();
    (Array.isArray(raw) ? raw : []).forEach((c) => {
        if (!c || typeof c !== "object") return;
        const label = String(c.label || "").trim().replace(/\s+/g, " ").slice(0, 80);
        const kind = KIND_IDS.includes(String(c.kind)) ? String(c.kind) : "yes";
        if (!label || seen.has(label.toLowerCase())) return;
        seen.add(label.toLowerCase());
        out.push({ label, kind });
    });
    return out.slice(0, 8);
}

// The choices a page offers: the event's own, or plain accept / decline.
export function replyChoices(settings) {
    const own = cleanChoices(settings?.choices);
    return own.length ? own : [{ label: "Accepts", kind: "yes" }, { label: "Declines", kind: "no" }];
}

// ---------------------------------------------------------------------------
// Extra questions
//
// Two kinds, same shape:
//   - every-event questions: rows of the RsvpQuestions tab (catalog spreadsheet)
//   - one event's own questions: added on the print page, kept in the event's settings
// { id, label, type, options, required, onlyIfAttending, countsGuests }
//   type: "text" (one line), "long" (paragraph), "choice" (pick one), "multi" (pick any),
//         "yesno", "number"
// Same rules as rsvpQuestion_() in Code.gs. Keep the two in step.
// ---------------------------------------------------------------------------

export const QUESTION_TYPES = [
    ["text", "Short answer"],
    ["long", "Paragraph"],
    ["choice", "Pick one"],
    ["multi", "Pick any (checkboxes)"],
    ["yesno", "Yes / No"],
    ["number", "Number"]
];
const TYPE_IDS = QUESTION_TYPES.map(([t]) => t);

const truthy = (v) => v === true || /^(true|yes|1|y)$/i.test(String(v ?? "").trim());

// options: an array, or text with one option per line or separated by ";".
function optionList(v) {
    const list = Array.isArray(v) ? v : String(v ?? "").split(/[;\n]/);
    return [...new Set(list.map((o) => String(o).trim().slice(0, 100)).filter(Boolean))].slice(0, 20);
}

export function questionId(text) {
    return String(text || "").toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 40);
}

// A clean question, or null if it can't be used.
export function cleanQuestion(q) {
    if (!q || typeof q !== "object") return null;
    const label = String(q.label || "").trim().slice(0, 300);
    const id = questionId(q.id) || questionId(label);
    if (!label || !id) return null;
    const type = TYPE_IDS.includes(String(q.type).trim().toLowerCase()) ? String(q.type).trim().toLowerCase() : "text";
    const options = type === "choice" || type === "multi" ? optionList(q.options) : [];
    if (options.length === 0 && (type === "choice" || type === "multi")) return null;
    return {
        id, label, type, options, required: truthy(q.required), onlyIfAttending: truthy(q.onlyIfAttending),
        countsGuests: type === "number" && truthy(q.countsGuests)   // adds to the reply's guest count
    };
}

// Rows of the RsvpQuestions tab (or its published CSV) -> questions, in sortOrder.
export function questionsFromRows(rows) {
    return (rows || [])
        .filter((r) => r.active === undefined || r.active === "" || truthy(r.active))
        .map((r, i) => ({ q: cleanQuestion(r), order: Number(r.sortOrder) || i + 1000 }))
        .filter((x) => x.q)
        .sort((a, b) => a.order - b.order)
        .map((x) => x.q);
}

// The questions an event asks: every-event ones it hasn't switched off, then its own.
// Ids are kept unique (an event question with a taken id gets "_2" and so on).
export function eventQuestions(settings, defaults = []) {
    const skip = new Set(settings?.skipDefaults || []);
    const list = defaults.filter((q) => !skip.has(q.id)).map((q) => ({ ...q, everyEvent: true }));
    const used = new Set(list.map((q) => q.id));
    (settings?.questions || []).forEach((q) => {
        let id = q.id, n = 2;
        while (used.has(id)) id = `${q.id}_${n++}`;
        used.add(id);
        list.push({ ...q, id });
    });
    return list;
}

// The headcount questions (e.g. males + females) whose answers make up the guest count.
export const headcountQuestions = (questions) => questions.filter((q) => q.countsGuests);

// A question's answer as text (for the host's list, the CSV and emails).
export function answerText(value) {
    if (Array.isArray(value)) return value.join(", ");
    return value == null ? "" : String(value);
}

export function cleanSettings(s) {
    const o = s && typeof s === "object" ? s : {};
    const max = Math.round(Number(o.maxGuests));
    const questions = (Array.isArray(o.questions) ? o.questions : []).map(cleanQuestion).filter(Boolean).slice(0, 20);
    return {
        maxGuests: Number.isFinite(max) ? Math.min(100, Math.max(0, max)) : DEFAULT_SETTINGS.maxGuests,
        meals: [],   // the meal question was removed; older events that had meals no longer ask
        askPhone: !!o.askPhone,
        askEmail: !!o.askEmail,
        askNote: o.askNote !== false,
        message: String(o.message || "").slice(0, 3000),
        after: String(o.after || "").slice(0, 3000),
        questions,
        skipDefaults: (Array.isArray(o.skipDefaults) ? o.skipDefaults : []).map(questionId).filter(Boolean).slice(0, 50),
        choices: cleanChoices(o.choices)
    };
}

// ---------------------------------------------------------------------------
// An event's details as the customer sets them in the editor (saved in drafts, share links
// and the order; the backend makes the RSVP page from them when the order comes in).
// ---------------------------------------------------------------------------

export function blankRsvp() {
    return { title: "", dateText: "", deadline: "", settings: cleanSettings(DEFAULT_SETTINGS) };
}

export function cleanRsvp(raw) {
    const o = raw && typeof raw === "object" ? raw : {};
    const deadline = String(o.deadline || "").trim();
    return {
        title: String(o.title || "").slice(0, 200),
        dateText: String(o.dateText || "").slice(0, 200),
        deadline: /^\d{4}-\d{2}-\d{2}$/.test(deadline) ? deadline : "",
        settings: cleanSettings(o.settings)
    };
}

// Nothing filled in yet (so a draft with only this isn't worth keeping).
export function isBlankRsvp(r) {
    return !r || JSON.stringify(cleanRsvp(r)) === JSON.stringify(blankRsvp());
}

