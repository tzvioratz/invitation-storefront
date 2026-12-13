// artwork-color.js
//
// Recolors SVG pages: the artwork (shapes, lines, gradient stops), the fixed text that
// isn't an editable field, and the editable lines that still use the template's color.
//
// Everything is stored in the same fieldStyles object as the line styles, under reserved
// keys, so drafts, orders and the print page carry it with no other changes:
//   __art   = { color }   "Just the design" / "Full design": every artwork shape
//   __text  = { color }   "Just the text" / "Full design": fixed text
//   __map_b08d57 = { color }   everything the template draws in #b08d57 becomes this color
//                             (one key per template color; written by color-palette.js)
//   __mono  = { color }   "Black" design: every template color except black becomes this
//   (__slot0, __slot1... from an earlier version are still read, for older drafts/orders)
// Editable lines with their own color (fieldStyles[fieldId].color) keep it.
//
// "The template's colors" are its non-white colors, most used first, with all near-blacks
// counted as one "black" (see colorGroups()). Colors are read the way the browser paints them, so this works
// whether the template sets them as attributes, inline styles, or <style> classes.
//
// Left alone: white or near-white paint, "none"/transparent, gradient/pattern references
// (their stops are recolored instead), page-sized background rectangles, clip paths,
// masks, embedded images and the monogram.
//
// Template designers can control it per element (or on a <g> around several):
//   data-recolor="false"  never recolor this part (e.g. a gold-foil border)
//   data-recolor="true"   always recolor it, even if it looks like a background or is white

export const ART_KEY = "__art";
export const TEXT_KEY = "__text";
export const MONO_KEY = "__mono";
export const SLOT_PREFIX = "__slot";
export const MAP_PREFIX = "__map_";

// <use> is included: a reused symbol often takes its color from the <use> element.
const SHAPES = "path, rect, circle, ellipse, line, polyline, polygon, stop, use";
const TEXTS = "text, tspan, textPath";
const NEVER = "#monogram-layer, #monogram-ui, .field-highlight-box, clipPath, mask, pattern, [data-recolor='false']";
const CSS_PROP = { fill: "fill", stroke: "stroke", "stop-color": "stopColor" };

// element -> { kind, fieldId, inline: { prop: [value, priority] }, paint: { prop: "#rrggbb" | "none" | ... }, parentFill }
const originals = new WeakMap();
// pages array -> the template's color groups, most used first
const groupsByPages = new WeakMap();

// ---------------------------------------------------------------------------
// Color helpers
// ---------------------------------------------------------------------------

let ctx = null;
// Any CSS color -> { hex, r, g, b, a }, or null if it isn't a plain color.
function parse(value) {
    const v = String(value || "").trim().toLowerCase();
    if (!v || v === "none" || v === "transparent" || v.startsWith("url(")) return null;
    ctx ||= document.createElement("canvas").getContext("2d");
    const sentinel = "#010203";
    ctx.fillStyle = sentinel;
    ctx.fillStyle = v;
    const c = ctx.fillStyle;
    if (c === sentinel && v !== sentinel) return null;

    let r, g, b, a = 1;
    if (c[0] === "#") {
        r = parseInt(c.slice(1, 3), 16);
        g = parseInt(c.slice(3, 5), 16);
        b = parseInt(c.slice(5, 7), 16);
    } else {
        [r, g, b, a = 1] = (c.match(/[\d.]+/g) || []).map(Number);
    }
    const hex = "#" + [r, g, b].map((n) => Math.round(n).toString(16).padStart(2, "0")).join("");
    return { hex, r, g, b, a };
}

const isClear = (c) => !c || c.a < 0.05;
const isLight = (c) => 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b > 235;
// Black, and near-blacks like Illustrator's rich black #231f20.
const isBlack = (c) => Math.max(c.r, c.g, c.b) <= 64 && Math.max(c.r, c.g, c.b) - Math.min(c.r, c.g, c.b) <= 40;

// ---------------------------------------------------------------------------
// Reading the template
// ---------------------------------------------------------------------------

function svgOfPage(element) {
    return element?.matches?.("svg") ? element : element?.querySelector?.("svg");
}

function partsOf(svg) {
    const shapes = [...svg.querySelectorAll(SHAPES)]
        .filter((el) => !el.closest(NEVER) && !el.closest("text"));
    const texts = [...svg.querySelectorAll(TEXTS)]
        .filter((el) => !el.closest(NEVER) && !el.closest("#monogram-layer"));
    return { shapes, texts };
}

