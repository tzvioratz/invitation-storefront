// color-palette.js
//
// Limits the colors a customer can use, based on the design option's name:
//   "Black"              -> black only: the template's colors all print black
//   "One Color"          -> one color for everything, black included (single ink, no black)
//   "Black + One Color"  -> black plus one color
//   "Two Colors"         -> two colors, no black (the template's black is one of the two)
//   "Black + Two Colors" -> black plus two colors (and so on)
//   anything else        -> no limit (free color picker)
// Numbers can be written as digits or words, "color" or "colour", "+" or "and"
// ("Black + 1 color", "2 colours", "Black and one color" all work). See colorMode().
//
// Each palette color starts as one of the template's main colors (black last), so a design
// opens looking like the template. Every template color is tied to a palette color: change
// the palette color and everything in that template color follows. Template colors beyond
// the allowed number (including black on "One/Two Colors") follow the palette color closest
// to them, so the card never uses more inks than the option allows.
//
// The customer's picks live in editor.palette and are remembered across design changes;
// resolvedPalette() gives the colors in use right now.
// All colors are stored as plain hex in fieldStyles, so orders and the print page
// work unchanged. Artwork and fixed text use the reserved keys from artwork-color.js.
//
// One-click recoloring: every color has an "Apply to…" button that asks
//   Full design (artwork + text) / Just the design (artwork) / Just the text / Just the names.
// Name lines are found by isNameField(): data-name="true|false" on the field, else its id/label.
// "Original colors" puts everything back to the template's colors.

import { ART_KEY, TEXT_KEY, MONO_KEY, SLOT_PREFIX, MAP_PREFIX, colorGroups } from "./artwork-color.js";

// Used only when the template has fewer colors of its own than the design option allows.
export const DEFAULT_PALETTE = ["#26384d", "#b08d57", "#788b78"];

export const BLACK = "#000000";

const isReserved = (key) => key === MONO_KEY || key.startsWith(SLOT_PREFIX) || key.startsWith(MAP_PREFIX);

const NUMBER_WORDS = { one: 1, single: 1, two: 2, three: 3, four: 4, five: 5 };

// What a design option allows: { black: true|false, colors: n }, or null for no limit.
export function colorMode(design) {
    const d = String(design || "").trim().toLowerCase()
        .replace(/\b(one|single|two|three|four|five)\b/g, (w) => String(NUMBER_WORDS[w]));
    if (d === "black" || d === "black only") return { black: true, colors: 0 };
    const m = d.match(/(\d+)\s*-?\s*colou?rs?\b/);
    if (!m) return null;
    return { black: /\bblack\b/.test(d), colors: Number(m[1]) };
}

// Number of colors allowed besides black, or null for no limit (kept for older callers).
export function colorLimit(design) {
    return colorMode(design)?.colors ?? null;
}

// The template's colors the palette starts from, most used first. Black only comes after
// all the other colors, and only when the option has no black of its own ("One Color",
// "Two Colors"): so "Two Colors" starts with the template's two main colors, and uses its
// black only if the template has just one other color.
function ownColors(editor, mode) {
    const groups = colorGroups(editor.rendered?.pages || [], true);
    const colored = groups.filter((g) => !g.black);
    return mode.black ? colored : [...colored, ...groups.filter((g) => g.black)];
}

