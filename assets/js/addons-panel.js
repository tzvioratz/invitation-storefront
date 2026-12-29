//addons-panel.js

import { editor, hooks, invitationId } from "./editor-state.js";

import { $, svgOf } from "./dom.js";

import { renderInvitation, updateRenderedWording, centerAnchoredText } from "./template-renderer.js";

import { calculateAddOnTotal, money, addOnColorOptions, addOnColorFees } from "./pricing.js";

import { createFieldControl, createPageSections, renderFieldsWithHiddenGroups, renderRemovedLines } from "./field-control.js";

import { addLineTo, removeLineFrom, hideTemplateLine, restoreTemplateLine } from "./line-manager.js";

import { resolvedPalette, activePalette, syncPalette, buildPaletteControls, buildFreeColorControls } from "./color-palette.js";

import { createFontPanel, chosenFont } from "./font-picker.js";

import { fontSizeControl, fontSpacingControl, fontRoomControl } from "./font-size-scale.js";

import { isAddOnAvailableForInvitation } from "./addons-data.js";

import { getHiddenFieldGroups } from "./field-discovery.js";
import { SLUG_FIELD } from "./rsvp.js";

// How many designs show before the "+N more" tile (which takes the next spot).

const VISIBLE_DESIGNS = 3;

// previous: the add-ons' state before a rebuild (from a catalog update), so choices are kept.

