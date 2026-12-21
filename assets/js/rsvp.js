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
    maxGuests: 2,          // most people one reply can count (0 = just yes/no)
    meals: [],             // e.g. ["Meat", "Fish", "Vegetarian"]; empty = don't ask
    askPhone: false,
    askEmail: false,
    askNote: true,
    message: ""            // optional line shown above the form
};

export function cleanSettings(s) {
    const o = s && typeof s === "object" ? s : {};
    const max = Math.round(Number(o.maxGuests));
    return {
        maxGuests: Number.isFinite(max) ? Math.min(20, Math.max(0, max)) : DEFAULT_SETTINGS.maxGuests,
        meals: Array.isArray(o.meals) ? o.meals.map((m) => String(m).trim()).filter(Boolean).slice(0, 8) : [],
        askPhone: !!o.askPhone,
        askEmail: !!o.askEmail,
        askNote: o.askNote !== false,
        message: String(o.message || "").slice(0, 500)
    };
}