function rgb(hex) {
    const n = parseInt(String(hex).slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

// Index of the color in `colors` closest to `hex` (by how they look, roughly).
function nearest(hex, colors) {
    const [r, g, b] = rgb(hex);
    let best = 0, bestD = Infinity;
    colors.forEach((c, i) => {
        const [r2, g2, b2] = rgb(c);
        const rm = (r + r2) / 2;   // "redmean" distance: close to how people see color differences
        const d = (2 + rm / 256) * (r - r2) ** 2 + 4 * (g - g2) ** 2 + (2 + (255 - rm) / 256) * (b - b2) ** 2;
        if (d < bestD) { bestD = d; best = i; }
    });
    return best;
}

// The colors the customer is working with for the current design option.
// editor.palette keeps what the customer picked (empty = "the template's own color"),
// and is never shortened, so switching to "Black" and back brings their colors back.
export function resolvedPalette(editor) {
    const mode = colorMode(editor.selection?.design);
    if (!mode) return null;
    const own = ownColors(editor, mode);
    const picked = editor.palette || [];
    return Array.from({ length: mode.colors }, (_, i) =>
        picked[i] || own[i]?.hex || DEFAULT_PALETTE[i % DEFAULT_PALETTE.length]);
}

// The palette a line may choose from: null = free picker, [] = no color choice.
export function activePalette(editor) {
    return resolvedPalette(editor);
}

// Is black available as its own color (the "Black" choice next to the palette)?
export function blackAllowed(editor) {
    const mode = colorMode(editor.selection?.design);
    return !mode || mode.black;
}

// Ties every template color to a palette color (see artwork-color.js).
function writeMaps(editor) {
    for (const key of Object.keys(editor.fieldStyles)) {
        if (isReserved(key)) delete editor.fieldStyles[key];
    }
    const mode = colorMode(editor.selection?.design);
    if (!mode) return;                                   // no limit: the template keeps its colors
    if (!mode.colors) {                                  // "Black": every template color turns black
        editor.fieldStyles[MONO_KEY] = { color: BLACK };
        return;
    }
    if (!editor.rendered) return;                        // template colors not known yet: change nothing

    // The template's main colors each get a palette color. Any other template color
    // (e.g. black text on a "Two Colors" card) follows the palette color whose starting
    // color is closest to it, so black text goes with the darker color and stays readable.
    // Chosen from the starting colors, so it doesn't jump around as the customer edits.
    const palette = resolvedPalette(editor);
    const own = ownColors(editor, mode);
    const starts = palette.map((_, i) => own[i]?.hex || DEFAULT_PALETTE[i % DEFAULT_PALETTE.length]);
    own.forEach((group, j) => {
        const to = palette[j < palette.length ? j : nearest(group.hex, starts)];
        group.hexes.forEach((hex) => {
            if (to.toLowerCase() !== hex) editor.fieldStyles[MAP_PREFIX + hex.slice(1)] = { color: to };
        });
    });
}

// Fits everything to the current design option. Call after the design (or palette) changes.
//  - colors that aren't allowed any more are put aside (and come back if they're allowed again)
//  - the template's own colors follow the palette (or turn black for "Black")
export function syncPalette(editor) {
    const palette = resolvedPalette(editor);
    if (!Array.isArray(editor.palette)) editor.palette = [];
    editor.setAsideColors ||= {};

    if (palette) {
        const allowed = new Set(palette.map((c) => c.toLowerCase()));
        if (blackAllowed(editor)) allowed.add(BLACK);

        // Put aside colors the design no longer allows.
        for (const [key, style] of Object.entries(editor.fieldStyles)) {
            if (isReserved(key) || !style?.color) continue;
            if (allowed.has(String(style.color).toLowerCase())) continue;
            editor.setAsideColors[key] = style.color;
            delete style.color;
            if (!Object.keys(style).length) delete editor.fieldStyles[key];
        }

        // Bring back put-aside colors that are allowed again.
        for (const [key, color] of Object.entries(editor.setAsideColors)) {
            if (!allowed.has(color.toLowerCase())) continue;
            if (!editor.fieldStyles[key]?.color) {
                editor.fieldStyles[key] = { ...(editor.fieldStyles[key] || {}), color };
            }
            delete editor.setAsideColors[key];
        }
    } else {
        // No limit: everything put aside is allowed again.
        for (const [key, color] of Object.entries(editor.setAsideColors)) {
            if (!editor.fieldStyles[key]?.color) {
                editor.fieldStyles[key] = { ...(editor.fieldStyles[key] || {}), color };
            }
        }
        editor.setAsideColors = {};
    }

    writeMaps(editor);
    return palette;
}

// Changes one palette color. Everything that used it moves with it: the template's parts
// in that color, and any line, artwork or text the customer gave that color.
export function setPaletteColor(editor, index, hex) {
    const old = String(resolvedPalette(editor)?.[index] || "").toLowerCase();
    if (!Array.isArray(editor.palette)) editor.palette = [];
    editor.palette[index] = hex;

    for (const [key, style] of Object.entries(editor.fieldStyles)) {
        if (!isReserved(key) && style?.color && String(style.color).toLowerCase() === old) style.color = hex;
    }
    writeMaps(editor);
}

// Is this editable line a name? Templates can say so with data-name="true" / "false"
// on the field; otherwise the field's id or label is checked (names, brideName, chosonName, שמות...).
const NAME_RE = /name|שם|שמות/i;
const NOT_NAME_RE = /venue|hall|place|location|address|street|city|event|shul|parsha|title/i;

export function isNameField(f) {
    const node = f.occurrences?.[0]?.node;
    const flag = node?.closest?.("[data-name]")?.getAttribute("data-name");
    if (flag === "true") return true;
    if (flag === "false") return false;
    if (node?.getAttribute?.("data-extra-line") === "true") return false; // added lines aren't names by default
    const text = `${f.id} ${f.label || ""}`;
    return NAME_RE.test(text) && !NOT_NAME_RE.test(text);
}

export function nameFields(editor) {
    const removed = editor.removedFields || [];
    return (editor.rendered?.fields || []).filter((f) => f.advanced && !removed.includes(f.id) && isNameField(f));
}

// Sets every editable line's color to hex, or back to the template's color when hex is "".
// onlyNames limits it to the name lines.
// Skips removed lines and lines the template marks data-advanced="false".
export function colorAllLines(editor, hex, onlyNames = false) {
    const removed = editor.removedFields || [];
    for (const f of editor.rendered?.fields || []) {
        if (!f.advanced || removed.includes(f.id)) continue;
        if (onlyNames && !isNameField(f)) continue;

        const style = { ...(editor.fieldStyles[f.id] || {}) };
        if (hex) style.color = hex;
        else delete style.color;

        if (Object.keys(style).length) editor.fieldStyles[f.id] = style;
        else delete editor.fieldStyles[f.id];
    }
}

function setReserved(editor, key, hex) {
    if (hex) editor.fieldStyles[key] = { color: hex };
    else delete editor.fieldStyles[key];
}

// scope: "all" (artwork + text), "art" (artwork only), "text" (all text only) or "names" (name lines only).
export function applyColor(editor, hex, scope) {
    if (scope === "names") {
        colorAllLines(editor, hex, true);
        return;
    }
    if (scope !== "art") {
        colorAllLines(editor, hex);
        setReserved(editor, TEXT_KEY, hex);
    }
    if (scope !== "text") setReserved(editor, ART_KEY, hex);
}

// Back to the template exactly as designed: applied colors, the customer's palette
// picks (so each color is the template's own again) and anything put aside.
export function resetColors(editor) {
    colorAllLines(editor, "");
    setReserved(editor, TEXT_KEY, "");
    setReserved(editor, ART_KEY, "");
    editor.palette = [];
    editor.setAsideColors = {};
    delete editor.pickedColor;
    syncPalette(editor);
}

const SCOPES = [
    ["all", "Full design", "Artwork and all the text"],
    ["art", "Just the design", "Artwork only. The text keeps its colors"],
    ["text", "Just the text", "All the text. The artwork keeps its colors"],
    ["names", "Just the names", "Only the name lines. Everything else keeps its colors"]
];

function linkButton(text, title, onClick) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "palette-all";
    b.textContent = text;
    b.title = title;
    b.addEventListener("click", onClick);
    return b;
}

// "Apply to…" button that asks where the color goes.
function applyButton(getColor, label, editor, onChange) {
    const wrap = document.createElement("div");
    wrap.className = "palette-apply";

    const menu = document.createElement("div");
    menu.className = "palette-apply-menu";
    menu.setAttribute("role", "menu");
    menu.hidden = true;

    const btn = linkButton("Apply to…", `Use ${label} on the full design, just the design, the text or the names`, () => {
        menu.hidden ? open() : close();
    });
    btn.setAttribute("aria-haspopup", "menu");
    btn.setAttribute("aria-expanded", "false");

    const outside = (e) => { if (!wrap.contains(e.target)) close(); };
    const onKey = (e) => { if (e.key === "Escape") { close(); btn.focus(); } };

    function open() {
        buildMenu();
        menu.hidden = false;
        btn.setAttribute("aria-expanded", "true");
        document.addEventListener("pointerdown", outside, true);
        document.addEventListener("keydown", onKey);
        menu.querySelector("button")?.focus();
    }
    function close() {
        menu.hidden = true;
        btn.setAttribute("aria-expanded", "false");
        document.removeEventListener("pointerdown", outside, true);
        document.removeEventListener("keydown", onKey);
    }

    function buildMenu() {
        menu.replaceChildren();
        const hasNames = nameFields(editor).length > 0;

        SCOPES.forEach(([scope, title, hint]) => {
            if (scope === "names" && !hasNames) return;

            const option = document.createElement("button");
            option.type = "button";
            option.className = "palette-apply-option";
            option.setAttribute("role", "menuitem");

            const name = document.createElement("span");
            name.textContent = title;
            const small = document.createElement("small");
            small.textContent = hint;
            option.append(name, small);

            option.addEventListener("click", () => {
                close();
                applyColor(editor, getColor(), scope);
                onChange(true);
            });
            menu.append(option);
        });
    }

    wrap.append(btn, menu);
    return wrap;
}

// rebuild: the function that made these controls, so the pickers show the reset colors.
function resetButton(editor, onChange, rebuild) {
    const button = linkButton("Original colors", "Put the colors back to the design's original colors", () => {
        resetColors(editor);
        const group = button.closest(".palette-group");
        if (group) group.replaceWith(rebuild(editor, onChange));
        onChange(true);
    });
    return button;
}

// The "Colors" group shown under a limited design option ("Black + 1 color" etc.).
// onChange(final): final=false while dragging in the color picker, true when done.
export function buildPaletteControls(editor, onChange) {
    const palette = resolvedPalette(editor) || [];
    const wrap = document.createElement("div");
    wrap.className = "option-price-group palette-group";

    const heading = document.createElement("div");
    heading.className = "palette-heading";
    heading.textContent = palette.length === 1 ? "Your color" : "Your colors";

    const note = document.createElement("p");
    note.className = "field-help";
    note.textContent =
        "Apply each color to the full design, just the design, just the text or just the names. Changing a color changes everything that uses it. Single lines can be set under \u201CAdvanced\u201D.";

    const row = document.createElement("div");
    row.className = "palette-colors";

    palette.forEach((color, i) => {
        const item = document.createElement("div");
        item.className = "palette-item";

        const label = document.createElement("label");
        label.className = "palette-color";

        const input = document.createElement("input");
        input.type = "color";
        input.value = color;
        input.setAttribute("aria-label", `Color ${i + 1}`);

        input.addEventListener("input", () => {
            setPaletteColor(editor, i, input.value);
            onChange(false);
        });
        input.addEventListener("change", () => onChange(true));

        label.append(input, `Color ${i + 1}`);
        item.append(label, applyButton(() => resolvedPalette(editor)[i], `color ${i + 1}`, editor, onChange));
        row.append(item);
    });

    // "Black + …" options include black, so it gets its own "Apply to…" too:
    // e.g. all the words black and only the names in the color.
    if (blackAllowed(editor)) {
        const blackItem = document.createElement("div");
        blackItem.className = "palette-item";
        const blackLabel = document.createElement("span");
        blackLabel.className = "palette-color";
        const blackSwatch = document.createElement("span");
        blackSwatch.className = "palette-swatch";
        blackSwatch.style.background = BLACK;
        blackLabel.append(blackSwatch, "Black");
        blackItem.append(blackLabel, applyButton(() => BLACK, "black", editor, onChange));
        row.append(blackItem);
    }

    wrap.append(heading, row, resetButton(editor, onChange, buildPaletteControls), note);
    return wrap;
}

// A color picker for designs with no color limit. Pick a color, then "Apply to…".
export function buildFreeColorControls(editor, onChange) {
    const wrap = document.createElement("div");
    wrap.className = "option-price-group palette-group";

    const heading = document.createElement("div");
    heading.className = "palette-heading";
    heading.textContent = "Color";

    const row = document.createElement("div");
    row.className = "palette-colors";

    const item = document.createElement("div");
    item.className = "palette-item";

    const label = document.createElement("label");
    label.className = "palette-color";

    const input = document.createElement("input");
    input.type = "color";
    input.value = editor.pickedColor || "#26384d";
    input.setAttribute("aria-label", "Color to apply");
    input.addEventListener("input", () => { editor.pickedColor = input.value; });

    label.append(input, "Pick a color");
    item.append(label, applyButton(() => input.value, "this color", editor, onChange));
    row.append(item);

    const note = document.createElement("p");
    note.className = "field-help";
    note.textContent = "Apply it to the full design, just the design, just the text or just the names. You can still change a single line under \u201CAdvanced\u201D.";

    wrap.append(heading, row, resetButton(editor, onChange, buildFreeColorControls), note);
    return wrap;
}
// Rebuilds the customer's palette picks from saved fieldStyles (used by the print page,
// which has no editor.palette). Returns [] when the design option has no color limit.
export function paletteFromStyles(editor) {
    const mode = colorMode(editor.selection?.design);
    if (!mode?.colors || !editor.rendered) return [];
    const styles = editor.fieldStyles || {};
    const own = ownColors(editor, mode);
    return Array.from({ length: mode.colors }, (_, i) => {
        const mapped = own[i]?.hexes.map((h) => styles[MAP_PREFIX + h.slice(1)]?.color).find(Boolean);
        return mapped || styles[SLOT_PREFIX + i]?.color || "";
    });
}