import { getStoreData, getInvitation } from "./data.js";
import { renderInvitation, updateRenderedWording } from "./template-renderer.js";
import { validatePricing } from "./pricing.js";
import { CONFIG } from "./config.js";
import { getActiveAddOns, isAddOnAvailableForInvitation } from "./addons-data.js";
import { createAdvancedControls } from "./field-advanced.js";
import { getLineHost, createExtraLine, removeExtraLine } from "./line-manager.js";
import { mountEventPicker } from "./event-autofill.js";
import { initTour } from "./tour.js";
import steps from "./tour-steps.js";
import { mountMonogramPanel } from "./monogram-panel.js";
import { renderMonogram, serializeMonogram, uploadMonogram, stripMonogramUi, placementPages } from "./monogram.js";
import { editor, hooks } from "./editor-state.js";
import { initDraft } from "./draft-store.js";
import { $, esc, svgOf } from "./dom.js";
import { createHebrewKeyboard } from "./hebrew-keyboard.js";
import { setupZoomPreview } from "./zoom-preview.js";
import { initReviewFlow } from "./review-flow.js";
import { initReviewButton } from "./order-model.js";
import { buildOptions, buildQuantityOptions } from "./options-panel.js";
import { buildAddOnControls, addOnAutofillTargets, setAddOnField, redrawAddOns } from "./addons-panel.js";
import { buildFields } from "./field-panel.js";
import { createEventActions } from "./event-actions.js";
import { drawPages, syncMonogramThumbs, initPreviewControls, setupRotateButton  } from "./preview.js";
import { updatePrice } from "./invoice.js";
import { getDraftState, applyDraftState, addResetButton } from "./editor-draft.js";
import { createFontPanel } from "./font-picker.js";
import { showIpadNotice } from "./ipad-notice.js";
import { fontSizeControl, fontSpacingControl, fontRoomControl } from "./font-size-scale.js";
initTour({ steps });
showIpadNotice();
const params = new URLSearchParams(location.search),
    id = params.get("id");

Object.assign(hooks, { refresh, redraw: drawPages, rebuildFields: buildFields, updatePrice });

initReviewFlow();
initReviewButton();
initPreviewControls();

