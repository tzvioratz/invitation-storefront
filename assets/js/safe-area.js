// safe-area.js
// The printable area: ¼" (by default) in from every edge of the card.
//   - safeRect(): where it is on a page, used by the monogram (monogram.js) and by the print
//     page's fixes (fit-design.js).
//   - watchSafeArea(): shows a dashed guide over the large preview while something (the
//     monogram) is past it. The guide is an HTML overlay, never part of the SVG.
//   - textOverflowIn(): which lines on a page cross it, and how much smaller each would need
//     to be. Only reports: the editor offers fixes (line-fit.js) and saves what's chosen.
// Wording is never changed here: line-manager.js keeps lines fitting as it always has.
// (fitSafeArea() below is no longer called anywhere.)
//
// Margin and bleed can be set in config.js:  safeArea: { marginIn: 0.25, bleedIn: 0 }

import { CONFIG } from "./config.js";

const DEFAULTS = {
    marginIn: 0.25,   // printable-area margin, from the trim edge
    bleedIn: 0,       // if a template's artwork runs past the trim, how much per side
    ignore: "[data-safe-ignore], [data-line-removed], #monogram-layer, #monogram-ui"
};
const settings = () => ({ ...DEFAULTS, ...(CONFIG.safeArea || {}) });

const UNIT_IN = { in: 1, mm: 1 / 25.4, cm: 1 / 2.54, pt: 1 / 72, pc: 1 / 6 };
const EPS = 0.01;

// ---------------------------------------------------------------------------
// The printable area of one page
// ---------------------------------------------------------------------------

// { x0, y0, x1, y1 } in the SVG's viewBox units, or null if its size in inches isn't known.
// Size comes from the SVG's width (width="5.5in"), or a data-width-in="5.5" attribute.
export function safeRect(svg) {
    const vb = svg?.viewBox?.baseVal;
    if (!vb || !vb.width || !vb.height) return null;
    const o = settings();
    const upi = unitsPerInch(svg, vb.width);
    if (!upi) {
        warnOnce(svg);
        return null;
    }
    const m = (o.bleedIn + o.marginIn) * upi;
    return { x0: vb.x + m, y0: vb.y + m, x1: vb.x + vb.width - m, y1: vb.y + vb.height - m };
}

// SVG units per inch of a page, or null if its size in inches isn't known.
export function unitsPerInchOf(svg) {
    const vb = svg?.viewBox?.baseVal;
    return vb && vb.width ? unitsPerInch(svg, vb.width) : null;
}

function unitsPerInch(svg, vbWidth) {
    const m = /^\s*([\d.]+)\s*(in|mm|cm|pt|pc)\s*$/.exec(svg.getAttribute("width") || "");
    if (m) return vbWidth / (parseFloat(m[1]) * UNIT_IN[m[2]]);
    const attr = parseFloat(svg.getAttribute("data-width-in"));
    return attr ? vbWidth / attr : null;
}

const warned = new Set();
function warnOnce(svg) {
    const key = svg.getAttribute("data-page-file") || svg.getAttribute("viewBox") || "?";
    if (warned.has(key)) return;
    warned.add(key);
    console.warn(`Printable area: ${key} has no size in inches, so it isn't checked. ` +
        `Give its <svg> a width in inches (width="5.5in") or data-width-in="5.5".`);
}

// ---------------------------------------------------------------------------
// Fitting
// ---------------------------------------------------------------------------

// Puts back the design's own sizes and positions everywhere under root.
// centerAnchoredText calls this first, so it centres the names at their real size.
export function clearSafeArea(root) {
    if (root.dataset?.safeOrig) restore(root);
    root.querySelectorAll?.("[data-safe-orig]").forEach(restore);
}

// Fits the wording of every page SVG under root (or root itself) into its printable area.
// Returns how many lines were changed. Pages that aren't on screen are skipped.
export function fitSafeArea(root) {
    const svgs = root.tagName?.toLowerCase() === "svg" ? [root] : topSvgs(root);
    let changed = 0;
    for (const svg of svgs) changed += enforceSafeArea(svg);
    return changed;
}

