import { editor, hooks } from "./editor-state.js";

import { $ } from "./dom.js";

import { calculateEstimate, getQuantityOptions, money, papersFor, paperAdjustmentFor, paperAfterFormatChange } from "./pricing.js";

import { syncPalette, buildPaletteControls, buildFreeColorControls } from "./color-palette.js";

import { buildSpacingControls } from "./text-spacing.js";


import { updateRenderedWording } from "./template-renderer.js";



function getOptionAdjustment(key, value) {

    // A format's price includes the paper it would end up with (formats can have
    // their own papers and paper prices).
    if (key === "format") {
        const paper = paperAfterFormatChange(editor.invitation, value, editor.selection.paper);
        return Number(editor.invitation.formatAdjustments?.[value] || 0) +
            paperAdjustmentFor(editor.invitation, value, paper);
    }



    if (key === "paper") return paperAdjustmentFor(editor.invitation, editor.selection.format, value);



    if (key === "design") return Number(editor.invitation.customizationFees?.[value] || 0);



    return 0;

}



function getOptionBaseFee(key, value) {

    if (key === "design") return Number(editor.invitation.designBaseFees?.[value] || 0);



    return 0;

}



// Combines the per-invitation change and the flat per-order change

// into one label, e.g. "+$0.25 per invitation, +$10.00 per order".

function formatOptionPriceChange(perUnit, flat) {

    const EPS = 0.000001;

    const parts = [];



    if (Math.abs(perUnit) > EPS) parts.push(formatAdjustment(perUnit));



    if (Math.abs(flat) > EPS) {

        parts.push(`${flat > 0 ? "+" : "−"}${money(Math.abs(flat))} / order`);

    }



    // Nothing changes: reuse your existing "no change" wording.

    return parts.length ? parts.join(", ") : formatAdjustment(0);

}



// Each format can offer its own papers (formatPapers column). If the chosen paper isn't
// offered by the chosen format, switch to that format's default (its first paper).
function syncPaperToFormat() {
    editor.selection.paper = paperAfterFormatChange(editor.invitation, editor.selection.format, editor.selection.paper);
}

// The font picker is added to this section by editor.js, sometimes after the options are
// built. Keep Spacing last (right below Fonts) whenever something is added after it.
let spacingWatch = null;
function keepSpacingLast(container) {
    if (spacingWatch) return;
    spacingWatch = new MutationObserver(() => {
        const spacing = container.querySelector(":scope > .spacing-group");
        if (spacing && container.lastElementChild !== spacing) container.append(spacing);
    });
    spacingWatch.observe(container, { childList: true });
}

export function buildOptions() {

    syncPaperToFormat();

    const groups = [

        ["format", "Card format", editor.invitation.formats],

        ["paper", "Paper", papersFor(editor.invitation, editor.selection.format)],

        ["design", "Design option", editor.invitation.designOptions]

    ];



    const container = $("#optionControls");

    container.replaceChildren();



    groups

        .filter((g) => g[2].length)

        .forEach(([key, label, values]) => {

            const wrapper = document.createElement("div");

            wrapper.className = "option-price-group";



            const heading = document.createElement("label");

            heading.textContent = label;



            const dropdown = document.createElement("div");

            dropdown.className = "custom-price-dropdown";



            const trigger = document.createElement("button");

            trigger.type = "button";

            trigger.className = "custom-price-trigger";

            trigger.setAttribute("aria-expanded", "false");



            const menu = document.createElement("div");

            menu.className = "custom-price-menu";

            menu.hidden = true;



            function updateMenu() {

                menu.replaceChildren();



                // Compare every option against the CURRENT selection.

                const currentAdjustment = getOptionAdjustment(key, editor.selection[key]);

                const currentBaseFee = getOptionBaseFee(key, editor.selection[key]);



                values.forEach((value) => {

                    const difference = getOptionAdjustment(key, value) - currentAdjustment;

                    const baseDifference = getOptionBaseFee(key, value) - currentBaseFee;



                    const EPS = 0.000001;

                    const up = difference > EPS || baseDifference > EPS;

                    const down = difference < -EPS || baseDifference < -EPS;



                    const option = document.createElement("button");

                    option.type = "button";

                    option.className = "custom-price-option";



                    const name = document.createElement("span");

                    name.textContent = value;



                    const price = document.createElement("span");

                    price.className =

                        "dropdown-price " +

                        (up && !down ? "price-increase" : down && !up ? "price-decrease" : "price-neutral");



                    price.textContent = formatOptionPriceChange(difference, baseDifference);



                    option.append(name, price);



                    option.addEventListener("click", () => {

                        editor.selection[key] = value;



                        updateTrigger();

                        updateMenu();

                        closeMenu();



                        if (key === "format") {

                            buildOptions(); // shows this format's papers (and its default paper)

                            hooks.refresh();

                        } else if (key === "design") {

                            buildOptions(); // shows the right number of color pickers and drops disallowed line colors

                            hooks.refresh().then(() => hooks.rebuildFields());

                        } else {

                            hooks.refresh();

                        }

                    });



                    menu.appendChild(option);

                });

            }



            function updateTrigger() {

                trigger.replaceChildren();



                const name = document.createElement("span");

                name.textContent = editor.selection[key];



                const price = document.createElement("span");

                price.className = "dropdown-price price-neutral";

                price.textContent = "";



                trigger.append(name, price);

            }



            function closeMenu() {

                menu.hidden = true;

                trigger.setAttribute("aria-expanded", "false");

            }



            trigger.addEventListener("click", () => {

                const opening = menu.hidden;



                if (opening) updateMenu();



                menu.hidden = !opening;

                trigger.setAttribute("aria-expanded", String(opening));

            });



            updateTrigger();

            updateMenu();



            dropdown.append(trigger, menu);

            document.addEventListener("click", (event) => {

                if (!dropdown.contains(event.target)) {

                    closeMenu();

                }

            });

            heading.appendChild(dropdown);

            wrapper.appendChild(heading);

            container.appendChild(wrapper);

        });

    

    const palette = syncPalette(editor);

    const onColorChange = (final) => {
        updateRenderedWording(editor.rendered, editor.wording, editor.fieldStyles, editor.extraLines);
        hooks.redraw();
        if (final) hooks.rebuildFields();   // refresh the swatches in each Advanced panel
    };

    if (palette?.length) container.append(buildPaletteControls(editor, onColorChange));
    else if (palette === null) container.append(buildFreeColorControls(editor, onColorChange));

    // The font picker lives in this section too; put it back after the rebuild.

    if (editor.fontSlot) container.append(editor.fontSlot);

    // Spacing goes right below the fonts.
    container.append(buildSpacingControls(editor, (final) => {
        updateRenderedWording(editor.rendered, editor.wording, editor.fieldStyles, editor.extraLines);
        hooks.redraw();
        if (final) hooks.rebuildFields();   // refresh the "(card)" values in each Advanced panel
    }));
    keepSpacingLast(container);

}