export async function buildAddOnControls(previous = {}) {

    const container = $("#addOnControls");

    container.replaceChildren();

    editor.selectedAddOns = {};

    const compatibleAddOns = editor.availableAddOns.filter((addOn) =>

        isAddOnAvailableForInvitation(addOn, editor.invitation || invitationId)

    );

    if (!compatibleAddOns.length) {

        container.textContent = "No optional add-ons are currently available.";

        hooks.redraw?.();   // take away pages of add-ons that are gone

        return;

    }

    const invitationQty = Number($("#quantity").value);

    for (const addOn of compatibleAddOns) {

        const min = addOn.quantityMinimum;

        const max = addOn.quantityMaximum;

        const step = Math.max(1, addOn.quantityStep);

        const quantities = [];

        for (let qty = min; qty <= max; qty += step) {

            quantities.push(qty);

        }

        const defaultQty = quantities.includes(invitationQty)

            ? invitationQty

            : quantities.length

              ? quantities.reduce((best, qty) =>

                    Math.abs(qty - invitationQty) < Math.abs(best - invitationQty) ? qty : best

                )

              : min;

                // Keep what the customer chose before a rebuild, if the catalog still offers it.

        const before = previous[addOn.id];

        const colorOptions = addOnColorOptions(addOn);

        const state = {

            addOnId: addOn.id,

            enabled: !!before?.enabled,

            quantity: before && quantities.includes(before.quantity) ? before.quantity : defaultQty,

            design: before && addOn.designs.some((d) => d.id === before.design)

                ? before.design

                : addOn.designs[0]?.id || "",

            wordingByDesign: before?.wordingByDesign || {},

            customInfo: before?.customInfo || {},

            rendered: null,

            revealedHiddenFieldIdsByDesign: before?.revealedHiddenFieldIdsByDesign || {},

            // The same options as the invitation: its own color option (priced in the AddOns tab),
            // colors, Text style fonts, line styles, and added / removed lines (kept per design).
            colorOption: before && colorOptions.includes(before.colorOption)
                ? before.colorOption
                : colorOptions[0] || "",

            fieldStyles: { ...(before?.fieldStyles || {}) },

            fontMap: { ...(before?.fontMap || {}) },

            linesByDesign: copyLines(before?.linesByDesign),

            palette: [...(before?.palette || [])],

            setAsideColors: { ...(before?.setAsideColors || {}) },

            def: addOn

        };

        addLineAccess(state);

        state.colors = makeColorState(state);

        editor.selectedAddOns[addOn.id] = state;

        const wrapper = document.createElement("div");

        wrapper.className = "addon-card";

        // Heading

        const heading = document.createElement("div");

        heading.className = "addon-heading";

        const title = document.createElement("strong");

        title.textContent = addOn.title;

        const description = document.createElement("p");

        description.className = "muted";

        description.textContent = addOn.description;

        heading.append(title, description);

        // Yes / No toggle

        const toggle = document.createElement("div");

        toggle.className = "addon-yes-no";

        toggle.setAttribute("role", "group");

        toggle.setAttribute("aria-label", `Include ${addOn.title}?`);

        const yesButton = document.createElement("button");

        yesButton.type = "button";

        yesButton.className = "addon-choice-button";

        yesButton.textContent = "Yes";

        const noButton = document.createElement("button");

        noButton.type = "button";

        noButton.className = "addon-choice-button active";

        noButton.textContent = "No";

        // Configuration area

        const configuration = document.createElement("div");

        configuration.className = "addon-configuration";

        configuration.hidden = true;

        // fromClick: the customer pressed Yes/No (not a rebuild), so move the preview to match.
        function setEnabled(enabled, fromClick = false) {

            const wasViewing = fromClick && viewingAddOn(addOn.id);

            state.enabled = enabled;

            yesButton.classList.toggle("active", enabled);

            noButton.classList.toggle("active", !enabled);

            yesButton.setAttribute("aria-pressed", String(enabled));

            noButton.setAttribute("aria-pressed", String(!enabled));

            configuration.hidden = !enabled;

            if (enabled) centerAnchoredText(configuration);

            hooks.updatePrice();

            hooks.autofill?.();   // add (or take away) this add-on's dates and times in the picker

            // Its page joins (or leaves) the main preview. Yes shows it; No, while on it, goes back to page 1.
            if (fromClick && enabled) showAddOnPage(addOn.id);
            else if (wasViewing) editor.activePage = 0;

            if (fromClick) hooks.redraw?.();

        }

        // A click isn't an input event, so tell drafts and live links about the change.
        const changed = () => document.dispatchEvent(new Event("draft:changed"));

        yesButton.addEventListener("click", () => { setEnabled(true, true); changed(); });

        noButton.addEventListener("click", () => { setEnabled(false, true); changed(); });

        toggle.append(yesButton, noButton);

        if (state.enabled) setEnabled(true);   // was "Yes" before a rebuild

        // Custom quantity dropdown with price differences.

        const quantityLabel = document.createElement("label");

        quantityLabel.className = "addon-quantity-label";

        quantityLabel.textContent = "Quantity";

        const quantityDropdown = document.createElement("div");

        quantityDropdown.className = "custom-price-dropdown";

        const quantityTrigger = document.createElement("button");

        quantityTrigger.type = "button";

        quantityTrigger.className = "custom-price-trigger";

        const quantityMenu = document.createElement("div");

        quantityMenu.className = "custom-price-menu";

        quantityMenu.hidden = true;

        const quantityPrice = document.createElement("span");

        quantityPrice.className = "addon-current-price";

        function updateQuantityMenu() {

            quantityMenu.replaceChildren();

            const currentDesign = addOn.designs.find((d) => d.id === state.design);

            quantities.forEach((qty) => {

                const total = calculateAddOnTotal(addOn, currentDesign, qty, state.colorOption);

                const perItem = total / qty;

                const option = document.createElement("button");

                option.type = "button";

                option.className = "custom-price-option";

                const name = document.createElement("span");

                name.textContent = qty;

                const price = document.createElement("span");

                price.className = "dropdown-price";

                price.textContent = `(${money(total)} · ${money(perItem)}/each)`;

                option.append(name, price);

                option.addEventListener("click", () => {

                    state.quantity = qty;

                    updateQuantityTrigger();

                    updateAddOnPriceDisplays();

                    hooks.updatePrice();

                    quantityMenu.hidden = true;

                    quantityTrigger.setAttribute("aria-expanded", "false");

                    changed();

                });

                quantityMenu.appendChild(option);

            });

        }

        function updateQuantityTrigger() {

            quantityTrigger.replaceChildren();

            const currentDesign = addOn.designs.find((d) => d.id === state.design);

            const total = calculateAddOnTotal(addOn, currentDesign, state.quantity, state.colorOption);

            const perItem = total / state.quantity;

            const name = document.createElement("span");

            name.textContent = state.quantity;

            const price = document.createElement("span");

            price.className = "dropdown-price";

            price.textContent = `(${money(total)} · ${money(perItem)}/each)`;

            quantityTrigger.append(name, price);

        }

        quantityTrigger.addEventListener("click", () => {

            const opening = quantityMenu.hidden;

            if (opening) updateQuantityMenu();

            quantityMenu.hidden = !opening;

            quantityTrigger.setAttribute("aria-expanded", String(opening));

        });

        // Close dropdown when clicking anywhere outside it.

        document.addEventListener("click", (event) => {

            if (!quantityDropdown.contains(event.target)) {

                quantityMenu.hidden = true;

                quantityTrigger.setAttribute("aria-expanded", "false");

            }

        });

        quantityDropdown.append(quantityTrigger, quantityMenu);

        quantityLabel.appendChild(quantityDropdown);

        // Design choices

        const designHeading = document.createElement("h4");

        designHeading.textContent = "Choose a design";

        const designsContainer = document.createElement("div");

        designsContainer.className = "addon-design-options";

        // Many designs: the first few show, then a "+N more" tile, styled like a design, in the
        // next spot opens the rest. Hidden designs draw their thumbnails only when first shown.

        const designEntries = [];   // { label, radio, drawn, renderThumb }

        for (const design of addOn.designs) {

            const designLabel = document.createElement("label");

            designLabel.className = "addon-design-option";

            const radio = document.createElement("input");

            radio.type = "radio";

            radio.name = `addon-design-${addOn.id}`;

            radio.value = design.id;

            radio.checked = design.id === state.design;

            const designTitle = document.createElement("span");

            designTitle.textContent = design.title;

            const designPrice = document.createElement("span");

            designPrice.className = "addon-design-price dropdown-price";

            const preview = document.createElement("div");

            preview.className = "addon-design-preview";

            const entry = {

                label: designLabel,

                radio,

                drawn: false,

                async renderThumb() {

                    if (entry.drawn) return;

                    entry.drawn = true;

                    try {

                        await renderInvitation({

                            invitation: { pages: design.pages },

                            target: preview,

                            wording: {},

                            options: {},

                            size: "thumb"

                        });

                    } catch (error) {

                        preview.textContent = "Preview unavailable";

                        console.warn(error);

                    }

                }

            };

            designEntries.push(entry);

            radio.addEventListener("change", async () => {

                if (!radio.checked) return;

                state.design = design.id;

                // Render the newly selected design and its editable fields.

                await renderAddOnSelection(addOn, state, fieldsContainer);

                updateAddOnPriceDisplays();

                hooks.updatePrice();

                // Show the new design in the main preview.

                if (state.enabled) {

                    showAddOnPage(addOn.id);

                    hooks.redraw?.();

                }

            });

            designLabel.append(radio, designTitle, designPrice, preview);

            designsContainer.appendChild(designLabel);

        }

        // The "+N more" tile, only when it would hide at least two designs.

        let designsExpanded = false;

        const designsMore = designEntries.length > VISIBLE_DESIGNS + 1

            ? makeMoreDesignsTile(() => {

                designsExpanded = !designsExpanded;

                showDesigns();

            })

            : null;

        // Shows the right designs and puts the tile right after them. Closed: the first few, with
        // the chosen design taking the last of those spots if it's further down, so the tile
        // always sits in the same spot. (Hidden designs take no space in the grid.)

        async function showDesigns() {

            let shown = designEntries;

            if (designsMore && !designsExpanded) {

                shown = designEntries.slice(0, VISIBLE_DESIGNS);

                const chosen = designEntries.find((d) => d.radio.checked);

                if (chosen && !shown.includes(chosen)) shown[VISIBLE_DESIGNS - 1] = chosen;

            }

            // An inline display, not just the hidden attribute: the design option CSS sets its own
            // display, which beats [hidden].
            designEntries.forEach((d) => {
                const show = shown.includes(d);
                d.label.hidden = !show;
                d.label.style.display = show ? "" : "none";
            });

            if (designsMore) {

                designsMore.update(designsExpanded, designEntries.length - shown.length);

                designsContainer.appendChild(designsMore);

            }

            // One at a time, as before, so a long list doesn't draw everything at once.

            for (const d of shown.filter((x) => !x.drawn)) {

                await d.renderThumb();

                centerAnchoredText(d.label);

            }

        }

        await showDesigns();

        // Closed, and the customer picks another of the designs showing: a design that was only
        // showing because it was the chosen one goes back behind the tile.

        if (designsMore) {

            designsContainer.addEventListener("change", () => {

                if (!designsExpanded) showDesigns();

            });

        }

        // The full preview of the selected design is a page in the main editor preview (see addOnPreviewPages).

        // Editable wording fields discovered from the template

        const fieldsHeading = document.createElement("h4");

        fieldsHeading.textContent = "Personalize this add-on";

        const fieldsContainer = document.createElement("div");

        fieldsContainer.className = "addon-field-controls";

        // Extra information not printed in the template

        const customFieldsContainer = document.createElement("div");

        customFieldsContainer.className = "addon-custom-fields";

        buildAddOnCustomFields(addOn, state, customFieldsContainer);

        function updateAddOnPriceDisplays() {

            updateQuantityTrigger();

            updateQuantityMenu();

            for (const label of designsContainer.children) {

                const radio = label.querySelector("input");

                if (!radio) continue;   // the "+N more" tile

                const priceElement = label.querySelector(".addon-design-price");

                const candidateDesign = addOn.designs.find((d) => d.id === radio.value);

                const candidateTotal = calculateAddOnTotal(addOn, candidateDesign, state.quantity, state.colorOption);

                // Show the actual total price, not the difference.

                priceElement.textContent = money(candidateTotal);

                priceElement.classList.remove("price-increase", "price-decrease", "price-neutral");

            }

        }

        updateAddOnPriceDisplays();

        // Color option, Colors and Text style: the same choices the invitation has, for this add-on.
        const styleHeading = document.createElement("h4");
        styleHeading.textContent = "Colors & text style";

        const styleBox = document.createElement("div");
        styleBox.className = "addon-style";

        if (colorOptions.length) {
            styleBox.append(buildColorOptionDropdown(addOn, state, () => {
                updateAddOnPriceDisplays();
                hooks.updatePrice();
            }));
        }

        state.colorsEl = document.createElement("div");
        state.colorsEl.className = "addon-colors";

        const fontSlot = document.createElement("div");
        styleBox.append(state.colorsEl, fontSlot);

        state.fieldsEl = fieldsContainer;
        state.fontPanel = createAddOnFontPanel(state, fontSlot);

        configuration.append(

            quantityLabel,

            designHeading,

            designsContainer,

            styleHeading,

            styleBox,

            fieldsHeading,

            fieldsContainer,

            customFieldsContainer

        );

        wrapper.append(heading, toggle, configuration);

        container.appendChild(wrapper);

        // Render the initially selected design.

        if (state.design) {

            await renderAddOnSelection(addOn, state, fieldsContainer);

        } else {

            setAddOnSectionVisible(fieldsContainer, false);

        }

    } // end of for loop

    // Add-on pages kept "Yes" through a rebuild (a draft or a catalog update) show in the preview.

    hooks.redraw?.();

} // end of buildAddOnControls