function enforceSafeArea(svg) {
    if (!svg.isConnected || !svg.getScreenCTM()) return 0;
    const safe = safeRect(svg);
    if (!safe) return 0;
    const { ignore } = settings();
    let changed = 0;
    for (const text of svg.querySelectorAll("text")) {
        if (ignore && text.closest(ignore)) continue;
        restore(text);   // always start from the design's own size, so changes never pile up
        if (fitText(text, svg, safe)) changed++;
    }
    return changed;
}

// Lines on a page that cross the printable area. Nothing is changed.
// prepare(root): optional, run on the laid-out page first (e.g. centerAnchoredText, so names
// sit where they print). -> [{ text, sides: ["left", …], fieldIds, shrink }], shrink = how much
// smaller the line must be to fit (null if a smaller font can't fix it: past the top/bottom).
export function textOverflowIn(svg, prepare) {
    if (!svg) return [];
    return withLayout(svg, () => {
        if (prepare) prepare(svg.parentElement || svg);
        const safe = safeRect(svg);
        if (!safe) return [];
        const { ignore } = settings();
        const out = [];
        for (const text of svg.querySelectorAll("text")) {
            if ((ignore && text.closest(ignore)) || !text.textContent.trim()) continue;
            // Where the letters' ink is, not the line's box: a script font's box has empty room
            // above and below, and a tilted box's empty corners stick out past the letters.
            const b = inkBox(text, svg)?.root || rootBox(text, svg);
            if (!b) continue;
            const sides = [];
            if (b.y0 < safe.y0 - EPS) sides.push("top");
            if (b.y1 > safe.y1 + EPS) sides.push("bottom");
            if (b.x0 < safe.x0 - EPS) sides.push("left");
            if (b.x1 > safe.x1 + EPS) sides.push("right");
            if (!sides.length) continue;
            const fieldIds = [text, ...text.querySelectorAll("[data-field]")]
                .filter((n) => n.hasAttribute("data-field") && !n.closest("[data-line-removed]"))
                .map((n) => n.getAttribute("data-field"));
            out.push({ text, sides, fieldIds, shrink: shrinkFor(text, svg, safe) });
        }
        return out;
    }) || [];
}

// How much smaller a line must be to fit between the margins along its own direction (it
// shrinks around its anchor, so a centred line stays centred). null if that can't fix it.
function shrinkFor(text, svg, safe) {
    const M = toRoot(text, svg);
    if (!M) return null;
    let bb = inkBox(text, svg)?.local;   // the letters, in the line's own units
    if (!bb) { try { bb = text.getBBox(); } catch { return null; } }
    if (!bb.width) return null;
    // The printable area in the line's own units (handles rotated lines).
    const inv = M.inverse();
    const pts = [[safe.x0, safe.y0], [safe.x1, safe.y0], [safe.x0, safe.y1], [safe.x1, safe.y1]]
        .map(([x, y]) => new DOMPoint(x, y).matrixTransform(inv));
    const ls = {
        x0: Math.min(...pts.map((p) => p.x)), x1: Math.max(...pts.map((p) => p.x)),
        y0: Math.min(...pts.map((p) => p.y)), y1: Math.max(...pts.map((p) => p.y))
    };
    if (bb.y < ls.y0 - EPS || bb.y + bb.height > ls.y1 + EPS) return null;
    const cs = getComputedStyle(text);
    const rtl = cs.direction === "rtl";
    const side = cs.textAnchor === "middle" ? "middle" : (cs.textAnchor === "end") !== rtl ? "right" : "left";
    const x0 = bb.x, x1 = bb.x + bb.width;
    let room;
    if (side === "middle") { const c = (x0 + x1) / 2; room = 2 * Math.min(c - ls.x0, ls.x1 - c); }
    else if (side === "left") room = ls.x1 - Math.max(x0, ls.x0);
    else room = Math.min(x1, ls.x1) - ls.x0;
    if (!(room > 0)) return null;
    const s = Math.floor(Math.min(1, room / bb.width) * 0.99 * 100) / 100;   // a little to spare
    return s < 1 ? s : null;
}