// Reads every element's computed paint once, before anything is changed.
// A detached page is briefly put into the document so the browser can resolve colors
// that come from <style> rules, inheritance and CSS variables.
function recordAll(svg, elements) {
    const todo = elements.filter((el) => !originals.has(el));
    if (!todo.length) return;

    let host = null, parent = null, next = null, moved = svg;
    if (!svg.isConnected) {
        while (moved.parentNode && moved.parentNode.nodeType === 1) moved = moved.parentNode;
        parent = moved.parentNode;
        next = moved.nextSibling;
        host = document.createElement("div");
        host.setAttribute("aria-hidden", "true");
        host.style.cssText = "position:fixed;left:-100000px;top:0;width:400px;height:600px;visibility:hidden;pointer-events:none;";
        document.body.appendChild(host);
        host.appendChild(moved);
    }

    try {
        todo.forEach((el) => {
            const isText = el.localName === "text" || el.localName === "tspan" || el.localName === "textPath";
            const props = el.localName === "stop" ? ["stop-color"] : ["fill", "stroke"];
            const cs = getComputedStyle(el);
            const fieldId = el.getAttribute("data-field") || "";
            const fontSize = isText ? parseFloat(cs.fontSize) || 0 : 0;
            const o = {
                kind: !isText ? "art" : fieldId ? "field" : "text",
                fieldId,
                fontSize,
                inline: {},
                paint: {},
                parentFill: ""
            };
            props.forEach((p) => {
                o.inline[p] = [el.style.getPropertyValue(p), el.style.getPropertyPriority(p)];
                const raw = (cs[CSS_PROP[p]] || "").trim();
                o.paint[p] = parse(raw)?.hex || raw;
            });
            if (el.localName !== "text" && isText) {
                const ps = getComputedStyle(el.parentNode);
                o.parentFill = parse(ps.fill)?.hex || ps.fill;
                o.parentStroke = parse(ps.stroke)?.hex || ps.stroke;
            }
            // Shapes inside a <symbol> (or <defs>) are drawn wherever a <use> points at them.
            // If they have no color of their own, the <use> supplies it: leave them alone.
            const holder = el.localName !== "stop" && el.parentNode?.closest?.("symbol, defs");
            if (holder) {
                const hs = getComputedStyle(holder);
                o.skip = props.every((p) => (parse(hs[CSS_PROP[p]])?.hex || hs[CSS_PROP[p]]) === o.paint[p]);
            }
            originals.set(el, o);
        });
    } finally {
        if (host) {
            if (parent) parent.insertBefore(moved, next);
            else host.removeChild(moved);
            host.remove();
        }
    }
}

// Call once right after the template is loaded and its fields discovered, BEFORE
// applyWording(), so the customer's line colors aren't mistaken for the template's.
// Returns the template's color groups (see colorGroups()).
export function recordTemplateColors(pages) {
    const counts = new Map();     // hex -> uses

    pages.forEach(({ element }) => {
        const svg = svgOfPage(element);
        if (!svg) return;
        const { shapes, texts } = partsOf(svg);
        recordAll(svg, [...shapes, ...texts]);

        [...shapes, ...texts].forEach((el) => {
            const o = originals.get(el);
            if (o.skip) return;
            if (o.kind === "art" && isBackground(el, svg)) return;
            Object.values(o.paint).forEach((hex) => {
                const c = parse(hex);
                if (isClear(c) || isLight(c)) return;
                counts.set(c.hex, (counts.get(c.hex) || 0) + 1);
            });
        });
    });

    // All near-blacks (#000, Illustrator's #231f20...) are one color: black.
    // The group shows as the template's most used black.
    const black = { black: true, hexes: [], count: 0, top: 0 };
    const groups = [];
    counts.forEach((count, hex) => {
        if (isBlack(parse(hex))) {
            black.hexes.push(hex);
            black.count += count;
            if (count > black.top) { black.top = count; black.hex = hex; }
        } else {
            groups.push({ black: false, hexes: [hex], count, hex });
        }
    });
    if (black.hexes.length) { delete black.top; groups.push(black); }
    groups.sort((a, b) => b.count - a.count);

    groupsByPages.set(pages, groups);
    return groups;
}

// The template's own font size for a text element (read before any customer changes),
// or 0 if unknown. Used by the line reflow to keep the space between lines.
export function templateFontSize(el) {
    return originals.get(el)?.fontSize || 0;
}