// ---------------------------------------------------------------------------

// Add-on pages in the main editor preview.

// preview.js draws these after the invitation's pages, with the same tools.

// ---------------------------------------------------------------------------

// Monograms: invitation pages use their page index (0, 1, 2…). An add-on page uses
// addOnMonoBase(addOn.id) + its page index, a fixed number for that add-on, so a monogram
// stays on its add-on when other add-ons are turned on or off.

const MONO_BLOCK = 1000;   // room for up to 1000 pages per invitation or add-on design

export function addOnMonoBase(addOnId) {

    let h = 2166136261;   // FNV-1a hash of the id

    for (const c of String(addOnId)) {

        h ^= c.codePointAt(0);

        h = Math.imul(h, 16777619) >>> 0;

    }

    return MONO_BLOCK * (1 + (h % 100000));

}

// Label for a monogram page number that belongs to an add-on, e.g. "Chosson Cards".

export function addOnMonoLabel(n) {

    const base = n - (n % MONO_BLOCK);

    const addOn = (editor.availableAddOns || []).find((a) => addOnMonoBase(a.id) === base);

    if (!addOn) return `Page ${n + 1}`;

    const state = editor.selectedAddOns?.[addOn.id];

    const pages = state?.rendered?.pages || [];

    const i = n % MONO_BLOCK;

    const name = pages.length > 1 ? `${addOn.title}: ${pages[i]?.page?.label || `Page ${i + 1}`}` : addOn.title;

    return state?.enabled ? name : `${name} (not added)`;

}