// Measuring needs the SVG laid out: a detached one is put off-screen for the moment.
// null if it's on the page but hidden (nothing to measure).
function withLayout(svg, fn) {
    if (svg.isConnected) return svg.getClientRects().length ? fn() : null;
    const host = document.createElement("div");
    host.style.cssText = "position:fixed;left:-100000px;top:0;width:1000px;height:1000px;visibility:hidden;pointer-events:none";
    const parent = svg.parentNode, next = svg.nextSibling;
    host.append(svg);
    document.body.append(host);
    try {
        return fn();
    } finally {
        if (parent) parent.insertBefore(svg, next); else svg.remove();
        host.remove();
    }
}

export function topSvgs(root) {
    return [...(root.querySelectorAll?.("svg") || [])].filter((s) => !s.parentElement?.closest("svg"));
}

function fitText(text, root, safe) {
    let changed = false;
    const sw = safe.x1 - safe.x0, sh = safe.y1 - safe.y0;

    // Shrink around the line's anchor, so centred lines stay centred.
    for (let i = 0; i < 4; i++) {
        const b = rootBox(text, root);
        if (!b || inside(b, safe)) return changed;
        const w = b.x1 - b.x0, h = b.y1 - b.y0;
        const cs = getComputedStyle(text);
        const rtl = cs.direction === "rtl";
        const side = cs.textAnchor === "middle" ? "middle" : (cs.textAnchor === "end") !== rtl ? "right" : "left";

        let room;
        if (side === "middle") {
            const cx = (b.x0 + b.x1) / 2;
            room = 2 * Math.min(cx - safe.x0, safe.x1 - cx);
        } else if (side === "left") {
            room = safe.x1 - Math.max(b.x0, safe.x0);
        } else {
            room = Math.min(b.x1, safe.x1) - safe.x0;
        }
        if (room <= 0) room = sw;   // anchored outside the area: shrink to fit, then move it in

        const s = Math.min(1, room / w, sh / h) * 0.995;
        if (s >= 0.995) break;   // the size is fine; only the position is off
        remember(text);
        scaleText(text, s);
        changed = true;
    }

    // Whatever is still over the line is a matter of position: move it in.
    const b = rootBox(text, root);
    if (b && !inside(b, safe)) {
        const dx = b.x0 < safe.x0 ? safe.x0 - b.x0 : b.x1 > safe.x1 ? safe.x1 - b.x1 : 0;
        const dy = b.y0 < safe.y0 ? safe.y0 - b.y0 : b.y1 > safe.y1 ? safe.y1 - b.y1 : 0;
        if (dx || dy) {
            remember(text);
            moveInRoot(text, root, dx, dy);
            changed = true;
        }
    }
    return changed;
}

function scaleText(text, s) {
    const nodes = [text, ...text.querySelectorAll("tspan, textPath")];
    // Read every size first: setting the parent changes what the children inherit.
    const sizes = nodes.map((n) => parseFloat(getComputedStyle(n).fontSize) || 0);
    const spacing = nodes.map((n) => parseFloat(getComputedStyle(n).letterSpacing) || 0);
    nodes.forEach((n, i) => {
        if (sizes[i]) n.style.fontSize = sizes[i] * s + "px";
        if (spacing[i]) n.style.letterSpacing = spacing[i] * s + "px";
    });
}

// ---------------------------------------------------------------------------
// Geometry
// ---------------------------------------------------------------------------

// Element's own units -> the page SVG's (viewBox) units, from the SVG's own transforms (each
// group's transform="…", nested <svg> placement). Never from on-screen positions: those depend on
// the browser and on CSS scaling around the page (the print sheets scale every card), and
// Firefox reports them differently for rotated groups inside scaled cards.
function toRoot(el, root) {
    if (el === root) return new DOMMatrix();
    let m = new DOMMatrix();
    for (let n = el; n !== root; n = n.parentNode) {
        if (!n || n.nodeType !== 1 || !root.contains(n)) return null;
        const t = n.transform?.baseVal?.consolidate?.();
        if (t) m = DOMMatrix.fromMatrix(t.matrix).multiply(m);
        if (n.localName === "svg") m = nestedSvgMatrix(n).multiply(m);
    }
    return m;
}

