import { editor, hooks } from "./editor-state.js";
import { createExtraLine, removeExtraLine } from "./line-manager.js";

export function lineButton(label, title, onClick, extra = "") {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "field-line-button " + extra;
    b.textContent = label;
    b.title = title;
    b.setAttribute("aria-label", title);
    b.addEventListener("click", onClick);
    return b;
}

export async function insertLine(refId, position) {
    const entry = createExtraLine(editor.extraLines, refId, position);
    editor.extraLines = [...editor.extraLines, entry];
    if (editor.fieldStyles[refId]) editor.fieldStyles[entry.id] = { ...editor.fieldStyles[refId] };
    editor.activeFieldId = entry.id;
    await hooks.refresh();
    hooks.rebuildFields();
    const input = document.querySelector(`#fieldControls [data-field="${CSS.escape(entry.id)}"]`);
    input?.focus();
    input?.select();
}

export function removeLine(id) {
    editor.extraLines = removeExtraLine(editor.extraLines, id);
    delete editor.wording[id];
    delete editor.fieldStyles[id];
    editor.revealedHidden.delete(id);
    if (editor.activeFieldId === id) editor.activeFieldId = null;
    hooks.refresh().then(hooks.rebuildFields);
}

export function removeTemplateLine(id) {
    if (!editor.removedFields.includes(id)) editor.removedFields = [...editor.removedFields, id];
    editor.revealedHidden.delete(id);
    if (editor.activeFieldId === id) editor.activeFieldId = null;
    hooks.refresh().then(hooks.rebuildFields);
}

export function restoreLine(id) {
    editor.removedFields = editor.removedFields.filter((x) => x !== id);
    hooks.refresh().then(hooks.rebuildFields);
}