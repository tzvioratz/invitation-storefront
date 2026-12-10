// artwork-color.js
//
// Recolors the artwork of SVG pages (shapes, lines, gradient stops) and, separately,
// the fixed text that isn't an editable field.
//
// The chosen colors live in the same fieldStyles object as the line styles, under two
// reserved keys, so drafts, orders and the print page carry them with no other changes:
//   fieldStyles.__art  = { color: "#rrggbb" }   path, rect, circle, ellipse, line, polyline, polygon, stop
//   fieldStyles.__text = { color: "#rrggbb" }   <text> that is not an editable field
// (Editable lines keep using their own fieldStyles[fieldId].color.)
//
// Colors are read the way the browser finally paints them, so this works whether the
// template sets them as attributes, inline styles, or classes in a <style> block
// (Illustrator / Inkscape exports).
//
// Left alone automatically: white or near-white paint, "none"/transparent paint,
// pattern/gradient references (their gradient stops are recolored instead),
// page-sized background rectangles, clip paths, masks, embedded images and the monogram.
//
// Template designers can control it per element (or on a <g> around several):
//   data-recolor="false"  never recolor this part (e.g. a gold-foil border)
//   data-recolor="true"   always recolor it, even if it looks like a background or is white

export const ART_KEY = "__art";
export const TEXT_KEY = "__text";

const SHAPES = "path, rect, circle, ellipse, line, polyline, polygon, stop";
const TEXTS = "text, tspan, textPath";
const NEVER = "#monogram-layer, #monogram-ui, .field-highlight-box, clipPath, mask, pattern, [data-recolor='false']";

const CSS_PROP = { fill: "fill", stroke: "stroke", "stop-color": "stopColor" };

// element -> { inline: { prop: [value, priority] }, paint: { prop: template's computed paint } }
const originals = new WeakMap();

// Reads every element's computed paint once, before we change anything.
// A detached page is briefly put into the document so the browser can work out
// colors that come from <style> rules, inheritance and CSS variables.
function recordAll(svg, elements) {
    const todo = elements.filter((el) => !originals.has(el));
    if (!todo.length) return;

    let host = null, parent = null, next = null, moved = svg;
    if (!svg.isConnected) {
        // Move the outermost detached ancestor, so inherited styles (e.g. --invite-color) still apply.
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
            const props = el.localName === "stop" ? ["stop-color"] : ["fill", "stroke"];
            const cs = getComputedStyle(el);
            const o = { inline: {}, paint: {}, parentFill: "" };
            props.forEach((p) => {
                o.inline[p] = [el.style.getPropertyValue(p), el.style.getPropertyPriority(p)];
                o.paint[p] = (cs[CSS_PROP[p]] || "").trim();
            });
            if (el.localName === "tspan" || el.localName === "textPath") {
                o.parentFill = (getComputedStyle(el.parentNode).fill || "").trim();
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

let ctx = null;
// True for white-ish or (almost) fully transparent colors.
function isLightOrClear(value) {
    ctx ||= document.createElement("canvas").getContext("2d");
    const sentinel = "#010203";
    ctx.fillStyle = sentinel;
    ctx.fillStyle = value;
    const c = ctx.fillStyle;
    if (c === sentinel && value.toLowerCase() !== sentinel) return false; // unreadable: treat as a color

    let r, g, b, a = 1;
    if (c[0] === "#") {
        r = parseInt(c.slice(1, 3), 16);
        g = parseInt(c.slice(3, 5), 16);
        b = parseInt(c.slice(5, 7), 16);
    } else {
        [r, g, b, a = 1] = (c.match(/[\d.]+/g) || []).map(Number);
    }
    if (a < 0.05) return true;
    return 0.2126 * r + 0.7152 * g + 0.0722 * b > 235;
}

function paintable(value, forced) {
    const v = String(value || "").toLowerCase();
    if (!v || v === "none" || v === "transparent" || v.startsWith("url(")) return false;
    return forced || !isLightOrClear(v);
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

// "important" so the color also wins over template rules marked !important.
function setPaint(el, prop, color, o) {
    if (color) el.style.setProperty(prop, color, "important");
    else if (o.inline[prop][0]) el.style.setProperty(prop, o.inline[prop][0], o.inline[prop][1]);
    else el.style.removeProperty(prop);
}

// Call after the wording and line styles are applied. Safe to call repeatedly.
// pages: [{ element }] as returned by renderInvitation.
export function applyArtworkColors(pages, styles = {}) {
    const art = styles?.[ART_KEY]?.color || "";
    const text = styles?.[TEXT_KEY]?.color || "";

    pages.forEach(({ element }) => {
        const svg = element?.matches?.("svg") ? element : element?.querySelector?.("svg");
        if (!svg) return; // HTML pages aren't recolored

        // Nothing chosen and nothing painted before: leave the page exactly as designed.
        if (!art && !text && !svg.hasAttribute("data-art-painted")) return;
        svg.setAttribute("data-art-painted", "");

        const shapes = [...svg.querySelectorAll(SHAPES)]
            .filter((el) => !el.closest(NEVER) && !el.closest("text"));
        const texts = [...svg.querySelectorAll(TEXTS)]
            .filter((el) => !el.closest(NEVER) && !el.closest("[data-field]") && !el.querySelector("[data-field]"));

        recordAll(svg, [...shapes, ...texts]);

        // Artwork
        shapes.forEach((el) => {
            const forced = !!el.closest("[data-recolor='true']");
            if (!forced && isBackground(el, svg)) return;

            const o = originals.get(el);
            Object.keys(o.paint).forEach((p) => {
                if (paintable(o.paint[p], forced)) setPaint(el, p, art, o);
            });
        });

        // Fixed text (editable lines are colored through their own field styles)
        texts.forEach((el) => {
            const o = originals.get(el);
            // A <tspan> only needs its own paint when the template gave it a color of its own.
            if (el.localName !== "text" && o.paint.fill === o.parentFill) return;
            if (!paintable(o.paint.fill, true)) return;
            setPaint(el, "fill", text, o);
        });
    });
}
