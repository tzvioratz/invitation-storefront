// line-manager.js

//

// Add / remove lines in an SVG invitation, and reflow the page to fit.

//

// A "line" is a data-field. An added line is stored as plain data:

//     { id: "card2_extra1", ref: "card2_date", position: "below" }

// Its text lives in `wording[id]` and its color/font/size in `fieldStyles[id]`,

// exactly like any template field. The editor and the print page both call

// applyExtraLines() + reflowPages() through renderInvitation(), so they

// produce the same layout from the same saved data.

//

// Layout rules

//  - Lines are grouped into rows by their template y. Added lines get their own row.

//  - The top of the first row stays put. Every row below is pushed down.

//  - If the content would run past the bottom limit, the block first moves UP into
//    the free space above the top line (never above the safe top: 36 units, or
//    data-flow-top="…" on the <svg>). Only if it still doesn't fit are spacing AND text

//    scaled down together (never below MIN_SCALE). Removing lines scales back

//    up, but never past the template's original size (k <= 1).

//  - Nothing is rewritten: reflow only sets a `transform` on each <text>.

//  - When a line's size changes, the gaps above and below it change with it, so the
//    space between lines looks the same (bigger text pushes the lines below down,
//    smaller text pulls them up). The top line stays where it is.
//  - Template lines can be removed too. They are only hidden (display="none")

//    and listed in `removedFields`, so the customer can restore them. The rows

//    below close up; any added line anchored to a removed line re-attaches to

//    the nearest remaining line.

import { getLineStep, styleFor } from "./field-discovery.js";

import { templateFontSize } from "./artwork-color.js";

const SVG_NS = "http://www.w3.org/2000/svg";

const MIN_SCALE = 0.55;

const BOTTOM_MARGIN = 36; // default safe bottom = viewBox height - this

const TOP_MARGIN = 36; // default safe top = viewBox top + this (or data-flow-top on the <svg>)

const ROW_TOLERANCE = 0.75; // y values this close are the same row

const EPS = 1e-6;

const ID_RE = /^[A-Za-z0-9_-]{1,80}$/;

const MAX_SCALE = 1.2; // how far text may grow past template size when rows are removed

// When lines are removed, the gaps between the remaining lines may grow to at most this many
// times their design size. Past that the block is centered in the space instead of stretched further.
const MAX_GAP_STRETCH = 2;

// Lines closer together than this (gap between baselines, in units of the smaller line's
// letter size) are one paragraph. A bigger gap starts a new paragraph.
const PARAGRAPH_GAP = 3.5;

// What happens when lines are removed:
//   "page"      the space is shared out over the whole page (every gap grows a little)
//   "paragraph" only the paragraph that lost lines spreads; the rest stays put
// A template can choose for itself with data-flow-remove="paragraph" on its <svg>.
const REMOVE_MODE = "page";

const SIDE_MARGIN = 24; // growth stops when the widest line gets this close to the page edge

// How much of a size change shows above the baseline (letters) and below it (descenders).
const ASCENT = 0.85;
const DESCENT = 0.2;

// How much bigger (+) or smaller (-) a row's text is than in the template.
function sizeChange(recs) {
    let now = 0,
        orig = 0;
    recs.forEach((r) => {
        now = Math.max(now, r.size || 0);
        orig = Math.max(orig, r.sizeOrig || r.size || 0);
    });
    return now - orig;
}

// Extra room the customer asked for above/below a row (Advanced → Space above / below).
// A row with several lines side by side uses the biggest setting among them.
function lineRoom(entry, key) {
    let v = 0;
    entry.recs.forEach((r) => {
        const n = Number(r[key]) || 0;
        if (Math.abs(n) > Math.abs(v)) v = n;
    });
    return v;
}

const rowSize = (entry) => Math.max(0, ...entry.recs.map((r) => r.size || 0));

// A copy of a line's style for a new line, without its own space above/below.
export function copyLineStyle(style) {
    if (!style) return null;
    const { spaceBefore, spaceAfter, ...rest } = style;
    return Object.keys(rest).length ? rest : null;
}

