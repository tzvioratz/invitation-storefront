// fit-design.js
// Print page: one-click fixes that make a page's design fit the printable area (¼" from the
// card's edges, see safe-area.js). Saved the same way as the Fonts menu's Size and Spacing:
// as each line's fontSize and spaceBefore in the order's Field Styles, so the change saves to
// the sheet, reloads, and prints the same (line-manager.js lays the lines out from them).
//
//   makeRoomForMonogram(model, page, mono)
//       Moves the monogram inside the margin, then makes room for it: the wording first moves
//       into the free space on the page (down, for a monogram at the top), and shrinks only as
//       much as it still has to. The largest size that fits wins.
//   shrinkAllToFit(model, page, mono)
//       Moves the whole design (wording and monogram together, same layout) into the free space
//       on the page, and shrinks it only as much as it still has to for the monogram to be
//       inside the margin. Past a side edge it shrinks toward the card's centre left-to-right
//       (the wording can't move sideways).
//
//   monogramSizes(items) / matchMonogramSizes(items, how)
//       The monogram's printed width on each page, and one click to make them all the same:
//         how "shrink": all become the smallest (never covers anything new)
//         how "grow":   all grow toward the largest, as far as every page has room: inside the
//                       margin and not covering the wording (a monogram already set behind the
//                       wording, like a watermark, may keep overlapping it)
//       Each stays centred where it was, sliding in only if the new size would cross the margin.
//
// model: { rendered, wording, styles, extraLines } (a source on the print page)
// page:  the page's index within model.rendered.pages

import { updateRenderedWording } from "./template-renderer.js";
import { getLineHost } from "./line-manager.js";
import { styleFor, pageStyleKey } from "./field-discovery.js";
import { templateFontSize } from "./artwork-color.js";
import { safeRect, boxInSvg, unitsPerInchOf } from "./safe-area.js";
import { fitMonogram, monogramInkRect, monogramInk, placementOf } from "./monogram.js";

const MIN_TEXT_SCALE = 0.55;   // never smaller than this in one click (same floor as the reflow)
const MIN_SIZE = 6;            // smallest font size Field Styles keeps
const PAD = 4;                 // clear space kept between the monogram and the wording (page units)
const ROW = 0.75;              // baselines this close are one row (same as line-manager.js)

// ---------------------------------------------------------------------------
// Shrinking and moving the wording
// ---------------------------------------------------------------------------

// Same layout, s × the size, moved: every line's size becomes s × its size, and every baseline
// moves from y to shift + s × y. (s = 1 just moves the wording.) Returns true if anything changed.
export function placeWording(model, page, s, shift) {
    if (!(s > 0 && s <= 1) || (s > 0.999 && Math.abs(shift) < 0.05)) return false;
    const rows = rowsOf(model, page);
    if (!rows.length) return false;
    const targets = rows.map((r) => shift + s * r.base);

    // 1) Sizes.
    const sized = new Set();
    if (s < 0.999) rows.forEach((r) => r.items.forEach(({ field, node }) => {
        const key = keyFor(field, page);
        if (sized.has(key)) return;
        sized.add(key);
        const now = sizeOf(model.styles, field, node, page);
        write(model.styles, key, "fontSize", Math.max(MIN_SIZE, Math.round(now * s * 10) / 10));
    }));

    // 2) Space above each row, until every baseline sits on its target. Each row's space pushes
    //    it and everything below it, so a row gets the difference from the row above.
    for (let pass = 0; pass < 6; pass++) {
        reflow(model);
        const miss = rows.map((r, i) => targets[i] - baselineOf(r.items[0].host));
        if (Math.max(...miss.map(Math.abs)) < 0.3) break;
        rows.forEach((r, i) => {
            const push = miss[i] - (i ? miss[i - 1] : 0);
            if (Math.abs(push) < 0.05) return;
            let now = 0;
            r.items.forEach(({ field }) => {
                const v = Number(styleFor(model.styles, field.id, page)?.spaceBefore) || 0;
                if (Math.abs(v) > Math.abs(now)) now = v;
            });
            const next = Math.max(-50, Math.min(200, Math.round((now + push) * 10) / 10));
            new Set(r.items.map(({ field }) => keyFor(field, page)))
                .forEach((key) => write(model.styles, key, "spaceBefore", Math.abs(next) >= 0.05 ? next : null));
        });
    }
    reflow(model);
    return true;
}