function formatAdjustment(amount) {

    if (amount > 0.000001) return `+${money(amount)} / invitation`;



    if (amount < -0.000001) return `−${money(Math.abs(amount))} / invitation`;



    return "";

}



export function buildQuantityOptions() {

    const quantityInput = $("#quantity");

    const trigger = $("#mainQuantityTrigger");

    const menu = $("#mainQuantityMenu");

    const dropdown = $("#mainQuantityDropdown");



    const quantities = getQuantityOptions(editor.invitation);



    quantityInput.value = quantities.includes(50) ? "50" : quantities.length ? String(quantities[0]) : "";



    function closeMenu() {

        menu.hidden = true;

        trigger.setAttribute("aria-expanded", "false");

    }



    function updateTrigger() {

        trigger.replaceChildren();



        const qty = Number(quantityInput.value);



        if (!qty) {

            trigger.textContent = "Select quantity";

            return;

        }



        const total = calculateEstimate(editor.invitation, editor.selection, qty);

        const perItem = total / qty;



        const name = document.createElement("span");

        name.textContent = qty;



        const price = document.createElement("span");

        price.className = "dropdown-price";

        price.textContent = `( $ ${total.toFixed(2)} · $ ${perItem.toFixed(2)}/each)`;



        trigger.append(name, price);

    }



    function updateMenu() {

        menu.replaceChildren();



        quantities.forEach((qty) => {

            const total = calculateEstimate(editor.invitation, editor.selection, qty);

            const perItem = total / qty;



            const option = document.createElement("button");

            option.type = "button";

            option.className = "custom-price-option";



            const name = document.createElement("span");

            name.textContent = qty;



            const price = document.createElement("span");

            price.className = "dropdown-price";

            price.textContent = `( $ ${total.toFixed(2)} · $ ${perItem.toFixed(2)}/each)`;



            option.append(name, price);



            option.addEventListener("click", () => {

                quantityInput.value = String(qty);



                updateTrigger();

                closeMenu();

                hooks.updatePrice();

            });



            menu.appendChild(option);

        });

    }



    trigger.addEventListener("click", () => {

        const opening = menu.hidden;



        if (opening) {

            updateMenu();

        }



        menu.hidden = !opening;

        trigger.setAttribute("aria-expanded", String(opening));

    });



    document.addEventListener("click", (event) => {

        if (!dropdown.contains(event.target)) {

            closeMenu();

        }

    });



    updateMenu();

    updateTrigger();

}



export function updateQuantityOptionPrices() {

    const trigger = $("#mainQuantityTrigger");

    const menu = $("#mainQuantityMenu");



    if (!trigger || !menu || !editor.invitation) return;



    const qty = Number($("#quantity").value);



    if (qty) {

        const total = calculateEstimate(editor.invitation, editor.selection, qty);

        const perItem = total / qty;



        trigger.replaceChildren();



        const name = document.createElement("span");

        name.textContent = qty;



        const price = document.createElement("span");

        price.className = "dropdown-price";

        price.textContent = `( $ ${total.toFixed(2)} · $ ${perItem.toFixed(2)}/each)`;



        trigger.append(name, price);

    }



    // Refresh all available quantity prices.

    const quantities = getQuantityOptions(editor.invitation);

    menu.replaceChildren();



    quantities.forEach((q) => {

        const total = calculateEstimate(editor.invitation, editor.selection, q);

        const perItem = total / q;



        const option = document.createElement("button");

        option.type = "button";

        option.className = "custom-price-option";



        const name = document.createElement("span");

        name.textContent = q;



        const price = document.createElement("span");

        price.className = "dropdown-price";

        price.textContent = `( $ ${total.toFixed(2)} · $ ${perItem.toFixed(2)}/each)`;



        option.append(name, price);



        option.addEventListener("click", () => {

            $("#quantity").value = String(q);



            updateQuantityOptionPrices();

            hooks.updatePrice();



            menu.hidden = true;

            trigger.setAttribute("aria-expanded", "false");

        });



        menu.appendChild(option);

    });

}

