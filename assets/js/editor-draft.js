//editor-draft.js

import { editor, hooks } from "./editor-state.js";

import { $ } from "./dom.js";

import { getQuantityOptions } from "./pricing.js";

import { buildOptions } from "./options-panel.js";

import { buildAddOnControls } from "./addons-panel.js";

import { syncMonogramThumbs } from "./preview.js";

import { collectControls, restoreControls } from "./draft-store.js";

import { createFontPanel } from "./font-picker.js";

import { blankRsvp, cleanRsvp, isBlankRsvp } from "./rsvp.js";



export function getDraftState() {

    return {

        fields: Object.fromEntries(Object.entries(editor.wording).filter(([, v]) => v)),

        styles: editor.fieldStyles,

        fontMap: { ...(editor.fontMap || {}) },

        extraLines: editor.extraLines,

        removedFields: editor.removedFields,

        selection: { ...editor.selection },

        qty: Number($("#quantity").value) || null,

        picker: collectControls(editor.pickerSlot),

        palette: [...(editor.palette || [])],

        presets: editor.presetState || {},

        rsvp: isBlankRsvp(editor.rsvp) ? undefined : cleanRsvp(editor.rsvp),   // Online RSVP section

        contact: {

            name: $("#customerName").value,

            email: $("#customerEmail").value,

            phone: $("#customerPhone").value,

            notes: $("#orderNotes").value

        }

    };

}



export async function applyDraftState(s, { valuesOnly }) {

    const ids = new Set(editor.rendered.fields.map((f) => f.id));



    if (s.reset) {

        editor.wording = {};

        editor.fontMap = {};

        ["#customerName", "#customerEmail", "#customerPhone"].forEach((sel) => ($(sel).value = ""));

    } else if (valuesOnly) {

        // Other template: only fill fields this template actually has.

        for (const [k, v] of Object.entries(s.fields || {})) {

            if (ids.has(k) && !editor.removedFields.includes(k)) editor.wording[k] = v;

        }

    } else {

        editor.wording = { ...(s.fields || {}) };

        editor.fieldStyles = { ...(s.styles || {}) };

        editor.fontMap = { ...(s.fontMap || {}) };

        editor.extraLines = s.extraLines || [];

        editor.removedFields = s.removedFields || [];

        editor.palette = [...(s.palette || [])];

        editor.presetState = JSON.parse(JSON.stringify(s.presets || {}));

        editor.rsvp = s.rsvp ? cleanRsvp(s.rsvp) : blankRsvp();

        const pick = (key, list) => { if (list?.includes(s.selection?.[key])) editor.selection[key] = s.selection[key]; };

        pick("format", editor.invitation.formats);

        pick("paper", editor.invitation.papers);

        pick("design", editor.invitation.designOptions);

    }



    if (!s.reset) {

        const c = s.contact || {};

        if (c.name) $("#customerName").value = c.name;

        if (c.email) $("#customerEmail").value = c.email;

        if (c.phone) $("#customerPhone").value = c.phone;

        if (!valuesOnly && c.notes) $("#orderNotes").value = c.notes;

        if (s.qty && getQuantityOptions(editor.invitation).includes(s.qty)) $("#quantity").value = String(s.qty);

    }



    await hooks.refresh();

    hooks.rebuildFields();

    hooks.syncFonts?.(true); 

        if (s.reset) restoreControls(editor.pickerSlot, {}, { clear: true });

    else if (s.picker) restoreControls(editor.pickerSlot, s.picker);

    if (!valuesOnly) buildOptions(); // redraws the format/paper/design dropdowns

    hooks.updatePrice();

    hooks.rebuildPresets?.();

    if (s.reset) editor.rsvp = blankRsvp();

    hooks.fillRsvp?.();

}



async function resetEditor() {

    const s = getDraftState();

        const dirty =

        Object.keys(s.fields).length || editor.extraLines.length || editor.removedFields.length ||

        Object.keys(editor.fieldStyles).length || Object.keys(editor.fontMap || {}).length || editor.mono;

if (dirty && !confirm("Reset the invitation to its original wording and design?")) return;



    editor.draft?.reset();



    editor.wording = {};

    editor.fieldStyles = {};

    editor.palette = [];

    editor.presetState = {};

    editor.rsvp = blankRsvp();

    editor.fontMap = {};

    editor.extraLines = [];

    editor.removedFields = [];

    editor.activeFieldId = null;

    editor.mono = null;

    editor.revealedHidden.clear();

    editor.shrinkBackup.clear();



    editor.selection = {

        format: editor.invitation.formats[0],

        paper: editor.invitation.papers[0],

        design: editor.invitation.designOptions[0]

    };



    const quantities = getQuantityOptions(editor.invitation);

    $("#quantity").value = quantities.includes(50) ? "50" : String(quantities[0] ?? "");



    await hooks.refresh();

    hooks.rebuildFields();

    hooks.syncFonts?.(true);

    hooks.rebuildPresets?.();

    hooks.fillRsvp?.();

    buildOptions();

    restoreControls(editor.pickerSlot, {}, { clear: true });

    await buildAddOnControls();

    syncMonogramThumbs();

    hooks.updatePrice();

}



export function addResetButton() {

    const previewWrap = document.querySelector(".large-preview-wrap");

    if (!previewWrap || previewWrap.querySelector(".preview-reset-button")) return;



    const btn = document.createElement("button");

    btn.type = "button";

    // Reuses the zoom button's look, then .preview-reset-button shifts it over.

    btn.className = "preview-zoom-button preview-reset-button";

    btn.title = "Reset invitation";

    btn.setAttribute("aria-label", "Reset invitation");

    btn.innerHTML = `

        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor"

             stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">

            <path d="M3 6h18"/>

            <path d="M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2"/>

            <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/>

            <path d="M10 11v6M14 11v6"/>

        </svg>`;

    btn.addEventListener("click", resetEditor);

    previewWrap.appendChild(btn);

}