// ---------------------------------------------------------------------------
// The two fixes
// ---------------------------------------------------------------------------

// -> null (nothing to do) or { s, moved, clear }: s = the wording's new size (1 = same size),
//    moved = how far it moved (page units, + is down), clear = false if even the smallest size
//    can't clear the monogram (then the wording is left as it was).
export function makeRoomForMonogram(model, page, mono) {
    const el = model.rendered?.pages[page]?.element;
    const svg = el?.querySelector("svg");
    const safe = svg && safeRect(svg);
    if (!safe || !placementOf(mono, page)) return null;

    fitMonogram(svg, mono, page, "move");
    const M = monogramInkRect(svg, mono, page);
    if (!M) return null;

    const W = measureWording(model, page);
    if (!W) return { s: 1, moved: 0, clear: true };
    const { lines, flowBottom, lastBase, top, bottom } = W;
    const mid = (top + bottom) / 2;

    // Does the wording fit at size s, moved by shift?
    const e = 0.01;
    const fits = (s, shift) => {
        if (shift + s * top < safe.y0 - e || shift + s * bottom > safe.y1 + e) return false;
        if (shift + s * lastBase > flowBottom + e) return false;
        return !lines.some(({ box: b }) => {
            const xc = (b.x0 + b.x1) / 2, hw = ((b.x1 - b.x0) * s) / 2;
            const y0 = shift + s * b.y0, y1 = shift + s * b.y1;
            return xc - hw < M.x1 + PAD && xc + hw > M.x0 - PAD && y0 < M.y1 + PAD && y1 > M.y0 - PAD;
        });
    };

    // The largest size that fits; at that size, the position closest to where the wording is now.
    for (let s = 1; s >= MIN_TEXT_SCALE - 1e-9; s = Math.round((s - 0.01) * 100) / 100) {
        const candidates = [
            0,                                                            // where it is
            mid * (1 - s),                                                // shrunk in place
            safe.y0 - s * top,                                            // as high as allowed
            Math.min(safe.y1 - s * bottom, flowBottom - s * lastBase),    // as low as allowed
            ...lines.flatMap(({ box: b }) => [
                M.y1 + PAD - s * b.y0 + e,                                // this line just below the monogram
                M.y0 - PAD - s * b.y1 - e                                 // this line just above it
            ])
        ];
        const ok = candidates.filter((c) => fits(s, c));
        if (!ok.length) continue;
        // Least movement of the wording's middle.
        const shift = ok.reduce((a, b) => (Math.abs(b + s * mid - mid) < Math.abs(a + s * mid - mid) ? b : a));
        placeWording(model, page, s, shift);
        return { s, moved: shift + s * mid - mid, clear: true };
    }
    return { s: 1, moved: 0, clear: false };   // e.g. a monogram set behind the wording
}

