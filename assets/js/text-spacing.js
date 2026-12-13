// text-spacing.js
//
// Letter spacing and word spacing, for the whole card and per line.
//
// Stored in the same fieldStyles object as colors, fonts and sizes, so drafts, orders and
// the print page carry it with no other changes:
//   fieldStyles.__spacing = { letterSpacing, wordSpacing }   whole card ("Invitation options")
//   fieldStyles[fieldId]  = { ..., letterSpacing, wordSpacing } one line ("Advanced")
// Values are adjustments in em (0.05 = 5% of the letter size), ADDED to whatever spacing the
// template already has, so a template's tracked-out capitals keep their look.
// A line's own value replaces the card value for that line. 0 or empty = as designed.

import { styleFor, clearPageProps } from "./field-discovery.js";

// Card-wide spacing from older drafts/orders (the separate Spacing menu was replaced by
// per-font spacing in the Fonts menu). Still applied, so those cards look the same.
export const SPACING_KEY = "__spacing";

export const SPACING = {
    letterSpacing: { css: "letter-spacing", label: "Letter spacing", min: -10, max: 50, step: 1 },
    wordSpacing:   { css: "word-spacing",   label: "Word spacing",   min: -20, max: 100, step: 1 }
};
// Sliders work in hundredths of an em (5 = 0.05em).
const toEm = (n) => Math.round(Number(n)) / 100;
const toSlider = (em) => Math.round(Number(em || 0) * 100);

const NEVER = "#monogram-layer, #monogram-ui";

// element -> { inline: { css: [value, priority] }, base: { css: "2px" | "0.2em" | "" } }
const originals = new WeakMap();

// The template's own spacing for an element: its own value, or the nearest ancestor's.
function ownSpec(el, css) {
    const o = originals.get(el);
    if (o) return o.inline[css][0] || el.getAttribute(css) || "";
    return el.style?.getPropertyValue(css) || el.getAttribute?.(css) || "";
}

function baseSpec(el, css) {
    for (let n = el; n && n.nodeType === 1; n = n.parentNode) {
        const v = ownSpec(n, css).trim();
        if (v && v !== "inherit") return v;
        if (n.localName === "svg" || n.classList?.contains("invitation-page")) break;
    }
    return "";
}

function normalize(v) {
    v = String(v || "").trim();
    if (!v || v === "normal") return "";
    if (/^-?[\d.]+$/.test(v)) return parseFloat(v) ? `${v}px` : ""; // SVG unitless = user units
    return v;
}

function record(el) {
    let o = originals.get(el);
    if (o) return o;
    o = { inline: {}, base: {} };
    Object.values(SPACING).forEach(({ css }) => {
        o.inline[css] = [el.style.getPropertyValue(css), el.style.getPropertyPriority(css)];
        o.base[css] = normalize(baseSpec(el, css));
    });
    originals.set(el, o);
    return o;
}

function set(el, css, adjEm, o) {
    if (adjEm) {
        const base = o.base[css];
        el.style.setProperty(css, base ? `calc(${base} + ${adjEm}em)` : `${adjEm}em`);
    } else if (o.inline[css][0]) {
        el.style.setProperty(css, o.inline[css][0], o.inline[css][1]);
    } else {
        el.style.removeProperty(css);
    }
}

// The adjustment (em) for one setting of one line on one page: its page-only value, else its
// own value, else the card's.
export function spacingFor(styles, fieldId, key, pageIndex) {
    const own = fieldId ? styleFor(styles, fieldId, pageIndex)?.[key] : undefined;
    if (own != null && own !== "") return Number(own) || 0;
    return Number(styles?.[SPACING_KEY]?.[key]) || 0;
}

// Call right after applyWording() (before the reflow, so line widths are measured with the
// new spacing). Safe to call repeatedly. pages: [{ element }] as returned by renderInvitation.
export function applyTextSpacing(pages, styles = {}) {
    styles ||= {};
    const used = !!styles[SPACING_KEY] || Object.values(styles).some((s) =>
        s && (s.letterSpacing != null || s.wordSpacing != null));

    pages.forEach(({ element }, pageIndex) => {
        if (!element) return;
        if (!used && !element.hasAttribute("data-spacing-set")) return; // nothing to do
        element.setAttribute("data-spacing-set", "");

        const svg = element.matches?.("svg") ? element : element.querySelector?.("svg");
        let targets;
        if (svg) {
            // Every <text>, every part with spacing of its own, and every editable line.
            targets = [...svg.querySelectorAll("text, tspan, textPath")].filter((el) =>
                el.localName === "text" || el.hasAttribute("data-field") || el.hasAttribute("letter-spacing") ||
                el.hasAttribute("word-spacing") || el.style.letterSpacing || el.style.wordSpacing);
        } else {
            // HTML page: the page itself (fixed text inherits) and every editable line.
            targets = [element, ...element.querySelectorAll("[data-field]")];
        }

        targets = targets.filter((el) => !el.closest(NEVER));
        targets.forEach(record);            // record everything before changing anything

        targets.forEach((el) => {
            const o = originals.get(el);
            const fieldId = el.closest("[data-field]")?.getAttribute("data-field") || "";
            Object.entries(SPACING).forEach(([key, { css }]) => set(el, css, spacingFor(styles, fieldId, key, pageIndex), o));
        });
    });
}

// ---------------------------------------------------------------------------
// Controls
// ---------------------------------------------------------------------------

function describe(n) {
    if (!n) return "Normal";
    return n > 0 ? `+${n}` : String(n);
}

