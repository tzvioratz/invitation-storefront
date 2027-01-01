//field-discovery.js
import { applyCase, isCapitalizedLine } from "./text-case.js";

const SVG_NS = "http://www.w3.org/2000/svg";

export function discoverFields(pageElements) {
    const registry = new Map();

    pageElements.forEach(({ page, element }, index) => {
        element.querySelectorAll("[data-field]").forEach(node => {
            const id = node.getAttribute("data-field");
            if (!id || !/^[A-Za-z0-9_-]{1,80}$/.test(id)) return;

            const existing = registry.get(id);
            if (existing) {
                existing.occurrences.push({ pageIndex: index, node });
                return;
            }

            registry.set(id, {
                id,
                label: node.getAttribute("data-label") || humanize(id),
                defaultValue: readDefaultValue(node),
                required: node.getAttribute("data-required") === "true",
                placeholder: node.getAttribute("data-placeholder") || "",
                maxLength: Number(node.getAttribute("data-maxlength")) || 500,
                multiline: node.getAttribute("data-multiline") === "true",
                advanced: node.getAttribute("data-advanced") !== "false",
                hiddenFromEditor: node.getAttribute("data-editor-hidden") === "true" || node.hasAttribute('data-autofill'),
                styleDefaults: readStyleDefaults(node),
                pageIndex: index,
                pageLabel: page.label,
                occurrences: [{ pageIndex: index, node }]
            });
        });
    });

    return [...registry.values()];
}

function humanize(s) {
    return s.replace(/[_-]/g, " ")
        .replace(/([a-z])([A-Z])/g, "$1 $2")
        .replace(/\b\w/g, c => c.toUpperCase());
}
// Multiline <text> blocks: join tspans with newlines instead of nothing.
function readDefaultValue(node) {
    if (
        node.namespaceURI === SVG_NS &&
        node.localName === "text" &&
        node.getAttribute("data-multiline") === "true"
    ) {
        const lines = [...node.children]
            .filter(c => c.localName === "tspan")
            .map(c => c.textContent);

        if (lines.length) return lines.join("\n");
    }
    return node.textContent || "";
}

// Read the template's own color/font/size by walking up the ancestors.
// (Elements are detached at this point, so computed styles aren't available.)
function readStyleDefaults(node) {
    const isSvg = node.namespaceURI === SVG_NS;
    const find = (attr, cssProp) => {
        for (let el = node; el && el.nodeType === 1; el = el.parentNode) {
            const inline = el.style?.getPropertyValue(cssProp);
            if (inline) return inline;
            const v = el.getAttribute(attr);
            if (v) return v;
        }
        return "";
    };
    return {
        color: find(isSvg ? "fill" : "color", isSvg ? "fill" : "color"),
        fontFamily: find("font-family", "font-family"),
        fontSize: parseFloat(find("font-size", "font-size")) || ""
    };
}

const lineSteps = new WeakMap();

// Reads the template's own line spacing once, before the tspans are rebuilt.
// Handles both dy="17" and absolute y="560" / y="577" styles.
export function getLineStep(node) {
    if (lineSteps.has(node)) return lineSteps.get(node);

    const tspans = [...node.children].filter(c => c.localName === "tspan");
    let step = "1.2em"; // fallback if the template gives no spacing

    if (tspans.length > 1) {
        const dy = tspans[1].getAttribute("dy");
        const y0 = parseFloat(tspans[0].getAttribute("y"));
        const y1 = parseFloat(tspans[1].getAttribute("y"));

        if (dy) step = dy;
        else if (!isNaN(y0) && !isNaN(y1)) step = String(y1 - y0);
    }

    lineSteps.set(node, step);
    return step;
}

export function setFieldValue(node, value) {
    const safe = String(value ?? "");

    if (node.namespaceURI !== SVG_NS) {
        node.textContent = safe;
        return;
    }

    // Inline field inside a larger <text> line: just replace the text.
    if (node.localName === "tspan") {
        node.textContent = safe.replace(/\n/g, " ");
        return;
    }

    // Whole <text> element: supports multi-line values.
    const step = getLineStep(node); // must run before the children are removed

    while (node.firstChild) node.removeChild(node.firstChild);

    const x = node.getAttribute("x");
    safe.split(/\n/).forEach((line, i) => {
        const t = document.createElementNS(SVG_NS, "tspan");
        if (x !== null) t.setAttribute("x", x);
        if (i) t.setAttribute("dy", step);
        t.textContent = line;
        node.appendChild(t);
    });
}

// ---- Per-field style overrides ----------------------------------------
// styles shape: { fieldId: { color, fontFamily, fontSize } }

const originalInline = new WeakMap();

// Sets or clears one inline CSS property, restoring any inline value the
// template had originally instead of wiping it.
function setProp(node, prop, value) {
    let saved = originalInline.get(node);
    if (!saved) originalInline.set(node, (saved = {}));

    if (!(prop in saved)) {
        if (!value) return;
        saved[prop] = node.style.getPropertyValue(prop);
    }

    if (value) node.style.setProperty(prop, value);
    else if (saved[prop]) node.style.setProperty(prop, saved[prop]);
    else node.style.removeProperty(prop);
}

