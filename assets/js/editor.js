import { getStoreData, getInvitation } from "./data.js";

import { renderInvitation, updateRenderedWording, centerAnchoredText } from "./template-renderer.js";
import { watchSafeArea } from "./safe-area.js";
import { validatePricing, getQuantityOptions, paperAfterFormatChange } from "./pricing.js";

import { CONFIG } from "./config.js";

import { getActiveAddOns, isAddOnAvailableForInvitation } from "./addons-data.js";

import { createAdvancedControls } from "./field-advanced.js";

import { getLineHost, createExtraLine, removeExtraLine } from "./line-manager.js";

import { mountEventPicker } from "./event-autofill.js";

import { initTour } from "./tour.js";

import steps from "./tour-steps.js";

import { mountMonogramPanel } from "./monogram-panel.js";

import { renderMonogram, serializeMonogram, uploadMonogram, stripMonogramUi, placementPages,monogramWarningIn } from "./monogram.js";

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

import { drawPages, syncMonogramThumbs, initPreviewControls, setupRotateButton, activeMonoPage, monoPageLabel } from "./preview.js";

import { updatePrice } from "./invoice.js";

import { getDraftState, applyDraftState, addResetButton } from "./editor-draft.js";

import { createFontPanel } from "./font-picker.js";

import { showIpadNotice } from "./ipad-notice.js";

import { fontSizeControl, fontSpacingControl, fontRoomControl } from "./font-size-scale.js";

import { onCatalogUpdate } from "./csv-loader.js";

import { invitationFromUrl, mixPageUrl } from "./mix.js";

import { readSharedDesign, applySharedDesign, addOnState } from "./share-link.js";

import { addShareButton, liveIdFromUrl, joinLive } from "./live-share.js";

import { mountRsvpEditor } from "./rsvp-editor.js";
import { createLineFit } from "./line-fit.js";



initTour({ steps });

showIpadNotice();

const params = new URLSearchParams(location.search),

    id = params.get("id");



Object.assign(hooks, { refresh, redraw: drawPages, rebuildFields: buildFields, updatePrice });



// The sheet changed in the background: update the editor in place (see applyCatalogUpdate).

// If it happens while the editor is still loading, it runs once loading is done.

let catalogUpdatePending = false;

let catalogUpdating = false;

onCatalogUpdate(() => {

    if (!editor.draft) { catalogUpdatePending = true; return; }

    applyCatalogUpdate();

});



initReviewFlow();

initReviewButton();

initPreviewControls();