export const NEW_LINE_TEXT = "New line";

// ---------------------------------------------------------------------------

// Saved-state helpers (pure, no DOM)

// ---------------------------------------------------------------------------

export function sanitizeExtraLines(raw) {
    if (!Array.isArray(raw)) return [];

    const out = [];

    const seen = new Set();

    for (const e of raw.slice(0, 60)) {
        if (!e || typeof e !== "object") continue;

        if (!ID_RE.test(e.id) || !ID_RE.test(e.ref) || seen.has(e.id)) continue;

        if (e.position !== "above" && e.position !== "below") continue;

        seen.add(e.id);

        out.push({ id: e.id, ref: e.ref, position: e.position });
    }

    return out;
}

export function sanitizeRemovedFields(raw) {
    if (!Array.isArray(raw)) return [];

    return [...new Set(raw.filter((id) => typeof id === "string" && ID_RE.test(id)))].slice(0, 200);
}

export function createExtraLine(extraLines, refId, position) {
    const prefix = String(refId).split("_")[0] || "line";

    const re = new RegExp("^" + prefix + "_extra(\\d+)$");

    let max = 0;

    extraLines.forEach((e) => {
        const m = re.exec(e.id);

        if (m) max = Math.max(max, Number(m[1]));
    });

    return {
        id: `${prefix}_extra${max + 1}`,

        ref: refId,

        position: position === "above" ? "above" : "below"
    };
}

// Removes an added line. Any line that was placed relative to it is

// re-attached to the removed line's own anchor so it stays in place.

export function removeExtraLine(extraLines, id) {
    const target = extraLines.find((e) => e.id === id);

    if (!target) return extraLines;

    return extraLines

        .filter((e) => e.id !== id)

        .map((e) => (e.ref === id ? { ...e, ref: target.ref, position: target.position } : e));
}

// ---------------------------------------------------------------------------

// Which fields can host an added line?

// ---------------------------------------------------------------------------

// Returns the <text> element a field lives in, or null if the field can't be

// reflowed (HTML field, text on a path, no y attribute, template's own transform).

export function getLineHost(node) {
    if (!node || node.namespaceURI !== SVG_NS) return null;

    const text = node.localName === "text" ? node : node.closest("text");

    if (!text) return null;

    if (node.closest("textPath") || text.querySelector("textPath")) return null;

    if (!isFinite(parseFloat(text.getAttribute("y")))) return null;

    if (text.hasAttribute("transform") && !text.hasAttribute("data-flow-managed")) return null;

    return text;
}

// ---------------------------------------------------------------------------

// Insert the added lines into freshly loaded page elements.

// Call BEFORE discoverFields() so the new lines are discovered like any field.

// ---------------------------------------------------------------------------

const COPY_ATTRS = [
    ["font-family", "font-family"],

    ["font-size", "font-size"],

    ["font-weight", "font-weight"],

    ["font-style", "font-style"],

    ["fill", "fill"],

    ["text-anchor", "text-anchor"],

    ["letter-spacing", "letter-spacing"],

    ["direction", "direction"]
];

// Walks up the ancestors for an attribute or inline style value.

function inherited(node, attr, cssProp) {
    for (let el = node; el && el.nodeType === 1; el = el.parentNode) {
        const inline = el.style?.getPropertyValue(cssProp);

        if (inline) return inline;

        const v = el.getAttribute(attr);

        if (v) return v;
    }

    return "";
}

