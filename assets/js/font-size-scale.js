// font-size-scale.js
//
// "Size" for each font in the Fonts menu (Invitation options): makes every line written in
// that font bigger or smaller together, as a percentage of the design (100% = as designed).
//
// Each line keeps its own proportion: at 110% a 40pt name becomes 44 and a 14pt line 15.4.
// The result is stored as each line's own size (fieldStyles[fieldId].fontSize), exactly as if
// it had been set in that line's Advanced panel, so drafts, orders, the print page and the
// line reflow all work unchanged. Changing a single line afterwards in Advanced still works.
//
// Use: createFontPanel({ ..., sizeControl: fontSizeControl(editor, onChange) })

import { templateFontSize } from "./artwork-color.js";

const MIN = 6, MAX = 200;

export function fontSizeControl(editor, onChange = () => {}) {
    // A line's size in the template.
    const baseOf = (id) => {
        const f = editor.rendered?.fields?.find((x) => x.id === id);
        if (!f) return 0;
        const node = f.occurrences?.[0]?.node;
        return Number(f.styleDefaults?.fontSize) || templateFontSize(node) || 0;
    };

    return {
        // The percentage now, read from the first line that has a known template size.
        get(ids) {
            for (const id of ids) {
                const base = baseOf(id);
                if (!base) continue;
                const size = Number(editor.fieldStyles[id]?.fontSize);
                return size ? Math.round((size / base) * 100) : 100;
            }
            return 100;
        },

        // Sets every line to its template size × percent (100% clears it back to the design).
        set(ids, percent) {
            ids.forEach((id) => {
                const base = baseOf(id);
                if (!base) return;
                const style = { ...(editor.fieldStyles[id] || {}) };
                if (percent === 100) {
                    delete style.fontSize;
                } else {
                    const size = Math.round(base * percent) / 100;
                    style.fontSize = Math.min(MAX, Math.max(MIN, Math.round(size * 10) / 10));
                }
                if (Object.keys(style).length) editor.fieldStyles[id] = style;
                else delete editor.fieldStyles[id];
            });
            onChange();
        }
    };
}
