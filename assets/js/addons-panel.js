//addons-panel.js

import { editor, hooks, invitationId } from "./editor-state.js";



import { $ } from "./dom.js";



import { renderInvitation, updateRenderedWording, centerAnchoredText } from "./template-renderer.js";



import { calculateAddOnTotal, money } from "./pricing.js";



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

        };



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

                const total = calculateAddOnTotal(addOn, currentDesign, qty);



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



            const total = calculateAddOnTotal(addOn, currentDesign, state.quantity);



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



                const candidateTotal = calculateAddOnTotal(addOn, candidateDesign, state.quantity);



                // Show the actual total price, not the difference.



                priceElement.textContent = money(candidateTotal);



                priceElement.classList.remove("price-increase", "price-decrease", "price-neutral");

            }

        }



        updateAddOnPriceDisplays();



        configuration.append(

            quantityLabel,



            designHeading,



            designsContainer,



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



            options: {}

        });



        state.fieldsEl = fieldsContainer;

        buildAddOnWordingFields(state, state.rendered, wording, fieldsContainer);

        hooks.autofill?.();   // fill this design's date and time lines

    } catch (error) {

        state.rendered = null;   // no page in the main preview



        console.error(`Could not render ${addOn.title}:`, error);

    }



    // Only show "Personalize this add-on" if there is something in it.



    setAddOnSectionVisible(fieldsContainer, fieldsContainer.childElementCount > 0);

}



function buildAddOnWordingFields(state, rendered, wording, container) {

    container.replaceChildren();



    if (!rendered?.fields?.length) {

        return;

    }



    if (!state.revealedHiddenFieldIdsByDesign) {

        state.revealedHiddenFieldIdsByDesign = {};

    }



    const designId = state.design || "default";



    if (!state.revealedHiddenFieldIdsByDesign[designId]) {

        state.revealedHiddenFieldIdsByDesign[designId] = new Set();

    }



    const revealedIds = state.revealedHiddenFieldIdsByDesign[designId];



    // The RSVP link name is typed in the Online RSVP section (rsvp-editor.js), not here.
    const fields = rendered.fields.filter((field) => field.id !== SLUG_FIELD);
    const hiddenGroups = getHiddenFieldGroups(fields);



    const hiddenGroupByField = new Map();



    hiddenGroups.forEach((group) => {

        group.forEach((field) => {

            hiddenGroupByField.set(field, group);

        });

    });



    fields.forEach((field) => {

        if (field.hiddenFromEditor && !revealedIds.has(field.id)) {

            const group = hiddenGroupByField.get(field);



            if (group[0] === field) {

                const button = document.createElement("button");



                button.type = "button";



                button.className = "show-more-fields";



                button.textContent = `+ Show ${group.length} hidden field${group.length === 1 ? "" : "s"}`;



                button.addEventListener("click", () => {

                    group.forEach((groupField) => {

                        revealedIds.add(groupField.id);

                    });



                    buildAddOnWordingFields(

                        state,



                        rendered,



                        wording,



                        container

                    );

                });



                container.appendChild(button);

            }



            return;

        }



        const fieldWrap = document.createElement("div");



        fieldWrap.className = "field-control-wrap";



        if (field.hiddenFromEditor) {

            fieldWrap.classList.add("field-revealed");

        }



        const label = document.createElement("label");



        label.className = "field-control";



        label.textContent = field.label + (field.required ? " *" : "");



        const input = field.multiline ? document.createElement("textarea") : document.createElement("input");



        input.dataset.field = field.id;



        input.placeholder = field.placeholder;



        input.maxLength = field.maxLength;



        input.value = wording[field.id] ?? field.defaultValue ?? "";



        if (field.required) {

            input.required = true;

        }



        input.addEventListener("input", () => {

            wording[field.id] = input.value;



            updateRenderedWording(rendered, wording);



            hooks.redraw?.();   // the main preview shows copies, so draw them again

        });



        input.addEventListener("focus", () => showAddOnField(state.addOnId, field));



        label.appendChild(input);



        fieldWrap.appendChild(label);



        container.appendChild(fieldWrap);

    });



    // One hide button for all revealed fields in this add-on design.



    const revealedFields = fields.filter((field) => field.hiddenFromEditor && revealedIds.has(field.id));



    if (revealedFields.length) {

        const hideButton = document.createElement("button");



        hideButton.type = "button";



        hideButton.className = "hide-revealed-fields";



        hideButton.textContent = "Hide optional fields";



        hideButton.addEventListener("click", () => {

            revealedFields.forEach((field) => {

                revealedIds.delete(field.id);

            });



            buildAddOnWordingFields(

                state,



                rendered,



                wording,



                container

            );

        });



        container.appendChild(hideButton);

    }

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

        if (state.rendered) updateRenderedWording(state.rendered, state.wordingByDesign[state.design] || {});

    }

}