// A nested <svg>: its x/y, and its viewBox fitted into its width/height (xMidYMid meet).
function nestedSvgMatrix(svg) {
    const x = svg.x?.baseVal?.value || 0, y = svg.y?.baseVal?.value || 0;
    const w = svg.width?.baseVal?.value, h = svg.height?.baseVal?.value;
    const vb = svg.viewBox?.baseVal;
    let m = new DOMMatrix().translate(x, y);
    if (vb && vb.width && vb.height && w && h) {
        const k = Math.min(w / vb.width, h / vb.height);
        m = m.translate((w - vb.width * k) / 2, (h - vb.height * k) / 2).scale(k).translate(-vb.x, -vb.y);
    }
    return m;
}

function rootBox(el, root) {
    let bb;
    try { bb = el.getBBox(); } catch { return null; }
    if (!bb.width && !bb.height) return null;
    const m = toRoot(el, root);
    if (!m) return null;
    const pts = [[bb.x, bb.y], [bb.x + bb.width, bb.y], [bb.x, bb.y + bb.height], [bb.x + bb.width, bb.y + bb.height]]
        .map(([x, y]) => new DOMPoint(x, y).matrixTransform(m));
    const xs = pts.map((p) => p.x), ys = pts.map((p) => p.y);
    return { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) };
}

// Where a line's letters actually are (the page must be laid out): each character's cell
// left-to-right, and its font's real ink above and below the baseline (measured on a canvas
// in the same font), not the font's full line box. Each character is turned with the line, so
// a tilted or curved line isn't inflated by a big rotated box.
// -> { root: box in page units, local: { x, y, width, height } in the line's own units },
//    or null if it can't be measured (then the line's box is used).
let inkCanvas = null;
function inkBox(text, svg) {
    const M = toRoot(text, svg);
    if (!M || typeof text.getNumberOfChars !== "function") return null;
    inkCanvas ||= document.createElement("canvas").getContext("2d");
    const ctx = inkCanvas;
    // Elements holding the characters: those with text of their own and no elements inside.
    const leaves = [text, ...text.querySelectorAll("tspan, textPath")].filter((el) =>
        !el.closest("[data-line-removed]") && ![...el.children].some((c) => /^(tspan|textPath|a)$/i.test(c.localName)) &&
        el.textContent.trim());
    if (!leaves.length) return null;
    const local = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity };
    const root = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity };
    const add = (x, y) => {
        local.x0 = Math.min(local.x0, x); local.x1 = Math.max(local.x1, x);
        local.y0 = Math.min(local.y0, y); local.y1 = Math.max(local.y1, y);
        const p = new DOMPoint(x, y).matrixTransform(M);
        root.x0 = Math.min(root.x0, p.x); root.x1 = Math.max(root.x1, p.x);
        root.y0 = Math.min(root.y0, p.y); root.y1 = Math.max(root.y1, p.y);
    };
    try {
        for (const el of leaves) {
            const cs = getComputedStyle(el);
            if (cs.display === "none" || cs.visibility === "hidden") continue;
            ctx.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
            const words = el.textContent.replace(/\s+/g, " ").trim();
            const m = ctx.measureText(words);
            const asc = m.actualBoundingBoxAscent, desc = m.actualBoundingBoxDescent;
            if (!Number.isFinite(asc) || !Number.isFinite(desc)) return null;
            // Swashes that reach past the first or last letter's cell.
            const overL = Math.max(0, m.actualBoundingBoxLeft || 0);
            const overR = Math.max(0, (m.actualBoundingBoxRight || 0) - m.width);
            const n = el.getNumberOfChars();
            for (let i = 0; i < n; i++) {
                const ext = el.getExtentOfChar(i);
                if (!ext.width) continue;
                const base = el.getStartPositionOfChar(i);
                const rot = (el.getRotationOfChar(i) || 0) * Math.PI / 180;
                const x0 = ext.x - (i === 0 ? overL : 0), x1 = ext.x + ext.width + (i === n - 1 ? overR : 0);
                const y0 = base.y - asc, y1 = base.y + desc;
                [[x0, y0], [x1, y0], [x0, y1], [x1, y1]].forEach(([x, y]) => {
                    if (!rot) return add(x, y);
                    const dx = x - base.x, dy = y - base.y;   // a character turned on a path
                    add(base.x + dx * Math.cos(rot) - dy * Math.sin(rot), base.y + dx * Math.sin(rot) + dy * Math.cos(rot));
                });
            }
        }
    } catch {
        return null;   // a character the browser can't place: use the line's box
    }
    if (!Number.isFinite(root.x0)) return null;
    return {
        root,
        local: { x: local.x0, y: local.y0, width: local.x1 - local.x0, height: local.y1 - local.y0 }
    };
}

