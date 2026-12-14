import { editor, hooks } from "./editor-state.js";
import { getLineHost, createExtraLine, removeExtraLine, copyLineStyle } from "./line-manager.js";
import { updateRenderedWording } from "./template-renderer.js";

export function createEventActions() {
  return {
  
        canSplit: (fieldId) => {
            const f = editor.rendered.fields.find((x) => x.id === fieldId);
            return !!getLineHost(f?.occurrences[0]?.node);
        },
        split: async (fieldId, first, second) => {
            const entry = createExtraLine(editor.extraLines, fieldId, "below");
            editor.extraLines = [...editor.extraLines, entry];
            const copied = copyLineStyle(editor.fieldStyles[fieldId]);
            if (copied) editor.fieldStyles[entry.id] = copied;
            editor.wording[fieldId] = first;
            editor.wording[entry.id] = second;
            await hooks.refresh();
            hooks.rebuildFields();
            return entry.id;
        },
        unsplit: async (fieldId, extraId) => {
            editor.extraLines = removeExtraLine(editor.extraLines, extraId);
            delete editor.wording[extraId];
            delete editor.fieldStyles[extraId];
            editor.revealedHidden.delete(extraId);
            await hooks.refresh();
            hooks.rebuildFields();
        },
                canShrink: (fieldId) => {
            const f = editor.rendered.fields.find((x) => x.id === fieldId);
            return Number.isFinite(parseFloat(f?.styleDefaults?.fontSize));
        },
        shrink: (fieldId, value) => {
            const f = editor.rendered.fields.find((x) => x.id === fieldId);
            const base = parseFloat(f.styleDefaults.fontSize);
            const wanted = Number(f.maxLength) / value.length;      // e.g. 40 / 59 = 0.68
            const ratio = Math.max(0.6, Math.min(1, wanted));       // never below 60%

            if (!editor.shrinkBackup.has(fieldId)) {
                editor.shrinkBackup.set(fieldId, editor.fieldStyles[fieldId]?.fontSize);   // remember any manual size
            }
            editor.fieldStyles[fieldId] = {
                ...(editor.fieldStyles[fieldId] || {}),
                fontSize: Math.max(6, Math.floor(base * ratio))
            };

            updateRenderedWording(editor.rendered, editor.wording, editor.fieldStyles, editor.extraLines);
            hooks.redraw();
            hooks.rebuildFields();            // refreshes the Size box in "Advanced"
            return wanted >= 0.6;     // false = hit the floor, may still be tight
        },
        unshrink: (fieldId) => {
            const previous = editor.shrinkBackup.get(fieldId);
            editor.shrinkBackup.delete(fieldId);
            const next = { ...(editor.fieldStyles[fieldId] || {}) };
            if (previous == null) delete next.fontSize; else next.fontSize = previous;
            if (Object.keys(next).length) editor.fieldStyles[fieldId] = next;
            else delete editor.fieldStyles[fieldId];

            updateRenderedWording(editor.rendered, editor.wording, editor.fieldStyles, editor.extraLines);
            hooks.redraw();
            hooks.rebuildFields();
        }
    }
  
  
}