export function setFieldStyle(node, style = {}) {
    const isSvg = node.namespaceURI === SVG_NS;

    setProp(node, isSvg ? "fill" : "color", style.color || "");
    setProp(node, "font-family",
        style.fontFamily ? `"${style.fontFamily}", serif` : "");
    // In SVG, px means user units, same as the font-size="36" attribute.
    setProp(node, "font-size",
        style.fontSize ? `${style.fontSize}px` : "");
}

// A line used on several pages can have a style for one page only, saved under
// "<fieldId>__p<pageIndex>" (e.g. names__p1 = the names on page 2). It is laid over the
// line's own style on that page. Set by the Fonts menu's per-page Size and Spacing.
export const pageStyleKey = (fieldId, pageIndex) => `${fieldId}__p${pageIndex}`;

export function styleFor(styles, fieldId, pageIndex) {
    const base = styles?.[fieldId];
    const page = styles?.[pageStyleKey(fieldId, pageIndex)];
    return page ? { ...(base || {}), ...page } : base;
}

// Removes page-only values of a line (used when they're set for every page in Advanced).
export function clearPageProps(styles, fieldId, props) {
    const prefix = `${fieldId}__p`;
    Object.keys(styles).forEach((key) => {
        if (!key.startsWith(prefix) || !/^\d+$/.test(key.slice(prefix.length))) return;
        props.forEach((prop) => delete styles[key][prop]);
        if (!Object.keys(styles[key]).length) delete styles[key];
    });
}

export const clearPageSizes = (styles, fieldId) => clearPageProps(styles, fieldId, ["fontSize"]);

export function applyWording(fields, values, styles = {}) {
    fields.forEach(f => {
        const isName = isCapitalizedLine(f);
        f.occurrences.forEach(o => {
            const style = styleFor(styles, f.id, o.pageIndex);
            // The line's own case, else names start each word with a capital.
            const mode = style?.textCase || (isName ? "name" : "");
            setFieldValue(o.node, applyCase(values[f.id] ?? f.defaultValue ?? "", mode));
            setFieldStyle(o.node, style);
        });
    });
}

export function sanitizeFieldStyles(raw) {

    const out = {};

    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return out;



    for (const [id, s] of Object.entries(raw)) {

        if (!/^[A-Za-z0-9_-]{1,80}$/.test(id) || !s || typeof s !== "object") continue;

        const clean = {};



        if (typeof s.color === "string" && /^#[0-9a-f]{3}([0-9a-f]{3})?$/i.test(s.color))

            clean.color = s.color;

        if (typeof s.fontFamily === "string" && /^[\p{L}\p{N} _-]{1,60}$/u.test(s.fontFamily))

            clean.fontFamily = s.fontFamily;

        const size = Number(s.fontSize);

        if (size >= 6 && size <= 200) clean.fontSize = size;

        // Spacing adjustments in em (see text-spacing.js). 0 is kept: "normal for this line".

        for (const key of ["letterSpacing", "wordSpacing"]) {

            const v = s[key];

            if (v === "" || v == null) continue;

            const n = Number(v);

            if (Number.isFinite(n) && n >= -0.5 && n <= 2) clean[key] = Math.round(n * 1000) / 1000;

        }

        // Extra room above / below the line, in page units (see line-manager.js).

        for (const key of ["spaceBefore", "spaceAfter"]) {

            const v = s[key];

            if (v === "" || v == null) continue;

            const n = Number(v);

            if (Number.isFinite(n) && n && n >= -50 && n <= 200) clean[key] = Math.round(n * 10) / 10;

        }
        
        // The line moved left / right, up / down, in page units (Advanced → Room, see line-manager.js).

        for (const key of ["offsetX", "offsetY"]) {

            const n = Number(s[key]);

            if (Number.isFinite(n) && n && Math.abs(n) <= 2000) clean[key] = Math.round(n * 10) / 10;

        }

        if (["upper", "lower", "title"].includes(s.textCase)) clean.textCase = s.textCase;

        // This line starts a new piece of a split line (line-manager.js applySplits).

        if (s.splitBefore === true) clean.splitBefore = true;

        // Pieces split off inside this line, at these word numbers.

        if (Array.isArray(s.splitAt)) {

            const at = [...new Set(s.splitAt.map(Number).filter((n) => Number.isInteger(n) && n > 0 && n <= 500))]
                .sort((a, b) => a - b).slice(0, 30);

            if (at.length) clean.splitAt = at;

        }




        if (Object.keys(clean).length) out[id] = clean;

    }

    return out;

}

export function getHiddenFieldGroups(fields) {
    const groups = [];
    let currentGroup = [];
    let currentPage = null;

    fields.forEach(field => {
        const pageIndex = field.occurrences[0]?.pageIndex ?? 0;

        if (currentGroup.length && pageIndex !== currentPage) {
            groups.push(currentGroup);
            currentGroup = [];
        }

        if (field.hiddenFromEditor) {
            currentGroup.push(field);
            currentPage = pageIndex;
        } else {
            if (currentGroup.length) {
                groups.push(currentGroup);
                currentGroup = [];
            }
            currentPage = pageIndex;
        }
    });

    if (currentGroup.length) groups.push(currentGroup);
    return groups;
}