export function applyExtraLines(pages, extraLines = []) {
    if (!extraLines.length) return;

    const nodeById = new Map();

    pages.forEach(({ element }) => {
        element.querySelectorAll("[data-field]").forEach((n) => {
            const id = n.getAttribute("data-field");

            if (id && !nodeById.has(id)) nodeById.set(id, n);
        });
    });

    for (const line of extraLines) {
        if (nodeById.has(line.id)) continue;

        const src = nodeById.get(line.ref);

        const host = getLineHost(src);

        if (!host) continue;

        const text = document.createElementNS(SVG_NS, "text");

        // Same anchor point as the line it was added from.

        const x = host.getAttribute("data-orig-x") ?? host.getAttribute("x");

        if (x !== null) text.setAttribute("x", x);

        text.setAttribute("y", host.getAttribute("y"));

        // Inherit the source's font, color and size (from the field itself,

        // not the whole <text>, so a name tspan passes on the name's look).

        COPY_ATTRS.forEach(([attr, css]) => {
            const v = inherited(src, attr, css);

            if (v) text.setAttribute(attr, v);
        });

        if (!text.hasAttribute("text-anchor")) {
            const a = inherited(host, "text-anchor", "text-anchor");

            if (a) text.setAttribute("text-anchor", a);
        }

        const srcLabel = src.getAttribute("data-label") || line.ref;

        text.setAttribute("data-field", line.id);

        text.setAttribute("data-label", `Added line · ${srcLabel}`);

        text.setAttribute("data-placeholder", "Type your text");

        text.setAttribute("data-maxlength", "200");

        text.setAttribute("data-extra-line", "true");

        text.textContent = NEW_LINE_TEXT;

        // Placed next to the source so the editor's field list follows the page order.

        if (line.position === "above") host.before(text);
        else host.after(text);

        nodeById.set(line.id, text);
    }
}

// Hides the removed fields. They stay in the DOM (so the editor can list them

// for restoring) but are skipped by the reflow. Call before discoverFields().

export function applyRemovedFields(pages, removedFields = []) {
    if (!removedFields.length) return;

    pages.forEach(({ element }) => {
        removedFields.forEach((id) => {
            element.querySelectorAll(`[data-field="${CSS.escape(id)}"]`).forEach((n) => {
                n.setAttribute("display", "none");

                n.setAttribute("data-line-removed", "true");
            });
        });
    });
}

// ---------------------------------------------------------------------------

// Pure layout (no DOM) -- exported so it can be unit tested

// ---------------------------------------------------------------------------

// Baseline-to-baseline distance for a new line placed next to seq[idx].

function linePitch(seq, idx, position, size) {
    const here = seq[idx];

    const order = position === "above" ? [idx - 1, idx + 1] : [idx + 1, idx - 1];

    for (const j of order) {
        const other = seq[j];

        if (!other || here.origTop == null || other.origTop == null) continue;

        const d = Math.abs(other.origTop - here.origTop);

        const ratio = d / size;

        if (ratio >= 1.15 && ratio <= 2.6) return d; // looks like normal line spacing
    }

    return size * 1.8;
}

// rows: [{ recs, top, hOrig, hNow }]  (template rows, top to bottom)

// extraLines: saved list; findRec(fieldId) -> rec | undefined

// Each rec needs { size }.