// Splits the editor's monogram for the order: the invitation's placements, and one monogram per
// add-on set to "Yes", numbered from that add-on's own first page (0), the same format as the
// invitation's. Placements on add-ons that are off, or past the end of their design, are left out.

export function monogramForOrder(mono) {

    if (!mono?.pages) return { invitation: mono || null, addOns: {} };

    const enabled = new Map();   // base -> { id, count }

    for (const addOn of editor.availableAddOns || []) {

        const state = editor.selectedAddOns?.[addOn.id];

        if (state?.enabled && state.rendered?.pages?.length) {

            enabled.set(addOnMonoBase(addOn.id), { id: addOn.id, count: state.rendered.pages.length });

        }

    }

    const invitation = { ...mono, pages: {} };

    const addOns = {};

    for (const [key, placement] of Object.entries(mono.pages)) {

        const n = Number(key);

        if (!Number.isInteger(n)) continue;

        if (n < MONO_BLOCK) { invitation.pages[n] = placement; continue; }

        const hit = enabled.get(n - (n % MONO_BLOCK));

        const i = n % MONO_BLOCK;

        if (!hit || i >= hit.count) continue;

        (addOns[hit.id] ??= { ...mono, pages: {} }).pages[i] = placement;

    }

    return { invitation, addOns };

}

// The pages of every add-on set to "Yes", in catalog order: { element, label, addOnId, monoPage }.

export function addOnPreviewPages() {

    const out = [];

    for (const addOn of editor.availableAddOns || []) {

        const state = editor.selectedAddOns?.[addOn.id];

        if (!state?.enabled || !state.rendered?.pages?.length) continue;

        const pages = state.rendered.pages;

        const base = addOnMonoBase(addOn.id);

        pages.forEach((p, i) => {

            out.push({

                element: p.element,

                label: pages.length > 1 ? `${addOn.title}: ${p.page?.label || `Page ${i + 1}`}` : addOn.title,

                addOnId: addOn.id,

                pageIndex: i,

                monoPage: base + i

            });

        });

    }

    return out;

}

// Makes this add-on's first page the one shown large. Call hooks.redraw() after.

