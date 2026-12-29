//field-panel.js

import { editor } from "./editor-state.js";

import { $ } from "./dom.js";

import { updateRenderedWording } from "./template-renderer.js";

import { insertLine, removeLine, removeTemplateLine, restoreLine } from "./line-actions.js";

import { activateField, drawPages } from "./preview.js";

import { createFieldControl, createPageSections, renderFieldsWithHiddenGroups, renderRemovedLines } from "./field-control.js";

import { activePalette } from "./color-palette.js";

import { chosenFont } from "./font-picker.js";

import { SLUG_FIELD } from "./rsvp.js";

import { addPresetControls } from "./preset-panel.js";





export function buildFields() {

    const container = $("#fieldControls");

    container.replaceChildren();



    if (!editor.rendered.fields.length) {

        container.textContent = "This design has no editable wording fields.";

        return;

    }



    const removed = editor.removedFields;

    const sections = createPageSections(container, editor.invitation.pages.map((p) => p.label));



    const redraw = () => {

        updateRenderedWording(editor.rendered, editor.wording, editor.fieldStyles, editor.extraLines);

        drawPages();

    };



    renderFieldsWithHiddenGroups({

        // The RSVP link name is typed in the Online RSVP section (rsvp-editor.js), not here.
        fields: editor.rendered.fields.filter((f) => !removed.includes(f.id) && f.id !== SLUG_FIELD),

        sectionFor: (f) => sections[f.occurrences[0]?.pageIndex ?? 0],

        revealed: editor.revealedHidden,

        rebuild: buildFields,

        buildField: (f) => createFieldControl(f, {

            value: editor.wording[f.id] ?? f.defaultValue ?? "",

            onFocus: () => activateField(f.id),

            onInput: (v) => { editor.wording[f.id] = v; redraw(); },

            styles: editor.fieldStyles,

            designOption: editor.selection.design,

            onStyleChange: redraw,

            designOption: editor.selection.design,

            palette: activePalette(editor),

                        // The font this line follows: the Text style choice for its page, else the template's.

            cardFont: (field, orig) => {

                const file = editor.rendered.pages[field.occurrences[0]?.pageIndex ?? 0]?.page.file;

                return chosenFont(editor.fontMap || {}, orig, file) || orig;

            },

            lines: {

                isExtra: editor.extraLines.some((e) => e.id === f.id),

                add: (position) => insertLine(f.id, position),

                remove: () => removeLine(f.id),

                removeTemplate: () => removeTemplateLine(f.id)

            }

        })

    });



    renderRemovedLines({ sections, fields: editor.rendered.fields, removed, onRestore: restoreLine });

    // Wording options next to the lines they change.

    addPresetControls(container, sections);

}