// limitTop: the highest the top of the text may go (null = the top line stays put).
export function layoutPage(rows, extraLines, findRec, limitBottom, maxScale = MAX_SCALE, limitTop = null, removeMode = REMOVE_MODE) {    const seq = [];

    let pending = null;

    let sizeShift = 0; // total extra (or less) room the size changes need

    rows.forEach((r, i) => {
        const gap = i ? Math.max(0, r.top - (rows[i - 1].top + rows[i - 1].hOrig)) : 0;

                if (r.removed) {
            // Keep the biggest gap around the removed line(s), so removing the last line
            // of a paragraph doesn't pull the next paragraph up into it.
            pending = Math.max(pending ?? 0, gap);
            return;
        }

        let gapBefore = seq.length ? Math.max(pending ?? 0, gap) : 0;

        let gapBefore = seq.length ? pending ?? gap : 0;

        // Keep the space between this row and the one above it as designed:
        // this row's letters grew upward, the row above's descenders grew downward.
        if (seq.length) {
            const prev = seq[seq.length - 1];
            const shift = ASCENT * sizeChange(r.recs) + DESCENT * sizeChange(prev.recs);
            const next = Math.max(0, gapBefore + shift);
            sizeShift += next - gapBefore;
            gapBefore = next;
        }

        seq.push({
            recs: r.recs,

            origTop: r.top,

            h: r.hNow,

            gapBefore
        });

        pending = null;
    });

    if (!seq.length) return null;

    const T0 = seq[0].origTop;

    const lastRow = rows[rows.length - 1];

    const origBottom = lastRow.top + lastRow.hOrig;

    for (const extra of extraLines) {
        const rec = findRec(extra.id);

        const refRec = findRec(extra.ref);

        if (!rec || !refRec) continue;

        let idx = seq.findIndex((e) => e.recs.includes(refRec));

        let position = extra.position;

        let reattached = false;

        if (idx < 0) {
            // Anchored to a removed row: attach to the nearest remaining row.

            const ri = rows.findIndex((r) => r.recs.includes(refRec));

            if (ri < 0) continue;

            let target = -1;

            position = "below";

            for (let j = ri - 1; j >= 0 && target < 0; j--) if (!rows[j].removed) target = j;

            if (target < 0) {
                position = "above";

                for (let j = ri + 1; j < rows.length && target < 0; j++) if (!rows[j].removed) target = j;
            }

            if (target < 0) continue;

            idx = seq.findIndex((e) => e.recs === rows[target].recs);

            if (idx < 0) continue;

            reattached = true;
        }

        // Side-by-side columns: if the neighbouring slot already holds an added

        // line from ANOTHER column of this same row, share that row.

        if (!reattached) {
            const here = seq[idx];

            const nb = seq[position === "above" ? idx - 1 : idx + 1];

            const sameLane = (r) => Math.abs((r.x ?? 0) - (rec.x ?? 0)) <= ROW_TOLERANCE;

            if (
                here.recs.length > 1 &&
                nb &&
                nb.extra &&
                nb.anchor === here &&
                nb.anchorPos === position &&
                !nb.recs.some(sameLane)
            ) {
                nb.recs.push(rec);

                continue;
            }
        }

        const p = linePitch(seq, idx, position, rec.size);

        const entry = {
            recs: [rec],
            origTop: undefined,
            h: 0,
            gapBefore: 0,

            extra: true,
            anchor: seq[idx],
            anchorPos: position
        };

        if (position === "above") {
            entry.gapBefore = seq[idx].gapBefore;

            seq[idx].gapBefore = p;

            seq.splice(idx, 0, entry);
        } else {
            entry.gapBefore = p;

            seq.splice(idx + 1, 0, entry);
        }
    }

    // Space above / below lines. It is added to the gaps before the page is fitted,
    // so the lines below move down (and the block shrinks only if it runs out of room).
    let lead = lineRoom(seq[0], "spaceBefore");
    if (lead < 0 && limitTop != null) {
        lead = Math.min(0, Math.max(lead, limitTop + ASCENT * rowSize(seq[0]) - T0));
    }

    seq.forEach((e, i) => {
        if (!i) return;
        const prev = seq[i - 1];
        const add = lineRoom(e, "spaceBefore") + lineRoom(prev, "spaceAfter");
        if (!add) return;

        let next = e.gapBefore + add;
        if (add < 0) {
            // Never closer than the letters allow (or the template's own gap, if that's already tighter).
            const minGap = ASCENT * rowSize(e) + DESCENT * rowSize(prev);
            next = Math.max(Math.min(e.gapBefore, minGap), next);
        }
        sizeShift += next - e.gapBefore;
        e.gapBefore = next;
    });
    sizeShift += lead;

    const limit = Math.max(limitBottom, origBottom);
    const room = limit - T0;
    const origSpan = origBottom - T0;

    let span = lead;
    seq.forEach((e, i) => {
        span += e.h + (i ? e.gapBefore : 0);
    });
    let k = 1;
                                                                                                                                        let g = 1;   // how much the gaps grow when lines are removed ("page" mode)
    let start = T0;   // where the first row's baseline would be with no space above it
    const fits = !(span > room && span > 0);

    if (!fits) {
        // Too tall: first move the whole block up into the free space above it (just
        // enough to fit, never past the safe top), and only then shrink.
        if (limitTop != null) {
            const firstSize = Math.max(0, ...seq[0].recs.map((r) => r.size || 0));
            const highest = Math.min(T0, limitTop + ASCENT * firstSize);
            start = Math.max(highest, limit - span);
        }
        const roomNow = limit - start;
        if (span > roomNow) k = Math.max(MIN_SCALE, roomNow / span);
        } else if (rows.some((r) => r.removed)) {
        if (removeMode === "paragraph") {
            // Only the paragraph that lost lines changes.
            pinRows(seq, rows);
        } else if (span < origSpan + sizeShift - 0.01) {
            // The freed space is shared out over every gap on the page, so the text still
            // runs from the same top to the same bottom. The text itself doesn't grow.
            const target = origSpan + sizeShift;
            const gaps = seq.reduce((sum, e, i) => sum + (i ? e.gapBefore : 0), 0);
            if (gaps > 0) {
                g = Math.min(MAX_GAP_STRETCH, 1 + (target - span) / gaps);
                start = T0 + Math.max(0, target - (span + (g - 1) * gaps)) / 2;
            }
        }
    }
    // Places the rows top to bottom. A row with a pin goes at its pin, unless the rows
    // above it have grown into that spot; then it goes just below them (never overlapping).
    const place = (usePins) => {
        const tops = [];
        let bottom = start;
        seq.forEach((e, i) => {
            let top = i ? bottom + k * g * e.gapBefore : start + k * lead;
            if (usePins && e.pin != null) top = Math.max(top, e.pin);
            tops.push(top);
            bottom = top + k * e.h;
        });
        return { tops, bottom };
    };

    let { tops, bottom } = place(true);
    if (bottom > limit + 0.01) ({ tops, bottom } = place(false));   // pins would run off the page: close up instead

    return { seq, tops, k, bottom, span, origSpan, room: limit - start, start };
}