function showAddOnPage(addOnId) {

    const i = addOnPreviewPages().findIndex((p) => p.addOnId === addOnId);

    if (i >= 0) editor.activePage = (editor.rendered?.pages.length || 0) + i;

}

// Clicking into an add-on's wording field: show the page it's on and highlight it,
// the same as the invitation's fields do (preview.js draws the highlight).

function showAddOnField(addOnId, field) {

    const pageIndex = field.occurrences?.[0]?.pageIndex ?? 0;

    editor.activeFieldId = null;   // an invitation line is no longer the one being edited

    editor.activeAddOnField = { addOnId, fieldId: field.id };

    const pages = addOnPreviewPages();

    let i = pages.findIndex((p) => p.addOnId === addOnId && p.pageIndex === pageIndex);

    if (i < 0) i = pages.findIndex((p) => p.addOnId === addOnId);

    if (i >= 0) editor.activePage = (editor.rendered?.pages.length || 0) + i;

    hooks.redraw?.();

}

// Is the large preview showing one of this add-on's pages?

function viewingAddOn(addOnId) {

    const first = editor.rendered?.pages.length || 0;

    return addOnPreviewPages()[editor.activePage - first]?.addOnId === addOnId;

}

// The "+N more" / "Show fewer" tile at the end of a design list, built like a design option
// (title, empty price line, preview-sized box) so it lines up with them in the grid.
// onToggle: called on click. Returns the tile, with update(expanded, hiddenCount).

function makeMoreDesignsTile(onToggle) {

    const tile = document.createElement("button");

    tile.type = "button";

    tile.className = "addon-design-option addon-design-more";

    const title = document.createElement("span");

    const price = document.createElement("span");

    price.className = "dropdown-price";

    const box = document.createElement("div");

    box.className = "addon-design-preview addon-design-more-box";

    const count = document.createElement("span");

    count.className = "addon-design-more-count";

    box.append(count);

    tile.append(title, price, box);

    tile.addEventListener("click", onToggle);

    tile.update = (expanded, hiddenCount) => {

        title.textContent = expanded ? "Show fewer" : "More designs";

        count.textContent = expanded ? "\u2212" : `+${hiddenCount}`;

        tile.setAttribute("aria-expanded", String(expanded));

        tile.setAttribute("aria-label", expanded

            ? "Show fewer designs"

            : `Show ${hiddenCount} more design${hiddenCount === 1 ? "" : "s"}`);

    };

    return tile;

}

// Shows or hides a section's content together with the <h4> heading right before it.

function setAddOnSectionVisible(container, visible) {

    container.hidden = !visible;

    const heading = container.previousElementSibling;

    if (heading?.tagName === "H4") heading.hidden = !visible;

}

async function renderAddOnSelection(addOn, state, fieldsContainer) {

    const design = addOn.designs.find((d) => d.id === state.design);

    fieldsContainer.replaceChildren();

    if (!design || !design.pages?.length) {

        setAddOnSectionVisible(fieldsContainer, false);

        state.rendered = null;

        return;

    }

    // Keep wording separate for each design.

    if (!state.wordingByDesign[state.design]) {

        state.wordingByDesign[state.design] = {};

    }

    const wording = state.wordingByDesign[state.design];

    try {

        // Drawn off-screen, like the invitation: the main preview shows copies of these pages.

        state.rendered = await renderInvitation({

            invitation: { pages: design.pages },

            target: document.createElement("div"),

            wording,

            styles: state.fieldStyles,

            extraLines: state.extraLines,

            removedFields: state.removedFields,

            options: {}

        });

        // The colors fit this add-on's color option (as the invitation's fit its design option).
        syncPalette(state.colors);
        updateRenderedWording(state.rendered, wording, state.fieldStyles, state.extraLines);

        state.fieldsEl = fieldsContainer;

        buildAddOnWordingFields(state, state.rendered, wording, fieldsContainer);

        buildAddOnColors(state);

        hooks.autofill?.();   // fill this design's date and time lines

    } catch (error) {

        state.rendered = null;   // no page in the main preview

        console.error(`Could not render ${addOn.title}:`, error);

    }

    // Only show "Personalize this add-on" if there is something in it.

    setAddOnSectionVisible(fieldsContainer, fieldsContainer.childElementCount > 0);

}

// The wording of the chosen design (kept separately for each design).
function wordingOf(state) {
    return (state.wordingByDesign[state.design] ||= {});
}

// Added and removed lines belong to a design's own lines, so each design keeps its own.
function copyLines(raw) {
    const out = {};
    for (const [designId, l] of Object.entries(raw || {})) {
        out[designId] = { extraLines: [...(l?.extraLines || [])], removedFields: [...(l?.removedFields || [])] };
    }
    return out;
}

function linesOf(state) {
    return (state.linesByDesign[state.design || "default"] ||= { extraLines: [], removedFields: [] });
}