// An element's box in its page SVG's units (the page must be laid out). null if not drawn.
export function boxInSvg(el, svg) {
    return rootBox(el, svg);
}

function inside(b, s) {
    return b.x0 >= s.x0 - EPS && b.y0 >= s.y0 - EPS && b.x1 <= s.x1 + EPS && b.y1 <= s.y1 + EPS;
}

// Moves the element by (dx, dy) page units, on top of any transform it already has (a reflow move).
function moveInRoot(el, root, dx, dy) {
    const M = toRoot(el, root), P = toRoot(el.parentNode, root);
    if (!M || !P) return;
    const E = P.inverse().multiply(new DOMMatrix().translate(dx, dy)).multiply(M);
    el.setAttribute("transform", `matrix(${E.a} ${E.b} ${E.c} ${E.d} ${E.e} ${E.f})`);
}

// ---------------------------------------------------------------------------
// Undoing our own changes before refitting
// ---------------------------------------------------------------------------

function remember(el) {
    if (el.dataset.safeOrig) return;
    const nodes = [el, ...el.querySelectorAll("tspan, textPath")];
    el.dataset.safeOrig = JSON.stringify({
        t: el.getAttribute("transform"),
        s: nodes.map((n) => [n.style.fontSize, n.style.letterSpacing])
    });
}

function restore(el) {
    const raw = el.dataset.safeOrig;
    if (!raw) return;
    const o = JSON.parse(raw);
    if (o.t == null) el.removeAttribute("transform");
    else el.setAttribute("transform", o.t);
    [el, ...el.querySelectorAll("tspan, textPath")].forEach((n, i) => {
        if (!o.s[i]) return;
        n.style.fontSize = o.s[i][0];
        n.style.letterSpacing = o.s[i][1];
    });
    delete el.dataset.safeOrig;
}

// ---------------------------------------------------------------------------
// Previews: refit them when they change, and show the guide when something is over the margin
// ---------------------------------------------------------------------------