// For a page where lines were removed: every row is pinned to its design position, and each
// paragraph that lost lines spreads its remaining lines over the space it had (gaps grow up
// to MAX_GAP_STRETCH times; past that the paragraph is centered in its space).
function pinRows(seq, rows) {
    const sizeOf = (row) => Math.max(0, ...row.recs.map((r) => r.sizeOrig || r.size || 0));

    // Which paragraph each template row is in.
    const blockOf = [];
    let b = 0;
    rows.forEach((r, i) => {
        if (i) {
            const prev = rows[i - 1];
            const named = r.block && r.block === prev.block;
            const size = Math.min(sizeOf(r), sizeOf(prev));
            const close = !r.block && !prev.block && size > 0 &&
                r.top - (prev.top + prev.hOrig) <= PARAGRAPH_GAP * size;
            if (!named && !close) b++;
        }
        blockOf.push(b);
    });

        // A paragraph removed completely has nothing left to spread, so from there down the
    // lines move up to close the gap (the way removing lines used to work).
    const isGone = (blk) => rows.every((r, i) => blockOf[i] !== blk || r.removed);
    const firstGone = rows.findIndex((r, i) => isGone(blockOf[i]));
    const pinned = (i) => firstGone < 0 || i < firstGone;

    // Every remaining template row above that stays where it was designed...
    const rowIndex = new Map(rows.map((r, i) => [r.recs, i]));
    seq.forEach((e) => {
        if (e.extra) return;
        const i = rowIndex.get(e.recs);
        if (i != null && pinned(i)) e.pin = rows[i].top;
    });

    // ...except in a paragraph that lost lines: its lines spread over the paragraph's space.
    const edited = new Set(rows.map((r, i) => (r.removed ? blockOf[i] : -1)).filter((x) => x >= 0));
    edited.forEach((blk) => {
        if (!pinned(inBlock[0])) return;   // below a removed paragraph: closes up instead
        if (!pinned(inBlock[0])) return;   // below a removed paragraph: closes up instead
        const first = rows[inBlock[0]];
        const last = rows[inBlock[inBlock.length - 1]];
        const kept = seq.filter((e) => !e.extra && blockOf[rowIndex.get(e.recs)] === blk);
        if (!kept.length) return;

        // Baseline-to-baseline steps between the remaining lines, closed up.
        const steps = kept.slice(1).map((e, j) => kept[j].h + e.gapBefore);
        const D = steps.reduce((a, s) => a + s, 0);
        const A = last.top + last.hOrig - kept[kept.length - 1].h - first.top;   // the space it had
        const f = D > 0 ? Math.min(MAX_GAP_STRETCH, Math.max(1, A / D)) : 1;

        let y = first.top + Math.max(0, A - f * D) / 2;
        kept[0].pin = y;
        steps.forEach((s, j) => { y += f * s; kept[j + 1].pin = y; });
    });
}