// state.extraLines / state.removedFields always mean the chosen design's.
function addLineAccess(state) {
    Object.defineProperties(state, {
        extraLines: {
            get() { return linesOf(state).extraLines; },
            set(v) { linesOf(state).extraLines = v; },
            enumerable: false
        },
        removedFields: {
            get() { return linesOf(state).removedFields; },
            set(v) { linesOf(state).removedFields = v; },
            enumerable: false
        }
    });
}

// The shape color-palette.js and font-size-scale.js expect (the editor's), pointed at one add-on.
// selection.design is the add-on's own color option, so "Black + One Color" etc. work the same.
function makeColorState(state) {
    return {
        get selection() { return { design: state.colorOption }; },
        get rendered() { return state.rendered; },
        get fieldStyles() { return state.fieldStyles; },
        get removedFields() { return state.removedFields; },
        get palette() { return state.palette; },
        set palette(v) { state.palette = v; },
        get setAsideColors() { return state.setAsideColors; },
        set setAsideColors(v) { state.setAsideColors = v; },
        get fontMap() { return state.fontMap; },
        set fontMap(v) { state.fontMap = v; }
    };
}

// The line model line-manager.js's helpers work on.
function lineModel(state) {
    return {
        get extraLines() { return state.extraLines; },
        set extraLines(v) { state.extraLines = v; },
        get removedFields() { return state.removedFields; },
        set removedFields(v) { state.removedFields = v; },
        get styles() { return state.fieldStyles; },
        get wording() { return wordingOf(state); }
    };
}

const changed = () => document.dispatchEvent(new Event("draft:changed"));

// Puts this add-on's wording and styles into its pages and draws the preview again.
function redrawAddOn(state) {
    if (!state.rendered) return;
    updateRenderedWording(state.rendered, wordingOf(state), state.fieldStyles, state.extraLines);
    hooks.redraw?.();   // the main preview shows copies, so draw them again
}

function rebuildAddOnFields(state) {
    if (state.fieldsEl && state.rendered) {
        buildAddOnWordingFields(state, state.rendered, wordingOf(state), state.fieldsEl);
    }
}

// Adds, removes or restores a line, then draws the design again (its lines move to make room).
async function lineAction(state, action) {
    const result = action(lineModel(state));
    if (state.def) await renderAddOnSelection(state.def, state, state.fieldsEl);
    hooks.redraw?.();
    if (result?.id) {
        const input = state.fieldsEl?.querySelector(`[data-field="${CSS.escape(result.id)}"]`);
        input?.focus();
        input?.select();
    }
    changed();
}

// The wording lines: the same controls as the invitation's (Hebrew keyboard, Advanced, add / remove lines).
function buildAddOnWordingFields(state, rendered, wording, container) {
    container.replaceChildren();

    if (!rendered?.fields?.length) return;

    if (!state.revealedHiddenFieldIdsByDesign) state.revealedHiddenFieldIdsByDesign = {};
    const designId = state.design || "default";
    if (!(state.revealedHiddenFieldIdsByDesign[designId] instanceof Set)) {
        state.revealedHiddenFieldIdsByDesign[designId] = new Set(state.revealedHiddenFieldIdsByDesign[designId] || []);
    }
    const revealed = state.revealedHiddenFieldIdsByDesign[designId];

    const removed = state.removedFields;
    const pages = rendered.pages || [];
    // One heading per page when the design has several, like the invitation.
    const sections = pages.length > 1 ? createPageSections(container, pages.map((p) => p.page.label)) : [container];

    renderFieldsWithHiddenGroups({
        // The RSVP link name is typed in the Online RSVP section (rsvp-editor.js), not here.
        fields: rendered.fields.filter((f) => f.id !== SLUG_FIELD && !removed.includes(f.id)),
        sectionFor: (f) => sections[f.occurrences[0]?.pageIndex ?? 0] || sections[0],
        revealed,
        rebuild: () => rebuildAddOnFields(state),
        buildField: (f) => createFieldControl(f, {
            value: wording[f.id] ?? f.defaultValue ?? "",
            onFocus: () => showAddOnField(state.addOnId, f),
            onInput: (v) => { wording[f.id] = v; redrawAddOn(state); },
            styles: state.fieldStyles,
            onStyleChange: () => redrawAddOn(state),
            designOption: state.colorOption,
            palette: activePalette(state.colors),
            // The font this line follows: this add-on's Text style choice for its page, else the template's.
            cardFont: (field, orig) => {
                const file = rendered.pages[field.occurrences[0]?.pageIndex ?? 0]?.page.file;
                return chosenFont(state.fontMap || {}, orig, file) || orig;
            },
            lines: {
                isExtra: state.extraLines.some((e) => e.id === f.id),
                add: (position) => lineAction(state, (m) => addLineTo(m, f.id, position)),
                remove: () => lineAction(state, (m) => { removeLineFrom(m, f.id); revealed.delete(f.id); }),
                removeTemplate: () => lineAction(state, (m) => { hideTemplateLine(m, f.id); revealed.delete(f.id); })
            }
        })
    });

    renderRemovedLines({
        sections,
        fields: rendered.fields,
        removed,
        onRestore: (id) => lineAction(state, (m) => restoreTemplateLine(m, id))
    });
}

