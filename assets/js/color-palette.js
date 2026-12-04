// color-palette.js
//
// Limits how many colors a customer can use, based on the design option's name:
//   "Black"            -> 0 colors (lines can't be recolored)
//   "Black + 1 color"  -> 1 color picked in the options, used by any line
//   "Black + 2 colors" -> 2 colors
//   anything else      -> no limit (free color picker on each line, as before)
//
// The chosen colors live in editor.palette (array of "#rrggbb").
// Line colors are still stored as plain hex in fieldStyles, so orders and the
// print page work unchanged.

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
// line color that isn't in it. Call after the design (or palette) changes.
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

// Changes one palette color and moves every line that used it to the new color.
export function setPaletteColor(editor, index, hex) {
    const old = String(editor.palette[index] || "").toLowerCase();
    editor.palette[index] = hex;

    for (const style of Object.values(editor.fieldStyles)) {
        if (style?.color && String(style.color).toLowerCase() === old) style.color = hex;
    }
}

// The "Colors" group shown under the design option.
// onChange(final): final=false while dragging in the color picker, true when done.
export function buildPaletteControls(editor, onChange) {
    const wrap = document.createElement("div");
    wrap.className = "option-price-group palette-group";

    const heading = document.createElement("div");
    heading.className = "palette-heading";
    heading.textContent = editor.palette.length === 1 ? "Your color" : "Your colors";

    const note = document.createElement("p");
    note.className = "field-help";
    note.textContent = "Each line can use black or one of these colors (choose under \u201CAdvanced\u201D).";

    const row = document.createElement("div");
    row.className = "palette-colors";

    editor.palette.forEach((color, i) => {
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
        row.append(label);
    });

    wrap.append(heading, row, note);
    return wrap;
}