try {
    const data = await getStoreData();
    editor.invitation = getInvitation(data, id);
    if (!editor.invitation) throw new Error("This invitation is not available.");
    $("#editorTitle").textContent = editor.invitation.title;
    $("#returnLink").href = "../invitation/?id=" + encodeURIComponent(id);
    // Make sure the invitation's pricing configuration is valid.
    validatePricing(editor.invitation);

    editor.selection = {
        format: editor.invitation.formats[0],
        paper: editor.invitation.papers[0],
        design: editor.invitation.designOptions[0]
    };

    buildQuantityOptions();
    buildOptions();

    editor.rendered = await renderInvitation({
        invitation: editor.invitation,
        target: document.createElement("div"),
        wording: editor.wording,
        options: editor.selection
    });
    buildOptions();
    buildFields();
    setupZoomPreview();
    addResetButton();
    setupRotateButton();
    drawPages();

    editor.monogramPanel = mountMonogramPanel($("#monogramPanel"), {
        getSvg: () => svgOf($("#largePreview")),
        getMono: () => editor.mono,
        setMono: (m) => {
            editor.mono = m;
        },
        getPage: () => editor.activePage,
        getPageLabel: (i) => editor.rendered.pages[i]?.page.label || `Page ${i + 1}`,
        redraw: () => drawPages(),
        onChange: syncMonogramThumbs
    });

    // Date & times picker (autofills fields tagged with data-autofill)
    editor.pickerSlot = document.createElement("div");
    $("#fieldControls").before(editor.pickerSlot);

        const eventPicker = mountEventPicker({

        container: editor.pickerSlot,

        // The invitation's lines, then the add-ons' lines.
        getTargets: () => [
            ...editor.rendered.fields
                .filter((f) => !editor.removedFields.includes(f.id) && !editor.extraLines.some((e) => e.id === f.id))
                .map((f) => ({
                    id: f.id,
                    label: f.label,
                    maxLength: f.maxLength,
                    template:
                        f.autofill ?? f.occurrences.map((o) => o.node?.getAttribute?.("data-autofill")).find(Boolean)
                }))
                .filter((t) => t.template),
            ...addOnAutofillTargets()
        ],

        setField: (fieldId, value) => {
            if (setAddOnField(fieldId, value)) return;   // an add-on line
            editor.wording[fieldId] = value;
            const input = document.querySelector(`#fieldControls [data-field="${CSS.escape(fieldId)}"]`);
            if (input) input.value = value;
        },

        onApplied: () => {
            updateRenderedWording(editor.rendered, editor.wording, editor.fieldStyles, editor.extraLines);
            drawPages();
            redrawAddOns();
        },

        actions: createEventActions(),

        timeRanges: { shacharis: { start: "06:00", end: "11:45", step: 15 } }

    });

    hooks.autofill = () => eventPicker.apply();
    editor.fontSlot = document.createElement("div");
    $("#optionControls").append(editor.fontSlot);

    const fontPanel = createFontPanel({
        host: editor.fontSlot,
        layout: "dropdown",
        label: "Text style",
                onPageUse: (file) => {
            const i = editor.rendered.pages.findIndex((p) => p.page.file === file);
            if (i >= 0 && i !== editor.activePage) {
                editor.activePage = i;
                drawPages();
            }
        },
        getSvgs: () => [...document.querySelectorAll("#largePreview svg, #pageThumbs svg")],
        state: editor,
        isLocked: (el) => {
            const id = el.closest("[data-field]")?.dataset.field;
            return !!(id && editor.fieldStyles[id]?.fontFamily);
        },
                onChange: () => document.dispatchEvent(new Event("draft:changed")),

        sizeControl: fontSizeControl(editor, () => {
            updateRenderedWording(editor.rendered, editor.wording, editor.fieldStyles, editor.extraLines);
            drawPages();
            buildFields();   // so each line's Advanced size box shows its new size
            document.dispatchEvent(new Event("draft:changed"));
        }),
                sizeControl: fontSizeControl(editor, () => {
            updateRenderedWording(editor.rendered, editor.wording, editor.fieldStyles, editor.extraLines);
            drawPages();
            buildFields();
            document.dispatchEvent(new Event("draft:changed"));
        }),

        spacingControl: fontSpacingControl(editor, (final) => {
            updateRenderedWording(editor.rendered, editor.wording, editor.fieldStyles, editor.extraLines);
            drawPages();
            if (final) {           // when the slider is let go, not on every step of a drag
                buildFields();
                document.dispatchEvent(new Event("draft:changed"));
            }
            
        }),
                
        roomControl: fontRoomControl(editor, (final) => {

            updateRenderedWording(editor.rendered, editor.wording, editor.fieldStyles, editor.extraLines);

            drawPages();

            if (final) {

                buildFields();

                document.dispatchEvent(new Event("draft:changed"));

            }

        })
        
        
    });
    hooks.syncFonts = fontPanel.sync;
    
    // Load and display optional add-ons.
    editor.availableAddOns = await getActiveAddOns();

    await buildAddOnControls();

    console.log("Add-on controls built.");

    updatePrice();

    editor.draft = initDraft({
        templateId: editor.invitation.id,
        root: document,
        bannerHost: $("#fieldControls").parentElement,
        getState: getDraftState,
        applyState: applyDraftState
    });
} catch (e) {
    console.error(e);
    $("#editorTitle").textContent = "Unable to load invitation";
    $("#fieldControls").textContent = e.message;
}

function refresh() {
    const target = document.createElement("div");
    return renderInvitation({
        invitation: editor.invitation,
        target,
        wording: editor.wording,
        styles: editor.fieldStyles,
        extraLines: editor.extraLines,
        removedFields: editor.removedFields,
        options: editor.selection
    }).then((r) => {
        editor.rendered = r;
        drawPages();
        updatePrice();
    });
}