// The add-on's Colors panel: a palette for limited color options ("Black + One Color"…),
// else a free color picker, the same as the invitation's.
function buildAddOnColors(state) {
    const box = state.colorsEl;
    if (!box) return;
    box.replaceChildren();
    if (!state.rendered) return;

    const onChange = (final) => {
        redrawAddOn(state);
        if (final) {
            rebuildAddOnFields(state);   // the swatches in each Advanced panel
            changed();
        }
    };
    const palette = resolvedPalette(state.colors);
    if (palette?.length) box.append(buildPaletteControls(state.colors, onChange));
    else if (palette === null) box.append(buildFreeColorControls(state.colors, onChange));
}

// "+$0.15 / card, +$25.00 / order" (the difference from the current choice).
function priceChange(perUnit, flat) {
    const EPS = 0.000001;
    const parts = [];
    if (Math.abs(perUnit) > EPS) parts.push(`${perUnit > 0 ? "+" : "\u2212"}${money(Math.abs(perUnit))} / card`);
    if (Math.abs(flat) > EPS) parts.push(`${flat > 0 ? "+" : "\u2212"}${money(Math.abs(flat))} / order`);
    return parts.join(", ");
}

// "Color option" dropdown, built like the invitation's option dropdowns, with each option's price.
function buildColorOptionDropdown(addOn, state, onPriceChange) {
    const wrapper = document.createElement("div");
    wrapper.className = "option-price-group";

    const heading = document.createElement("label");
    heading.textContent = "Color option";

    const dropdown = document.createElement("div");
    dropdown.className = "custom-price-dropdown";

    const trigger = document.createElement("button");
    trigger.type = "button";
    trigger.className = "custom-price-trigger";
    trigger.setAttribute("aria-expanded", "false");

    const menu = document.createElement("div");
    menu.className = "custom-price-menu";
    menu.hidden = true;

    const closeMenu = () => {
        menu.hidden = true;
        trigger.setAttribute("aria-expanded", "false");
    };

    function updateTrigger() {
        const name = document.createElement("span");
        name.textContent = state.colorOption;
        const price = document.createElement("span");
        price.className = "dropdown-price price-neutral";
        trigger.replaceChildren(name, price);
    }

    function updateMenu() {
        menu.replaceChildren();
        const now = addOnColorFees(addOn, state.colorOption);
        addOnColorOptions(addOn).forEach((value) => {
            const fees = addOnColorFees(addOn, value);
            const perUnit = fees.perUnit - now.perUnit;
            const flat = fees.flat - now.flat;
            const up = perUnit > 0.000001 || flat > 0.000001;
            const down = perUnit < -0.000001 || flat < -0.000001;

            const option = document.createElement("button");
            option.type = "button";
            option.className = "custom-price-option";

            const name = document.createElement("span");
            name.textContent = value;
            const price = document.createElement("span");
            price.className = "dropdown-price " +
                (up && !down ? "price-increase" : down && !up ? "price-decrease" : "price-neutral");
            price.textContent = priceChange(perUnit, flat);
            option.append(name, price);

            option.addEventListener("click", () => {
                closeMenu();
                if (value === state.colorOption) return;
                state.colorOption = value;
                updateTrigger();
                // Fit the colors to the new option, then show it.
                syncPalette(state.colors);
                redrawAddOn(state);
                rebuildAddOnFields(state);
                buildAddOnColors(state);
                onPriceChange();
                changed();
            });
            menu.append(option);
        });
    }

    trigger.addEventListener("click", () => {
        const opening = menu.hidden;
        if (opening) updateMenu();
        menu.hidden = !opening;
        trigger.setAttribute("aria-expanded", String(opening));
    });
    document.addEventListener("click", (event) => {
        if (!dropdown.contains(event.target)) closeMenu();
    });

    updateTrigger();
    dropdown.append(trigger, menu);
    heading.append(dropdown);
    wrapper.append(heading);
    return wrapper;
}

// The preview copies of one add-on's pages (its thumbnails, and the large preview when it shows one).
function addOnPreviewSvgs(addOnId) {
    const first = editor.rendered?.pages.length || 0;
    const pages = addOnPreviewPages();
    const thumbs = document.querySelectorAll("#pageThumbs .thumb-frame");
    const out = [];
    pages.forEach((p, i) => {
        if (p.addOnId !== addOnId) return;
        const svg = svgOf(thumbs[first + i]);
        if (svg) out.push(svg);
    });
    if (pages[editor.activePage - first]?.addOnId === addOnId) {
        const svg = svgOf($("#largePreview"));
        if (svg) out.push(svg);
    }
    return out;
}