// ---------------------------------------------------------------------------

// Reflow (DOM)

// ---------------------------------------------------------------------------

function effectiveSize(field, styles) {
    return Number(styles?.[field.id]?.fontSize) || Number(field.styleDefaults?.fontSize) || 10;
}

function stepToNumber(step, size) {
    const s = String(step ?? "").trim();

    const n = parseFloat(s);

    if (!isFinite(n)) return size * 1.2;

    return /em$/i.test(s) ? n * size : n;
}

const round = (n) => Math.round(n * 1000) / 1000;

function setTransform(rec, dy, k) {
    const el = rec.el;

    const unchanged = Math.abs(dy) < EPS && Math.abs(k - 1) < EPS;

    if (unchanged) {
        if (el.hasAttribute("data-flow-managed")) {
            el.removeAttribute("transform");

            el.removeAttribute("data-flow-managed");
        }

        return;
    }

    el.setAttribute("data-flow-managed", "1");

    if (Math.abs(k - 1) < EPS) {
        el.setAttribute("transform", `translate(0 ${round(dy)})`);

        return;
    }

    // Scale around the line's own anchor so it stays centered / aligned.

    const { x, y } = rec;

    el.setAttribute(
        "transform",

        `translate(${round(x)} ${round(y + dy)}) scale(${round(k)}) translate(${round(-x)} ${round(-y)})`
    );
}

