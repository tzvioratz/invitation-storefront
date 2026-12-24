import { editor, hooks, invitationId } from "./editor-state.js";



import { $ } from "./dom.js";



import { renderInvitation, updateRenderedWording, centerAnchoredText } from "./template-renderer.js";



import { calculateAddOnTotal, money } from "./pricing.js";



import { isAddOnAvailableForInvitation } from "./addons-data.js";



import { getHiddenFieldGroups } from "./field-discovery.js";
import { SLUG_FIELD } from "./rsvp.js";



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



        function setEnabled(enabled) {

            state.enabled = enabled;



            yesButton.classList.toggle("active", enabled);



            noButton.classList.toggle("active", !enabled);



            yesButton.setAttribute("aria-pressed", String(enabled));



            noButton.setAttribute("aria-pressed", String(!enabled));



            configuration.hidden = !enabled;



            if (enabled) centerAnchoredText(configuration);



            hooks.updatePrice();

            

            hooks.autofill?.();   // add (or take away) this add-on's dates and times in the picker

            

        }



        // A click isn't an input event, so tell drafts and live links about the change.
        const changed = () => document.dispatchEvent(new Event("draft:changed"));

        yesButton.addEventListener("click", () => { setEnabled(true); changed(); });



        noButton.addEventListener("click", () => { setEnabled(false); changed(); });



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



            radio.addEventListener("change", async () => {

                if (!radio.checked) return;



                state.design = design.id;



                // Render the newly selected design and its editable fields.



                await renderAddOnSelection(addOn, state, selectedPreview, fieldsContainer);



                updateAddOnPriceDisplays();



                hooks.updatePrice();

            });



            designLabel.append(radio, designTitle, designPrice, preview);



            designsContainer.appendChild(designLabel);

        }



        // Full preview of the selected design



        const selectedPreviewHeading = document.createElement("h4");



        selectedPreviewHeading.textContent = "Selected design preview";



        const selectedPreview = document.createElement("div");



        selectedPreview.className = "addon-selected-preview";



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



            selectedPreviewHeading,



            selectedPreview,



            fieldsHeading,



            fieldsContainer,



            customFieldsContainer

        );



        wrapper.append(heading, toggle, configuration);



        container.appendChild(wrapper);



        // Render the initially selected design.



        if (state.design) {

            await renderAddOnSelection(addOn, state, selectedPreview, fieldsContainer);

        } else {

            setAddOnSectionVisible(selectedPreview, false);



            setAddOnSectionVisible(fieldsContainer, false);

        }

    } // end of for loop

} // end of buildAddOnControls



// Shows or hides a section's content together with the <h4> heading right before it.



function setAddOnSectionVisible(container, visible) {

    container.hidden = !visible;



    const heading = container.previousElementSibling;



    if (heading?.tagName === "H4") heading.hidden = !visible;

}



async function renderAddOnSelection(addOn, state, previewContainer, fieldsContainer) {

    const design = addOn.designs.find((d) => d.id === state.design);



    previewContainer.replaceChildren();



    fieldsContainer.replaceChildren();



    if (!design || !design.pages?.length) {

        setAddOnSectionVisible(previewContainer, false);



        setAddOnSectionVisible(fieldsContainer, false);



        state.rendered = null;



        return;

    }



    setAddOnSectionVisible(previewContainer, true);



    // Keep wording separate for each design.



    if (!state.wordingByDesign[state.design]) {

        state.wordingByDesign[state.design] = {};

    }



    const wording = state.wordingByDesign[state.design];



    try {

        state.rendered = await renderInvitation({

            invitation: { pages: design.pages },



            target: previewContainer,



            wording,



            options: {}

        });



        state.fieldsEl = fieldsContainer;

        buildAddOnWordingFields(state, state.rendered, wording, fieldsContainer);

        hooks.autofill?.();   // fill this design's date and time lines

    } catch (error) {

        previewContainer.textContent = "Preview unavailable.";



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

        });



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



// Redraws every add-on preview with its current wording.

export function redrawAddOns() {

    for (const state of Object.values(editor.selectedAddOns)) {

        if (state.rendered) updateRenderedWording(state.rendered, state.wordingByDesign[state.design] || {});

    }

}