// -> null (nothing to do) or { s, moved }: s = the design's new size (1 = same size),
//    moved = how far it moved (page units, + is down).
export function shrinkAllToFit(model, page, mono) {
    const svg = model.rendered?.pages[page]?.element?.querySelector("svg");
    const p = placementOf(mono, page);
    const safe = svg && safeRect(svg);
    const I = svg && monogramInkRect(svg, mono, page);
    if (!p || !safe || !I) return null;

    const vb = svg.viewBox.baseVal;
    const px = vb.x + vb.width / 2;
    const W = measureWording(model, page);
    const flowBottom = W ? W.flowBottom : Infinity;

    // The design top to bottom: the wording and the monogram together.
    const top = Math.min(I.y0, W ? W.top : Infinity);
    const bottom = Math.max(I.y1, W ? W.bottom : -Infinity);
    const mid = (top + bottom) / 2;

    // Left-to-right the wording can't move, so a monogram past a side edge shrinks toward the
    // card's centre line.
    let sMax = 1;
    if (I.x0 < safe.x0) sMax = Math.min(sMax, (px - safe.x0) / (px - I.x0));
    if (I.x1 > safe.x1) sMax = Math.min(sMax, (safe.x1 - px) / (I.x1 - px));
    if (!(sMax > 0)) return null;
    sMax = Math.floor(sMax * 1000) / 1000;

    // Top to bottom: the largest size at which the design fits between the margins; there,
    // the position closest to where it is now.
    const e = 0.01;
    let s = sMax, shift = null;
    for (; s >= 0.2; s = Math.round((s - 0.005) * 1000) / 1000) {
        const lo = safe.y0 - s * top + e;
        const hi = Math.min(safe.y1 - s * bottom, W ? flowBottom - s * W.lastBase : Infinity) - e;
        if (lo <= hi) {
            shift = Math.min(hi, Math.max(lo, mid * (1 - s)));   // mid*(1-s): no movement of its middle
            break;
        }
    }
    if (shift == null) return null;
    if (s > 0.999 && Math.abs(shift) < 0.05) return null;

    // The monogram: s × the size; same place relative to the card's centre line and to the wording.
    const cx = vb.x + p.x * vb.width, cy = vb.y + p.y * vb.height;
    p.x = (px + s * (cx - px) - vb.x) / vb.width;
    p.y = (shift + s * cy - vb.y) / vb.height;
    p.w *= s;

    placeWording(model, page, s, shift);
    return { s, moved: shift + s * mid - mid };
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

// The wording on a page, measured: each row's baseline and box, the wording's top and bottom,
// and how low the last baseline may go before the reflow pushes the block back up
// (line-manager.js: data-flow-bottom on the <svg>, else 36 units from the bottom).
function measureWording(model, page) {
    const el = model.rendered?.pages[page]?.element;
    const svg = el?.querySelector("svg");
    if (!svg) return null;
    const rows = rowsOf(model, page);
    const boxes = withAttached(el, () => rows.map((r) => union(r.items.map(({ host }) => boxInSvg(host, svg)))));
    const lines = rows.map((r, i) => ({ base: r.base, box: boxes[i] })).filter((l) => l.box);
    if (!lines.length) return null;
    const vb = svg.viewBox.baseVal;
    return {
        lines,
        flowBottom: parseFloat(svg.getAttribute("data-flow-bottom")) || vb.height - 36,
        lastBase: Math.max(...lines.map((l) => l.base)),
        top: Math.min(...lines.map((l) => l.box.y0)),
        bottom: Math.max(...lines.map((l) => l.box.y1))
    };
}

// The lines on a page that the reflow moves, grouped into rows by where they sit now.
// -> [{ base, items: [{ field, node, host }] }] top to bottom
function rowsOf(model, page) {
    const el = model.rendered?.pages[page]?.element;
    if (!el) return [];
    const byHost = new Map();
    model.rendered.fields.forEach((field) => field.occurrences.forEach((o) => {
        if (o.pageIndex !== page || o.node.closest("[data-line-removed]")) return;
        const host = getLineHost(o.node);
        if (!host || !el.contains(host)) return;
        if (!byHost.has(host)) byHost.set(host, []);
        byHost.get(host).push({ field, node: o.node, host });
    }));
    const lines = [...byHost.values()].map((items) => ({ base: baselineOf(items[0].host), items }))
        .sort((a, b) => a.base - b.base);
    const rows = [];
    lines.forEach((l) => {
        const r = rows[rows.length - 1];
        if (r && Math.abs(l.base - r.base) <= ROW) r.items.push(...l.items);
        else rows.push({ base: l.base, items: [...l.items] });
    });
    return rows;
}

// Where a line's baseline is now, after the reflow's move/scale.
function baselineOf(host) {
    const x = parseFloat(host.getAttribute("data-orig-x") ?? host.getAttribute("x")) || 0;
    const y = parseFloat(host.getAttribute("y")) || 0;
    const m = host.transform?.baseVal?.consolidate?.()?.matrix;
    return m ? m.b * x + m.d * y + m.f : y;
}

// Where a line's size and spacing are saved for this page (as fontSizeControl does):
// a line shown on several pages gets a value for this page only.
function keyFor(field, page) {
    return new Set(field.occurrences.map((o) => o.pageIndex)).size > 1 ? pageStyleKey(field.id, page) : field.id;
}

function sizeOf(styles, field, node, page) {
    return Number(styleFor(styles, field.id, page)?.fontSize) ||
        Number(field.styleDefaults?.fontSize) || templateFontSize(node) || 10;
}

function write(styles, key, prop, value) {
    const style = { ...(styles[key] || {}) };
    if (value == null) delete style[prop]; else style[prop] = value;
    if (Object.keys(style).length) styles[key] = style;
    else delete styles[key];
}

function reflow(model) {
    updateRenderedWording(model.rendered, model.wording || {}, model.styles || {}, model.extraLines || []);
}

function union(boxes) {
    const b = boxes.filter(Boolean);
    if (!b.length) return null;
    return {
        x0: Math.min(...b.map((x) => x.x0)), y0: Math.min(...b.map((x) => x.y0)),
        x1: Math.max(...b.map((x) => x.x1)), y1: Math.max(...b.map((x) => x.y1))
    };
}

// Text widths need the page laid out: put it off-screen for a moment.
function withAttached(el, fn) {
    if (el.isConnected) return fn();
    const host = document.createElement("div");
    host.style.cssText = "position:fixed;left:-100000px;top:0;width:400px;height:600px;visibility:hidden;pointer-events:none";
    const parent = el.parentNode, next = el.nextSibling;
    host.append(el);
    document.body.append(host);
    try {
        return fn();
    } finally {
        if (parent) parent.insertBefore(el, next); else el.remove();
        host.remove();
    }
}

// ---------------------------------------------------------------------------
// Same monogram size on every page
// ---------------------------------------------------------------------------

// items: [{ svg, mono, page, label }], one per page that carries the monogram.
function sizeInfo(it) {
    const p = placementOf(it.mono, it.page);
    const vb = it.svg?.viewBox?.baseVal;
    const upi = it.svg && unitsPerInchOf(it.svg);
    const safe = it.svg && safeRect(it.svg);
    const aspect = it.mono?.aspect;
    if (!p || !vb || !vb.width || !upi || !safe || !(aspect > 0)) return null;
    const k = monogramInk(it.mono.src, aspect) || { l: 0, t: 0, r: 1, b: 1 };
    const cx = vb.x + p.x * vb.width, cy = vb.y + p.y * vb.height;
    const nowW = p.w * vb.width;

    // The visible part at box width w, centred at (cx, cy), slid inside the margin if needed.
    const inkAt = (w) => {
        const h = w / aspect;
        let r = { x0: cx - w / 2 + k.l * w, y0: cy - h / 2 + k.t * h, x1: cx - w / 2 + k.r * w, y1: cy - h / 2 + k.b * h };
        const dx = r.x0 < safe.x0 ? safe.x0 - r.x0 : r.x1 > safe.x1 ? safe.x1 - r.x1 : 0;
        const dy = r.y0 < safe.y0 ? safe.y0 - r.y0 : r.y1 > safe.y1 ? safe.y1 - r.y1 : 0;
        return { x0: r.x0 + dx, y0: r.y0 + dy, x1: r.x1 + dx, y1: r.y1 + dy };
    };
    // Too close to a line: within PAD of it.
    const hits = (r, boxes) => boxes.some((b) =>
        r.x0 < b.x1 + PAD && r.x1 > b.x0 - PAD && r.y0 < b.y1 + PAD && r.y1 > b.y0 - PAD);
    // Really over a line (not just near it): set behind the wording on purpose.
    const covers = (r, boxes) => boxes.some((b) =>
        Math.min(r.x1, b.x1) - Math.max(r.x0, b.x0) > 2 && Math.min(r.y1, b.y1) - Math.max(r.y0, b.y0) > 2);

    // Widest that fits between the margins at all.
    let cap = Math.min((safe.x1 - safe.x0) / (k.r - k.l), ((safe.y1 - safe.y0) * aspect) / (k.b - k.t));

    // ...and that stays clear of the wording, unless it's already set over it on purpose.
    const words = textBoxes(it.svg);
    if (words.length && !covers(inkAt(Math.min(nowW, cap)), words)) {
        // Already nearer than PAD at its size now: it may not grow at all.
        let lo = Math.min(nowW, cap), hi = cap;
        if (hits(inkAt(lo), words)) cap = lo;
        else if (hits(inkAt(hi), words)) {
            for (let i = 0; i < 30 && hi - lo > 0.05; i++) {   // the widest that stays clear
                const mid = (lo + hi) / 2;
                if (hits(inkAt(mid), words)) hi = mid; else lo = mid;
            }
            cap = lo;
        }
    }
    return { it, p, vb, upi, nowIn: nowW / upi, capIn: cap / upi };
}

// The boxes of the wording on a page (page units), measured off-screen if needed.
function textBoxes(svg) {
    const host = svg.parentElement || svg;
    return withAttached(host, () => [...svg.querySelectorAll("text")]
        .filter((t) => !t.closest("#monogram-layer, #monogram-ui, [data-line-removed], [display='none']") && t.textContent.trim())
        .map((t) => boxInSvg(t, svg))
        .filter(Boolean));
}

// -> [{ label, inches }] for each page whose size is known
export function monogramSizes(items) {
    return items.map(sizeInfo).filter(Boolean).map((x) => ({ label: x.it.label, inches: x.nowIn }));
}

// -> null (fewer than two pages) or { inches, limitedBy, changed }:
//    inches = the width they all have now; limitedBy = for "grow", the page that kept it from
//    reaching the largest (null if it did); changed = how many pages changed size.
export function matchMonogramSizes(items, how = "grow") {
    const list = items.map(sizeInfo).filter(Boolean);
    if (list.length < 2) return null;
    let inches, limitedBy = null;
    if (how === "shrink") {
        inches = Math.min(...list.map((x) => x.nowIn));
    } else {
        const biggest = Math.max(...list.map((x) => x.nowIn));
        const tightest = list.reduce((a, b) => (b.capIn < a.capIn ? b : a));
        inches = Math.min(biggest, tightest.capIn);
        if (inches < biggest - 0.001) limitedBy = tightest.it.label;
    }
    inches = Math.floor(inches * 1000) / 1000;

    let changed = 0;
    list.forEach((x) => {
        const w = (inches * x.upi) / x.vb.width;
        if (Math.abs(w - x.p.w) / x.p.w > 0.002) changed++;
        x.p.w = w;   // the centre (x, y) stays
        fitMonogram(x.it.svg, x.it.mono, x.it.page, "move");   // slides in only if it now crosses the margin
    });
    return { inches, limitedBy, changed };
}

// ---------------------------------------------------------------------------
// One line smaller (the editor's "Make it smaller", line-fit.js)
// ---------------------------------------------------------------------------

// The line's size now (page units): the largest of its fields on that page.
export function lineSize(model, page, fieldIds) {
    let size = 0;
    model.rendered.fields.forEach((field) => {
        if (!fieldIds.includes(field.id)) return;
        field.occurrences.forEach((o) => {
            if (o.pageIndex === page) size = Math.max(size, sizeOf(model.styles, field, o.node, page));
        });
    });
    return size;
}

// Saves s × the size of each of these fields on that page, like the Fonts menu's Size.
export function shrinkFields(model, page, fieldIds, s) {
    if (!(s > 0 && s < 1)) return false;
    let changed = false;
    const done = new Set();
    model.rendered.fields.forEach((field) => {
        if (!fieldIds.includes(field.id)) return;
        field.occurrences.forEach((o) => {
            if (o.pageIndex !== page) return;
            const key = keyFor(field, page);
            if (done.has(key)) return;
            done.add(key);
            const now = sizeOf(model.styles, field, o.node, page);
            write(model.styles, key, "fontSize", Math.max(MIN_SIZE, Math.floor(now * s * 10) / 10));
            changed = true;
        });
    });
    if (changed) reflow(model);
    return changed;
}