// watchSafeArea({
//   containers,        // elements holding preview SVGs (e.g. #largePreview, #pageThumbs)
//   guideContainers,   // where the dashed guide may show (default: the first container)
//   fit,               // (root) => void, e.g. centerAnchoredText; false = guide only, no fitting
//   guide,             // "auto" (default): only while needsGuide(svg) is true; "always"; "off"
//   needsGuide,        // (svg) => truthy when something is past the margin (e.g. monogramOverflowIn)
//   guideMessage       // optional note shown on the guide while it's visible: text, or (svg) => text
// }) -> { refresh, stop }
// Dispatches "safearea:fit" on document with { adjusted } (lines made smaller or moved).
export function watchSafeArea(options = {}) {
    const containers = (options.containers || []).filter(Boolean);
    const guideContainers = (options.guideContainers || containers.slice(0, 1)).filter(Boolean);
    const fit = options.fit === undefined ? fitSafeArea : options.fit;
    const mode = options.guide || "auto";
    const needsGuide = options.needsGuide || (() => false);
    const message = options.guideMessage || "";
    // Changes in here don't affect the wording (dragging the monogram): no refit, but the
    // guide is checked again.
    const quiet = "#monogram-layer, #monogram-ui";
    const guides = new Map();   // svg -> { div, safe }
    let queued = false, guideQueued = false, recheck = false;

    const observer = new MutationObserver((records) => {
        let full = false, monogram = false;
        for (const r of records) {
            const t = r.target.nodeType === 1 ? r.target : r.target.parentElement;
            if (t?.closest?.(quiet)) monogram = true; else full = true;
        }
        if (full) schedule();
        else if (monogram) scheduleGuides(true);
    });
    const watchOpts = {
        childList: true, subtree: true, characterData: true,
        attributes: true, attributeFilter: ["style", "class", "font-family", "font-size", "transform", "x", "y", "dy", "width", "height", "href", "visibility"]
    };
    containers.forEach((c) => observer.observe(c, watchOpts));
    const onFonts = () => schedule();               // a new font changes text widths
    const onInk = () => scheduleGuides(true);       // a monogram file finished measuring
    const onMove = () => scheduleGuides(false);
    document.fonts?.addEventListener?.("loadingdone", onFonts);
    document.addEventListener("monogram:ink", onInk);
    addEventListener("resize", onMove, { passive: true });
    addEventListener("scroll", onMove, { capture: true, passive: true });
    schedule();

    function schedule() {
        if (queued) return;
        queued = true;
        requestAnimationFrame(run);
    }

    function run() {
        queued = false;
        if (fit) containers.forEach((c) => fit(c));
        updateGuides();
        observer.takeRecords();   // drop the changes we just made ourselves
        const adjusted = guideContainers.reduce((n, c) => n + c.querySelectorAll("[data-safe-orig]").length, 0);
        document.dispatchEvent(new CustomEvent("safearea:fit", { detail: { adjusted } }));
    }

    function scheduleGuides(again) {
        recheck = recheck || again;
        if (guideQueued) return;
        guideQueued = true;
        requestAnimationFrame(() => {
            guideQueued = false;
            if (recheck) updateGuides(); else placeGuides();
            recheck = false;
        });
    }

    // Which previews show the guide right now.
    function updateGuides() {
        const seen = new Set();
        if (mode !== "off") {
            for (const c of guideContainers) {
                for (const svg of topSvgs(c)) {
                    if (!svg.getClientRects().length) continue;
                    if (mode === "auto" && !needsGuide(svg)) continue;
                    const safe = safeRect(svg);
                    if (!safe) continue;
                    seen.add(svg);
                    const g = guides.get(svg) || { div: makeGuide() };
                    g.safe = safe;
                    guides.set(svg, g);
                    const text = typeof message === "function" ? message(svg) : message;
                    const note = g.div.firstElementChild;
                    note.textContent = text || "";
                    note.hidden = !text;
                }
            }
        }
        for (const [svg, g] of guides) {
            if (!seen.has(svg)) { g.div.remove(); guides.delete(svg); }
        }
        placeGuides();
    }

    function placeGuides() {
        for (const [svg, { div, safe }] of guides) {
            const m = svg.getScreenCTM();
            const box = svg.getBoundingClientRect();
            if (!m || !box.width || !box.height) { div.hidden = true; continue; }
            const pts = [[safe.x0, safe.y0], [safe.x1, safe.y0], [safe.x0, safe.y1], [safe.x1, safe.y1]]
                .map(([x, y]) => new DOMPoint(x, y).matrixTransform(m));
            const xs = pts.map((p) => p.x), ys = pts.map((p) => p.y);
            Object.assign(div.style, {
                left: Math.min(...xs) + "px",
                top: Math.min(...ys) + "px",
                width: Math.max(...xs) - Math.min(...xs) + "px",
                height: Math.max(...ys) - Math.min(...ys) + "px"
            });
            div.hidden = false;
        }
    }

    return {
        refresh: schedule,
        stop() {
            observer.disconnect();
            document.fonts?.removeEventListener?.("loadingdone", onFonts);
            document.removeEventListener("monogram:ink", onInk);
            removeEventListener("resize", onMove);
            removeEventListener("scroll", onMove, { capture: true });
            guides.forEach((g) => g.div.remove());
            guides.clear();
        }
    };
}

function makeGuide() {
    const div = document.createElement("div");
    div.className = "safe-area-guide";
    div.style.cssText =
        "position:fixed;pointer-events:none;z-index:1;box-sizing:border-box;" +
        "border:1px dashed rgba(200,40,40,.7);border-radius:1px;";
    const note = document.createElement("span");   // its text is set on every update
    note.className = "safe-area-note";
    note.setAttribute("role", "status");
    note.hidden = true;
    note.style.cssText =
        "position:absolute;left:50%;bottom:6px;transform:translateX(-50%);width:max-content;max-width:92%;" +
        "box-sizing:border-box;padding:4px 8px;border-radius:4px;background:rgba(255,255,255,.95);" +
        "color:#9a2a2a;font:12px/1.35 system-ui,sans-serif;text-align:center;box-shadow:0 1px 3px rgba(0,0,0,.15);";
    div.append(note);
    document.body.append(div);
    return div;
}