// The add-on's own Text style menu: fonts per page, size and spacing, the same as the invitation's.
function createAddOnFontPanel(state, host) {
    const redraw = (final = true) => {
        redrawAddOn(state);
        if (final) {
            rebuildAddOnFields(state);   // so each line's Advanced size box shows its new size
            changed();
        }
    };
    return createFontPanel({
        host,
        layout: "dropdown",
        label: "Text style",
        getSvgs: () => addOnPreviewSvgs(state.addOnId),
        state: state.colors,   // holds .fontMap
        isLocked: (node) => {
            const id = node.closest("[data-field]")?.dataset.field;
            return !!(id && state.fieldStyles[id]?.fontFamily);
        },
        onChange: changed,
        onPageUse: (file) => {
            const first = editor.rendered?.pages.length || 0;
            const i = addOnPreviewPages().findIndex((p) =>
                p.addOnId === state.addOnId && state.rendered?.pages[p.pageIndex]?.page.file === file);
            if (i >= 0 && editor.activePage !== first + i) {
                editor.activePage = first + i;
                hooks.redraw?.();
            }
        },
        sizeControl: fontSizeControl(state.colors, () => redraw(true)),
        spacingControl: fontSpacingControl(state.colors, (final) => redraw(final)),
        roomControl: fontRoomControl(state.colors, (final) => redraw(final))
    });
}

// Applies every add-on's Text style to its preview pages. preview.js calls this after each redraw.
export function syncAddOnFonts(force = false) {
    return Promise.all(Object.values(editor.selectedAddOns || {}).map((s) => s.fontPanel?.sync(force)));
}


function buildAddOnCustomFields(addOn, state, container) {

    container.replaceChildren();

    const customFields = Array.isArray(addOn.customFields) ? addOn.customFields : [];

    customFields.forEach((field) => {

        const wrapper = document.createElement("div");

        wrapper.className = "field-control-wrap";

        const label = document.createElement("label");

        label.className = "field-control";

        label.textContent = field.label + (field.required ? " *" : "");

        const input = field.type === "textarea" ? document.createElement("textarea") : document.createElement("input");

        input.dataset.customField = field.id;

        input.placeholder = field.placeholder || "";

        input.value = state.customInfo[field.id] || "";

        if (field.required) input.required = true;

        input.addEventListener("input", () => {

            state.customInfo[field.id] = input.value;

        });

        label.appendChild(input);

        wrapper.appendChild(label);

        container.appendChild(wrapper);

    });

}

// ---------------------------------------------------------------------------

// Date & times autofill for add-ons.

// The editor's "Date & times" picker also fills add-on lines tagged with data-autofill.

// ---------------------------------------------------------------------------

const autofillTargets = new Map(); // picker id -> { state, fieldId }

const autofillOf = (f) => f.occurrences.map((o) => o.node?.getAttribute?.("data-autofill")).find(Boolean);

// The add-on lines the picker should fill, for every add-on's chosen design.

export function addOnAutofillTargets() {

    autofillTargets.clear();

    const out = [];

    for (const addOn of editor.availableAddOns) {

        const state = editor.selectedAddOns[addOn.id];

        if (!state?.rendered || !state.enabled) continue;   // only add-ons the customer added

        state.rendered.fields.forEach((f) => {

            if (state.removedFields.includes(f.id) || state.extraLines.some((e) => e.id === f.id)) return;

            const template = autofillOf(f);

            if (!template) return;

            const id = `addon__${addOn.id}__${f.id}`; // never the same as an invitation line

            autofillTargets.set(id, { state, fieldId: f.id });

            out.push({ id, label: `${addOn.title}: ${f.label}`, maxLength: f.maxLength, template });

        });

    }

    return out;

}

// Stores a value the picker made for an add-on line. Returns false if it isn't an add-on line.

export function setAddOnField(id, value) {

    const t = autofillTargets.get(id);

    if (!t) return false;

    const { state, fieldId } = t;

    const wording = (state.wordingByDesign[state.design] ||= {});

    wording[fieldId] = value;

    const input = state.fieldsEl?.querySelector(`[data-field="${CSS.escape(fieldId)}"]`);

    if (input) input.value = value; // only there if the customer opened the hidden fields

    return true;

}

// Puts every add-on's current wording into its pages. Call before drawPages(), which copies them.

export function redrawAddOns() {

    for (const state of Object.values(editor.selectedAddOns)) {

        if (state.rendered) updateRenderedWording(state.rendered, wordingOf(state), state.fieldStyles, state.extraLines);

    }

}
