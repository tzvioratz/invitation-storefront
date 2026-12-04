import { editor, hooks } from "./editor-state.js";
import { createExtraLine, removeExtraLine } from "./line-manager.js";
import { addLineTo, removeLineFrom, hideTemplateLine, restoreTemplateLine } from "./line-manager.js";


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
    const entry = addLineTo(editor, refId, position);
    editor.activeFieldId = entry.id;
    await hooks.refresh();
    hooks.rebuildFields();
    const input = document.querySelector(`#fieldControls [data-field="${CSS.escape(entry.id)}"]`);
    input?.focus();
    input?.select();
}

export function removeLine(id) {
    removeLineFrom(editor, id);
    editor.revealedHidden.delete(id);
    if (editor.activeFieldId === id) editor.activeFieldId = null;
    hooks.refresh().then(hooks.rebuildFields);
}

export function removeTemplateLine(id) {
    hideTemplateLine(editor, id);
    editor.revealedHidden.delete(id);
    if (editor.activeFieldId === id) editor.activeFieldId = null;
    hooks.refresh().then(hooks.rebuildFields);
}

export function restoreLine(id) {
    restoreTemplateLine(editor, id);
    hooks.refresh().then(hooks.rebuildFields);
}