// The template's colors for pages rendered by renderInvitation, most used first:
// [{ hex, hexes, black, count }]. includeBlack=false leaves the black group out.
export function colorGroups(pages, includeBlack = true) {
    return (groupsByPages.get(pages) || []).filter((g) => includeBlack || !g.black);
}

// The template's non-black colors (hex), most used first.
export function templateColors(pages) {
    return colorGroups(pages, false).map((g) => g.hex);
}

// A rectangle covering (almost) the whole page is the paper, not artwork.
function isBackground(el, svg) {
    if (el.localName !== "rect") return false;
    const vb = svg.viewBox?.baseVal;
    const W = vb?.width || parseFloat(svg.getAttribute("width")) || 0;
    const H = vb?.height || parseFloat(svg.getAttribute("height")) || 0;
    if (!W || !H) return false;
    const size = (attr, full) => {
        const v = (el.getAttribute(attr) || "").trim();
        return v.endsWith("%") ? (parseFloat(v) / 100) * full : parseFloat(v) || 0;
    };
    return size("width", W) >= 0.95 * W && size("height", H) >= 0.95 * H;
}

// ---------------------------------------------------------------------------
// Painting
// ---------------------------------------------------------------------------

function setPaint(el, prop, color, o) {
    if (color) el.style.setProperty(prop, color, "important");
    else if (o.inline[prop][0]) el.style.setProperty(prop, o.inline[prop][0], o.inline[prop][1]);
    else el.style.removeProperty(prop);
}

// What the template's color `hex` turns into ("" = unchanged).
function mapped(hex, colors, styles) {
    const to = styles[MAP_PREFIX + hex.slice(1)]?.color;
    if (to) return to.toLowerCase() === hex ? "" : to;

    const mono = styles[MONO_KEY]?.color;
    if (mono) {
        const c = parse(hex);
        return c && !isBlack(c) && !isLight(c) ? mono : "";
    }

    // Older drafts/orders: palette slots by position among the template's non-black colors.
    const i = colors.indexOf(hex);
    if (i < 0) return "";
    const slot = styles[SLOT_PREFIX + i]?.color || "";
    return slot.toLowerCase() === hex ? "" : slot;
}

// Call after applyWording(). Safe to call repeatedly.
// pages: [{ element }] as returned by renderInvitation.
export function applyArtworkColors(pages, styles = {}) {
    styles ||= {};
    const art = styles[ART_KEY]?.color || "";
    const text = styles[TEXT_KEY]?.color || "";
    const usesPalette = !!styles[MONO_KEY] ||
        Object.keys(styles).some((k) => k.startsWith(SLOT_PREFIX) || k.startsWith(MAP_PREFIX));
    const colors = templateColors(pages);

    pages.forEach(({ element }) => {
        const svg = svgOfPage(element);
        if (!svg) return; // HTML pages aren't recolored

        // Nothing chosen and nothing painted before: leave the page exactly as designed.
        if (!art && !text && !usesPalette && !svg.hasAttribute("data-art-painted")) return;
        svg.setAttribute("data-art-painted", "");

        const { shapes, texts } = partsOf(svg);
        recordAll(svg, [...shapes, ...texts]);

        shapes.forEach((el) => {
            const o = originals.get(el);
            if (o.skip) return;
            const forced = !!el.closest("[data-recolor='true']");
            if (!forced && isBackground(el, svg)) return;

            Object.entries(o.paint).forEach(([p, hex]) => {
                const c = parse(hex);
                if (isClear(c) || (!forced && isLight(c))) return;
                setPaint(el, p, art || mapped(c.hex, colors, styles), o);
            });
        });

        texts.forEach((el) => {
            const o = originals.get(el);
            const own = el.localName === "text";   // tspans: only paints the template set on them
            const parentPaint = { fill: o.parentFill, stroke: o.parentStroke };

            ["fill", "stroke"].forEach((p) => {
                const c = parse(o.paint[p]);
                if (isClear(c)) return;
                if (!own && o.paint[p] === parentPaint[p]) return;

                if (o.kind === "field") {
                    // A line the customer colored keeps its color (fill set by applyWording);
                    // an outline on it follows that color.
                    const lineColor = styles[o.fieldId]?.color || "";
                    if (lineColor && p === "fill") return;
                    setPaint(el, p, lineColor || mapped(c.hex, colors, styles), o);
                    return;
                }
                setPaint(el, p, text || mapped(c.hex, colors, styles), o);
            });
        });
    });
}