try {

    const data = await getStoreData();

    // A design (?id=…) or a Mix & Match pairing (?en=…&he=…).

    editor.invitation = invitationFromUrl(data, params);

    if (!editor.invitation) throw new Error("This invitation is not available.");

    $("#editorTitle").textContent = editor.invitation.title;

    $("#returnLink").href = editor.invitation.mix

        ? mixPageUrl(editor.invitation.mix)

        : "../invitation/?id=" + encodeURIComponent(id);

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

    addShareButton();   

    setupRotateButton();

    drawPages();
    
    // A too-long line: the dashed margin guide shows on the preview, but its message and fixes
    // are in the box under the preview (line-fit.js), so no text covers the invitation.
    // Only the monogram warning is written on the guide.
    const lineFit = createLineFit({ editor, hooks });
    watchSafeArea({
        containers: [$("#largePreview"), $("#pageThumbs")],
        guideContainers: [$("#largePreview")],
        fit: centerAnchoredText,
        needsGuide: (svg) => monogramWarningIn(svg) || lineFit.overflows(svg),
        guideMessage: (svg) => monogramWarningIn(svg)
            ? "Your monogram goes past the print margin. We may move it in slightly when printing."
            : ""
    });



    editor.monogramPanel = mountMonogramPanel($("#monogramPanel"), {

        getSvg: () => svgOf($("#largePreview")),

        getMono: () => editor.mono,

        setMono: (m) => {

            editor.mono = m;

        },

        // Add-on pages carry the monogram too, under their own fixed page numbers (addons-panel.js).

        getPage: activeMonoPage,

        getPageLabel: monoPageLabel,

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

            redrawAddOns();   // first, so drawPages copies the add-on pages with their new dates

            drawPages();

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

        // The invitation's pages only: each add-on has its own Text style (addons-panel.js).
        getSvgs: () => {
            const count = editor.rendered?.pages.length || 0;
            const thumbs = [...document.querySelectorAll("#pageThumbs .thumb-frame")].slice(0, count).map((f) => svgOf(f));
            const large = editor.activePage < count ? [svgOf($("#largePreview"))] : [];
            return [...large, ...thumbs].filter(Boolean);
        },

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

    mountRsvpEditor();   // the Online RSVP section (before drafts and share links fill it in)



    // Opened from a live link or a snapshot link? Then load that design instead of

    // offering the saved draft.

    const liveId = liveIdFromUrl();

    const shared = liveId ? null : await readSharedDesign();

    

    editor.draft = initDraft({

        templateId: editor.invitation.draftKey || editor.invitation.id,   // a pairing has its own draft

        root: document,

        bannerHost: $("#fieldControls").parentElement,

        // Drafts keep the add-on choices too.
        getState: () => ({ ...getDraftState(), addOns: addOnState() }),

        applyState: async (s, opts) => {

            await applyDraftState(s, opts);

            // "Restore my draft" (not "Use previous information", which carries only names and details).
            if (!opts?.valuesOnly && s.addOns && JSON.stringify(s.addOns) !== JSON.stringify(addOnState())) {

                await buildAddOnControls(s.addOns);

                hooks.updatePrice();

            }

        },

        skipPrompt: !!(liveId || shared)

        

    });

    if (liveId) await joinLive(liveId);

    else if (shared) await applySharedDesign(shared);

    if (catalogUpdatePending) applyCatalogUpdate();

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

// ---------------------------------------------------------------------------

// Catalog updates: take in the new sheet without losing anything the customer did.

// ---------------------------------------------------------------------------



async function applyCatalogUpdate() {

    if (catalogUpdating) return;

    catalogUpdating = true;

    try {

        const fresh = invitationFromUrl(await getStoreData(), params);

        const freshAddOns = await getActiveAddOns();

        if (!fresh) return;   // no longer in the catalog: leave the editor as it is



        // A half-finished edit in the sheet can leave bad pricing for a moment: keep the old one.

        try { validatePricing(fresh); }

        catch (e) { console.warn("Updated pricing isn't valid; keeping the current one.", e); return; }



        const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

        const old = editor.invitation;

        const invitationChanged = !same(fresh, old);

        const addOnsChanged = !same(freshAddOns, editor.availableAddOns);

        if (!invitationChanged && !addOnsChanged) return;   // something else in the sheet changed



        const totalBefore = $("#liveOrderTotalAmount")?.textContent;

        const focus = rememberFocus();

        const changes = [];   // choices we had to switch, told to the customer



        if (invitationChanged) {

            const pagesChanged = !same(fresh.pages, old.pages);

            const optionsChanged = ["formats", "papers", "designOptions", "formatPapers"]

                .some((k) => !same(fresh[k], old[k]));

            const before = { ...editor.selection };



            editor.invitation = fresh;

            $("#editorTitle").textContent = fresh.title;



            // Keep the customer's choices when the catalog still offers them.

            const sel = editor.selection;

            if (!fresh.formats.includes(sel.format)) sel.format = fresh.formats[0];

            sel.paper = paperAfterFormatChange(fresh, sel.format, sel.paper);

            if (!fresh.designOptions.includes(sel.design)) sel.design = fresh.designOptions[0];



            // Keep the quantity if it's still offered, else use the closest one.

            const qtyInput = $("#quantity");

            const quantities = getQuantityOptions(fresh);

            const qty = Number(qtyInput.value);

            if (quantities.length && !quantities.includes(qty)) {

                qtyInput.value = String(quantities.reduce((b, q) => (Math.abs(q - qty) < Math.abs(b - qty) ? q : b)));

                changes.push(`Quantity is now ${qtyInput.value}, since ${qty} is no longer offered.`);

            }



            // Tell the customer about any choice that had to change.

            const names = { format: "Card format", paper: "Paper", design: "Design option" };

            for (const key of ["format", "paper", "design"]) {

                if (before[key] && before[key] !== sel[key]) {

                    changes.push(`${names[key]} is now \u201C${sel[key]}\u201D, since \u201C${before[key]}\u201D is no longer offered.`);

                }

            }



            const selectionChanged = !same(before, sel);

            if (optionsChanged || selectionChanged) buildOptions();

            if (pagesChanged || selectionChanged) {

                await hooks.refresh();

                if (pagesChanged || before.design !== sel.design) hooks.rebuildFields();

                hooks.syncFonts?.(pagesChanged);

            }

        }



        if (addOnsChanged) {

            const box = $("#addOnControls");

            box.style.minHeight = box.offsetHeight + "px";   // keeps the page from jumping while it rebuilds

            const previous = editor.selectedAddOns;

            const oldAddOns = editor.availableAddOns;

            editor.availableAddOns = freshAddOns;

            await buildAddOnControls(previous);

            box.style.minHeight = "";

            changes.push(...addOnChanges(previous, oldAddOns));

        }



        hooks.updatePrice();

        restoreFocus(focus);

        document.dispatchEvent(new Event("draft:changed"));



        const totalChanged = !!totalBefore && totalBefore !== $("#liveOrderTotalAmount")?.textContent;

        if (changes.length || totalChanged) showUpdateNote(totalChanged, changes);

    } catch (e) {

        console.warn("Catalog update failed:", e);

    } finally {

        catalogUpdating = false;

    }

}



// If the customer is typing in a wording box, remember where, so a rebuild doesn't lose it.

function rememberFocus() {

    const el = document.activeElement;

    if (!el?.closest?.("#fieldControls") || !el.dataset?.field) return null;

    return { field: el.dataset.field, start: el.selectionStart, end: el.selectionEnd };

}



function restoreFocus(f) {

    if (!f) return;

    const el = document.querySelector(`#fieldControls [data-field="${CSS.escape(f.field)}"]`);

    if (!el || el === document.activeElement) return;

    el.focus({ preventScroll: true });

    try { el.setSelectionRange(f.start, f.end); } catch { /* not a text box */ }

}



// Tells the customer what the update changed for them.

// Just a price change: fades away after a few seconds.

// A choice had to be switched: stays until they click OK, so they don't miss it.

function showUpdateNote(totalChanged, changes) {

    document.querySelector(".catalog-update-notice")?.remove();

    const box = document.createElement("div");

    box.className = "catalog-update-notice";

    box.setAttribute("role", "status");



    const title = document.createElement("strong");

    title.textContent = changes.length ? "Your invitation was updated" : "Prices were just updated";

    box.append(title);



    const lines = [...changes];

    if (totalChanged) lines.push("Your total now shows the latest prices.");

    lines.forEach((text) => {

        const p = document.createElement("p");

        p.textContent = text;

        box.append(p);

    });



    if (changes.length) {

        const ok = document.createElement("button");

        ok.type = "button";

        ok.className = "button";

        ok.textContent = "OK";

        ok.addEventListener("click", () => box.remove());

        box.append(ok);

    } else {

        setTimeout(() => box.remove(), 6000);

    }

    document.body.append(box);

}



// What a catalog update changed in the add-ons the customer had turned on.

// previous: the add-ons' state before the rebuild. oldAddOns: the catalog before the update.

function addOnChanges(previous, oldAddOns) {

    const out = [];

    const designTitle = (list, addOnId, designId) =>

        list.find((a) => a.id === addOnId)?.designs.find((d) => d.id === designId)?.title || designId;



    for (const [addOnId, before] of Object.entries(previous)) {

        if (!before.enabled) continue;   // not part of their order: nothing to tell them



        const name = editor.availableAddOns.find((a) => a.id === addOnId)?.title

            || oldAddOns.find((a) => a.id === addOnId)?.title

            || addOnId;

        const now = editor.selectedAddOns[addOnId];



        if (!now) {

            out.push(`${name} is no longer available, so it was removed from your order.`);

            continue;

        }

        if (before.design && now.design !== before.design) {

            out.push(`${name}: design is now \u201C${designTitle(editor.availableAddOns, addOnId, now.design)}\u201D, ` +

                `since \u201C${designTitle(oldAddOns, addOnId, before.design)}\u201D is no longer offered. Please check its wording.`);

        }

        if (before.colorOption && now.colorOption !== before.colorOption) {

            out.push(`${name}: color option is now \u201C${now.colorOption}\u201D, since \u201C${before.colorOption}\u201D is no longer offered.`);

        }

        if (now.quantity !== before.quantity) {

            out.push(`${name}: quantity is now ${now.quantity}, since ${before.quantity} is no longer offered.`);

        }

    }

    return out;

}
