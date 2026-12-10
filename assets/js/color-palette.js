// color-palette.js
//
// Limits how many colors a customer can use, based on the design option's name:
//   "Black"            -> 0 colors: the template's own colors all print black
//   "Black + 1 color"  -> 1 color, starting as the template's own (most used) color
//   "Black + 2 colors" -> 2 colors, starting as the template's two main colors
//   anything else      -> no limit (free color picker)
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

import { ART_KEY, TEXT_KEY, MONO_KEY, SLOT_PREFIX, templateColors } from "./artwork-color.js";

// Used only when the template has fewer colors of its own than the design option allows.
export const DEFAULT_PALETTE = ["#26384d", "#b08d57", "#788b78"];

export const BLACK = "#000000";

const isReserved = (key) => key === MONO_KEY || key.startsWith(SLOT_PREFIX);

// Number of extra colors allowed for a design option, or null for no limit.
export function colorLimit(design) {
    const d = String(design || "").trim().toLowerCase();
    if (d === "black") return 0;
    const m = d.match(/\+\s*(\d+)/);   // "Black + 2 colors", "black+1"
    return m ? Number(m[1]) : null;
}

// The colors the customer is working with for the current design option.
// editor.palette keeps what the customer picked (empty = "the template's own color"),
// and is never shortened, so switching to "Black" and back brings their colors back.
// Each slot starts as the template's own color, so a "Black + 1 color" design opens
// looking exactly like the template.
export function resolvedPalette(editor) {
    const n = colorLimit(editor.selection?.design);
    if (n == null) return null;
    const own = templateColors(editor.rendered?.pages || []);
    const picked = editor.palette || [];
    return Array.from({ length: n }, (_, i) =>
        picked[i] || own[i] || DEFAULT_PALETTE[i % DEFAULT_PALETTE.length]);
}

// The palette a line may choose from: null = free picker, [] = no color choice.
export function activePalette(editor) {
    return resolvedPalette(editor);
}

// Writes the slot colors the artwork is recolored with (see artwork-color.js).
function writeSlots(editor, palette) {
    for (const key of Object.keys(editor.fieldStyles)) {
        if (isReserved(key)) delete editor.fieldStyles[key];
    }
    if (palette == null) return;                        // no limit: the template keeps its colors
    if (!palette.length) {                              // "Black": every template color turns black
        editor.fieldStyles[MONO_KEY] = { color: "#000000" };
        return;
    }
    if (!editor.rendered) return;                       // template colors not known yet: change nothing
    palette.forEach((color, i) => { editor.fieldStyles[SLOT_PREFIX + i] = { color }; });
}

// Fits everything to the current design option. Call after the design (or palette) changes.
//  - colors that aren't allowed any more are put aside (and come back if they're allowed again)
//  - the template's own colors follow the palette (or turn black for "Black")
export function syncPalette(editor) {
    const palette = resolvedPalette(editor);
    if (!Array.isArray(editor.palette)) editor.palette = [];
    editor.setAsideColors ||= {};

    if (palette) {
        // Black is always allowed: "Black + 1 color" means black plus one color.
        const allowed = new Set([BLACK, ...palette.map((c) => c.toLowerCase())]);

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

    writeSlots(editor, palette);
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
    writeSlots(editor, resolvedPalette(editor));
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

    // Black is part of every limited design, so it gets its own "Apply to…" too:
    // e.g. all the words black and only the names in the color.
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
