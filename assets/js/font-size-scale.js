// font-size-scale.js
//
// "Size" for each font on each page in the Fonts menu (Invitation options): makes every line
// written in that font on that page bigger or smaller together, as a percentage of the design
// (100% = as designed).
//
// Each line keeps its own proportion: at 110% a 40pt name becomes 44 and a 14pt line 15.4.
//
// Where the size is saved:
//  - A line used on ONE page: as the line's own size (fieldStyles[fieldId].fontSize), exactly
//    as if set in its Advanced panel.
//  - A line used on SEVERAL pages (the same field shown on both sides): as a size for this page
//    only (fieldStyles["<fieldId>__p<pageIndex>"].fontSize), so each page can differ. Setting
//    the size in the line's Advanced panel afterwards applies to every page again.
// Drafts, orders, the print page and the line reflow all read both.
//
// Use: createFontPanel({ ..., sizeControl: fontSizeControl(editor, onChange) })

import { templateFontSize } from "./artwork-color.js";
import { pageStyleKey, clearPageSizes } from "./field-discovery.js";

const MIN = 6, MAX = 200;

export function fontSizeControl(editor, onChange = () => {}) {
    const fieldOf = (id) => editor.rendered?.fields?.find((x) => x.id === id);

    // The page number of a template file (pages are numbered from 0).
    const pageOf = (file) => {
        const i = (editor.rendered?.pages || []).findIndex((p) => p.page?.file === file);
        return i < 0 ? null : i;
    };

    // Is this line shown on more than one page?
    const onSeveralPages = (f) => new Set((f?.occurrences || []).map((o) => o.pageIndex)).size > 1;

    // A line's size in the template, on the given page.
    const baseOf = (f, page) => {
        const occ = f.occurrences?.find((o) => o.pageIndex === page) || f.occurrences?.[0];
        return templateFontSize(occ?.node) || Number(f.styleDefaults?.fontSize) || 0;
    };

    // Where this line's size for this page lives.
    const keyFor = (f, page) => (page != null && onSeveralPages(f) ? pageStyleKey(f.id, page) : f.id);

    // The line's size now on that page (page-only size first, then its own size).
    const sizeNow = (f, page) =>
        Number(editor.fieldStyles[pageStyleKey(f.id, page)]?.fontSize) ||
        Number(editor.fieldStyles[f.id]?.fontSize) || 0;

    return {
        // The percentage now, read from the first line that has a known template size.
        get(ids, file) {
            const page = pageOf(file);
            for (const id of ids) {
                const f = fieldOf(id);
                const base = f && baseOf(f, page);
                if (!base) continue;
                const size = sizeNow(f, page);
                return size ? Math.round((size / base) * 100) : 100;
            }
            return 100;
        },

        // Sets every line to its template size × percent on this page (100% = as designed).
        set(ids, percent, file) {
            const page = pageOf(file);
            ids.forEach((id) => {
                const f = fieldOf(id);
                const base = f && baseOf(f, page);
                if (!base) return;

                const key = keyFor(f, page);
                if (key === f.id) clearPageSizes(editor.fieldStyles, f.id);

                const style = { ...(editor.fieldStyles[key] || {}) };
                const size = Math.min(MAX, Math.max(MIN, Math.round(base * percent / 10) / 10));
                // 100% on a page-only size means "the design's size on this page", which can
                // differ from the line's own size, so it's written out; otherwise it's cleared.
                if (percent === 100 && key === f.id) delete style.fontSize;
                else if (percent === 100 && !Number(editor.fieldStyles[f.id]?.fontSize)) delete style.fontSize;
                else style.fontSize = size;

                if (Object.keys(style).length) editor.fieldStyles[key] = style;
                else delete editor.fieldStyles[key];
            });
            onChange();
        }
    };
}
