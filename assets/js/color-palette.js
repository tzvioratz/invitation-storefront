// color-palette.js
//
// Limits how many colors a customer can use, based on the design option's name:
//   "Black"            -> 0 colors (nothing can be recolored)
//   "Black + 1 color"  -> 1 color picked in the options
//   "Black + 2 colors" -> 2 colors
//   anything else      -> no limit (free color picker)
//
// The chosen colors live in editor.palette (array of "#rrggbb").
// All colors are stored as plain hex in fieldStyles, so orders and the print page
// work unchanged. Artwork and fixed text use the reserved keys from artwork-color.js.
//
// One-click recoloring: every color has an "Apply to…" button that asks
//   Full design (artwork + text) / Just the design (artwork) / Just the text / Just the names.
// Name lines are found by isNameField(): data-name="true|false" on the field, else its id/label.
// "Original colors" puts everything back to the template's colors.

import { ART_KEY, TEXT_KEY } from "./artwork-color.js";

// Starting colors when a design first needs them. Edit freely.
export const DEFAULT_PALETTE = ["#26384d", "#b08d57", "#788b78"];

// Number of extra colors allowed for a design option, or null for no limit.
export function colorLimit(design) {
    const d = String(design || "").trim().toLowerCase();
    if (d === "black") return 0;
    const m = d.match(/\+\s*(\d+)/);   // "Black + 2 colors", "black+1"
    return m ? Number(m[1]) : null;
}

// The palette a line may choose from: null = free picker, [] = no color choice.
export function activePalette(editor) {
    return colorLimit(editor.selection?.design) == null ? null : (editor.palette || []);
}

// Makes editor.palette the right length for the current design and removes any
// color (line, artwork or text) that isn't in it. Call after the design (or palette) changes.
export function syncPalette(editor) {
    const n = colorLimit(editor.selection?.design);
    if (n == null) return null;

    const palette = (editor.palette || []).slice(0, n);
    while (palette.length < n) {
        palette.push(DEFAULT_PALETTE[palette.length % DEFAULT_PALETTE.length]);
    }
    editor.palette = palette;

    const allowed = new Set(palette.map((c) => c.toLowerCase()));
    for (const [id, style] of Object.entries(editor.fieldStyles)) {
        if (style?.color && !allowed.has(String(style.color).toLowerCase())) {
            delete style.color;
            if (!Object.keys(style).length) delete editor.fieldStyles[id];
        }
    }
    return palette;
}

// Changes one palette color and moves everything that used it (lines, artwork, text) to the new color.
export function setPaletteColor(editor, index, hex) {
    const old = String(editor.palette[index] || "").toLowerCase();
    editor.palette[index] = hex;

    for (const style of Object.values(editor.fieldStyles)) {
        if (style?.color && String(style.color).toLowerCase() === old) style.color = hex;
    }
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

export function resetColors(editor) {
    colorAllLines(editor, "");
    setReserved(editor, TEXT_KEY, "");
    setReserved(editor, ART_KEY, "");
}

const SCOPES = [
    ["all", "Full design", "Artwork and all the text"],
    ["art", "Artwork only", "Artwork only. The text keeps its colors"],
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

function resetButton(editor, onChange) {
    return linkButton("Original colors", "Put the artwork and text back to the design's original colors", () => {
        resetColors(editor);
        onChange(true);
    });
}

// The "Colors" group shown under a limited design option ("Black + 1 color" etc.).
// onChange(final): final=false while dragging in the color picker, true when done.
export function buildPaletteControls(editor, onChange) {
    const wrap = document.createElement("div");
    wrap.className = "option-price-group palette-group";

    const heading = document.createElement("div");
    heading.className = "palette-heading";
    heading.textContent = editor.palette.length === 1 ? "Your color" : "Your colors";

    const note = document.createElement("p");
    note.className = "field-help";
    note.textContent =
        "";

    const row = document.createElement("div");
    row.className = "palette-colors";

    editor.palette.forEach((color, i) => {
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
        item.append(label, applyButton(() => editor.palette[i], `color ${i + 1}`, editor, onChange));
        row.append(item);
    });

    wrap.append(heading, row, resetButton(editor, onChange), note);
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

    wrap.append(heading, row, resetButton(editor, onChange), note);
    return wrap;
}