// One slider. get() -> em or undefined (= follows the card), put(em | "") stores it.
function slider(key, { get, put, fallback = () => 0, onChange, idPrefix }) {
    const spec = SPACING[key];
    const wrap = document.createElement("div");
    wrap.className = "spacing-row";

    const label = document.createElement("label");
    label.className = "spacing-label";
    const id = `${idPrefix}-${key}`;
    label.htmlFor = id;
    label.textContent = spec.label;

    const input = document.createElement("input");
    input.type = "range";
    input.id = id;
    input.min = spec.min;
    input.max = spec.max;
    input.step = spec.step;

    const value = document.createElement("output");
    value.className = "spacing-value";
    value.htmlFor = id;

    function show() {
        const own = get();
        const n = toSlider(own ?? fallback());
        input.value = n;
        value.textContent = own == null && fallback() ? `${describe(n)} (card)` : describe(n);
    }

    input.addEventListener("input", () => {
        put(toEm(input.value));
        show();
        onChange(false);
    });
    input.addEventListener("change", () => onChange(true));

    wrap.append(label, input, value);
    show();
    return { el: wrap, show };
}

// Short summary for the closed dropdown: "Normal" or "Letters +10 · Words +50".
function summaryOf(spacing) {
    const parts = [];
    const l = toSlider(spacing?.letterSpacing), w = toSlider(spacing?.wordSpacing);
    if (l) parts.push(`Letters ${describe(l)}`);
    if (w) parts.push(`Words ${describe(w)}`);
    return parts.join(" · ") || "Normal";
}

// "Spacing" for the invitation options: applies to all the text on the card.
// Same markup as the Fonts dropdown (and Card format / Paper): a label with a closed
// dropdown that opens a panel with the two sliders.
// onChange(final): final=false while dragging, true when done.
export function buildSpacingControls(editor, onChange) {
    const wrap = document.createElement("div");
    wrap.className = "option-price-group font-option-group spacing-group";

    const heading = document.createElement("label");
    heading.textContent = "Spacing";

    const dd = document.createElement("div");
    dd.className = "custom-price-dropdown";

    const toggle = document.createElement("button");
    toggle.type = "button";
    toggle.className = "custom-price-trigger";
    const summary = document.createElement("span");
    const side = document.createElement("span");
    side.className = "dropdown-price price-neutral";
    toggle.append(summary, side);
    dd.append(toggle);
    heading.append(dd);

    // The panel sits outside the <label>, so clicks inside it don't toggle it.
    const body = document.createElement("div");
    body.className = "field-advanced font-panel-body spacing-panel";

    const store = () => editor.fieldStyles;
    const refresh = () => {
        const s = store()[SPACING_KEY];
        summary.textContent = summaryOf(s);
        toggle.classList.toggle("has-overrides", !!s);
    };

    const sliders = Object.keys(SPACING).map((key) => slider(key, {
        idPrefix: "card-spacing",
        get: () => store()[SPACING_KEY]?.[key],
        put: (em) => {
            const next = { ...(store()[SPACING_KEY] || {}) };
            if (em) next[key] = em; else delete next[key];
            if (Object.keys(next).length) store()[SPACING_KEY] = next;
            else delete store()[SPACING_KEY];
            refresh();
        },
        onChange
    }));

    const reset = document.createElement("button");
    reset.type = "button";
    reset.className = "palette-all";
    reset.textContent = "Normal spacing";
    reset.addEventListener("click", () => {
        delete store()[SPACING_KEY];
        sliders.forEach((s) => s.show());
        refresh();
        onChange(true);
    });

    const note = document.createElement("p");
    note.className = "field-help";
    note.textContent = "Spreads out or tightens all the text. Single lines can be set under \u201CAdvanced\u201D.";

    body.append(...sliders.map((s) => s.el), reset, note);

    // Stays open or closed across rebuilds of the options.
    const setOpen = (open) => {
        editor.spacingOpen = open;
        body.hidden = !open;
        toggle.setAttribute("aria-expanded", String(open));
    };
    toggle.addEventListener("click", () => setOpen(body.hidden));
    setOpen(!!editor.spacingOpen);
    refresh();

    wrap.append(heading, body);
    return wrap;
}

// Spacing sliders for one line's Advanced panel.
// styles: the shared fieldStyles object. Returns { el, reset } (reset = back to the card's spacing).
export function buildLineSpacingControls(field, styles, onChange) {
    const wrap = document.createElement("div");
    wrap.className = "spacing-line";

    const sliders = Object.keys(SPACING).map((key) => slider(key, {
        idPrefix: `line-spacing-${field.id}`,
        get: () => styles[field.id]?.[key],
        fallback: () => Number(styles[SPACING_KEY]?.[key]) || 0,
        put: (em) => {
            // Set here = every page, so it replaces any page-only value from the Fonts menu.
            clearPageProps(styles, field.id, [key]);
            const next = { ...(styles[field.id] || {}), [key]: em };
            styles[field.id] = next;
        },
        onChange: () => onChange()
    }));

    wrap.append(...sliders.map((s) => s.el));
    return {
        el: wrap,
        show: () => sliders.forEach((s) => s.show())
    };
}

// Letter + word spacing sliders for anything (used by the Fonts menu's per-font Spacing).
// get(key) -> em, put(key, em), onChange(final). Returns { el, show }.
export function spacingSliders({ idPrefix, get, put, onChange }) {
    const wrap = document.createElement("div");
    wrap.className = "spacing-line";
    const sliders = Object.keys(SPACING).map((key) => slider(key, {
        idPrefix,
        get: () => get(key) || undefined,
        put: (em) => put(key, em),
        onChange
    }));
    wrap.append(...sliders.map((s) => s.el));
    return { el: wrap, show: () => sliders.forEach((s) => s.show()) };
}