function reflowPage(pageElement, pageIndex, fields, extraLines, styles) {
    const svg = pageElement.querySelector?.("svg");

    if (!svg) return null;

    const extraIds = new Set(extraLines.map((e) => e.id));

    // One record per <text> element that holds at least one field.

    const recs = new Map();

    fields.forEach((field) =>
        field.occurrences.forEach((o) => {
            if (o.pageIndex !== pageIndex) return;

            const host = getLineHost(o.node);

            if (!host || !pageElement.contains(host)) return;

            let rec = recs.get(host);

            if (!rec) {
                rec = {
                    // Optional: data-block="opening" on the <text> or on a <g> around several lines
                    // makes those lines one paragraph, whatever their spacing.
                    block: host.closest("[data-block]")?.getAttribute("data-block") || "",

                    el: host,

                    fields: [],

                    size: 0,

                    x: parseFloat(host.getAttribute("data-orig-x") ?? host.getAttribute("x")) || 0,

                    y: parseFloat(host.getAttribute("y")),

                    hOrig: 0,

                    hNow: 0,

                    total: 0,

                    gone: 0,

                    spaceBefore: 0,

                    spaceAfter: 0
                };

                recs.set(host, rec);
            }

            rec.fields.push(field);

            rec.total++;

            if (o.node.closest("[data-line-removed]")) rec.gone++;

            // The template's own size: from the field's attributes, else as read from the page
            // before any changes (covers sizes set in a <style> block).
            const orig = Number(field.styleDefaults?.fontSize) || templateFontSize(o.node) || templateFontSize(host);

            // The size now: the customer's, else the template's.
            const size =
                Number(styleFor(styles, field.id, pageIndex)?.fontSize) || orig || effectiveSize(field, styles);

            rec.size = Math.max(rec.size, size);

            rec.sizeOrig = Math.max(rec.sizeOrig || 0, orig || size);
        
                    const own = styleFor(styles, field.id, pageIndex) || {};
            ["spaceBefore", "spaceAfter"].forEach((key) => {
                const n = Number(own[key]) || 0;
                if (Math.abs(n) > Math.abs(rec[key])) rec[key] = n;
            });

            // A multiline <text> is taller than one baseline.

            if (o.node === host && host.getAttribute("data-multiline") === "true") {
                const step = stepToNumber(getLineStep(host), size);

                const nOrig = Math.max(1, String(field.defaultValue ?? "").split("\n").length);

                const nNow = Math.max(1, [...host.children].filter((c) => c.localName === "tspan").length);

                rec.hOrig = (nOrig - 1) * step;

                rec.hNow = (nNow - 1) * step;
            }
        })
    );

    const recByFieldId = new Map();

    recs.forEach((rec) => rec.fields.forEach((f) => recByFieldId.set(f.id, rec)));

    // Template rows (everything except the added lines), grouped by y.

    const templateRecs = [...recs.values()]

        .filter((rec) => !rec.fields.some((f) => extraIds.has(f.id)))

        .sort((a, b) => a.y - b.y);

    const rows = [];

    templateRecs.forEach((rec) => {
        const row = rows[rows.length - 1];

        const removed = rec.total > 0 && rec.gone === rec.total;

        if (row && Math.abs(rec.y - row.top) <= ROW_TOLERANCE) {
            row.recs.push(rec);

            row.hOrig = Math.max(row.hOrig, rec.hOrig);

            row.hNow = Math.max(row.hNow, rec.hNow);

            row.removed = row.removed && removed;
        } else {
            rows.push({ recs: [rec], top: rec.y, hOrig: rec.hOrig, hNow: rec.hNow, removed, block: rec.block });
        }
    });

    const vb = svg.viewBox?.baseVal;

    const vbHeight = vb && vb.height ? vb.height : parseFloat(svg.getAttribute("height")) || 612;

    const flowBottom = parseFloat(svg.getAttribute("data-flow-bottom")) || vbHeight - BOTTOM_MARGIN;

    const flowTop = parseFloat(svg.getAttribute("data-flow-top")) || (vb && vb.height ? vb.y : 0) + TOP_MARGIN;

    // Per-line growth cap: each line may grow until it nears the page's side margins.

    const vbW = vb && vb.width ? vb.width : parseFloat(svg.getAttribute("width")) || 396;

    recs.forEach((rec) => {
        rec.cap = MAX_SCALE;

        if (rec.total > 0 && rec.gone === rec.total) return; // removed

        let w = 0;

        try {
            w = rec.el.getBBox().width;
        } catch {
            /* not rendered */
        }

        if (!(w > 0)) return;

        const anchor = getComputedStyle(rec.el).textAnchor || "start"; // handles inherited anchors

        const left = rec.x - SIDE_MARGIN;

        const right = vbW - SIDE_MARGIN - rec.x;

        const room = anchor === "middle" ? 2 * Math.min(left, right) : anchor === "end" ? left : right;

        rec.cap = Math.max(1, Math.min(MAX_SCALE, room / w));
    });

    const removeMode = svg.getAttribute("data-flow-remove") || REMOVE_MODE;
    const layout = layoutPage(rows, extraLines, (id) => recByFieldId.get(id), flowBottom, MAX_SCALE, flowTop, removeMode);
    
    if (!layout) return null;

    if (window.__flowDebug) {
        console.log("flow", {
            k: layout.k,
            span: layout.span,
            origSpan: layout.origSpan,
            room: layout.room,

            
            
            rows: rows.map((r) => ({ top: r.top, removed: r.removed }))
            
        });
    }

    layout.seq.forEach((entry, i) => {
        entry.recs.forEach((rec) => {
            const rowTop = entry.origTop ?? rec.y;
            rec.dy = layout.tops[i] - rowTop;   // how far this line moved (for data-move-with)
            const textK = layout.k > 1 ? Math.min(layout.k, rec.cap ?? 1) : layout.k;
            setTransform(rec, rec.dy, textK);
        });
    });
    
        // Decorations tied to a line move up and down with it: <line data-move-with="eng_kallah" …>
    // (any element works: a rule, an ornament, a <g> of artwork). They aren't scaled.
    svg.querySelectorAll("[data-move-with]").forEach((d) => {
        if (!d.hasAttribute("data-orig-transform")) {
            d.setAttribute("data-orig-transform", d.getAttribute("transform") || "");
        }
        const orig = d.getAttribute("data-orig-transform");
        const dy = recByFieldId.get(d.getAttribute("data-move-with"))?.dy || 0;
        const t = Math.abs(dy) > EPS ? `translate(0 ${round(dy)}) ${orig}` : orig;
        if (t.trim()) d.setAttribute("transform", t.trim());
        else d.removeAttribute("transform");
    });
    
        // Decorations tied to a line move up and down with it: <line data-move-with="eng_kallah" …>
    // (any element works: a rule, an ornament, a <g> of artwork). They aren't scaled.
    svg.querySelectorAll("[data-move-with]").forEach((d) => {
        if (!d.hasAttribute("data-orig-transform")) {
            d.setAttribute("data-orig-transform", d.getAttribute("transform") || "");
        }
        const orig = d.getAttribute("data-orig-transform");
        const dy = recByFieldId.get(d.getAttribute("data-move-with"))?.dy || 0;
        const t = Math.abs(dy) > EPS ? `translate(0 ${round(dy)}) ${orig}` : orig;
        if (t.trim()) d.setAttribute("transform", t.trim());
        else d.removeAttribute("transform");
    });
        // Decorations tied to a line move up and down with it: <line data-move-with="eng_kallah" …>
    // (any element works: a rule, an ornament, a <g> of artwork). They aren't scaled.
    svg.querySelectorAll("[data-move-with]").forEach((d) => {
        if (!d.hasAttribute("data-orig-transform")) {
            d.setAttribute("data-orig-transform", d.getAttribute("transform") || "");
        }
        const orig = d.getAttribute("data-orig-transform");
        const dy = recByFieldId.get(d.getAttribute("data-move-with"))?.dy || 0;
        const t = Math.abs(dy) > EPS ? `translate(0 ${round(dy)}) ${orig}` : orig;
        if (t.trim()) d.setAttribute("transform", t.trim());
        else d.removeAttribute("transform");
    });

    if (Math.abs(layout.k - 1) > EPS) svg.dataset.flowScale = String(round(layout.k));
    else delete svg.dataset.flowScale;

    return { pageIndex, k: layout.k };
}

// Call after applyWording(). Safe to call repeatedly (idempotent).

export function reflowPages(pages, fields, extraLines = [], styles = {}) {
    return pages.map(({ element }, i) => reflowPage(element, i, fields, extraLines, styles));
}

export function addLineTo(model, refId, position) {
    const entry = createExtraLine(model.extraLines, refId, position);
    model.extraLines = [...model.extraLines, entry];
    const copied = copyLineStyle(model.styles[refId]);
    if (copied) model.styles[entry.id] = copied;
    return entry;
}

export function removeLineFrom(model, id) {
    model.extraLines = removeExtraLine(model.extraLines, id);

    delete model.wording[id];

    delete model.styles[id];
}

export function hideTemplateLine(model, id) {
    if (!model.removedFields.includes(id)) model.removedFields = [...model.removedFields, id];
}

export function restoreTemplateLine(model, id) {
    model.removedFields = model.removedFields.filter((x) => x !== id);
}