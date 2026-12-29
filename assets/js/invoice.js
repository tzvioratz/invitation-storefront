//invoice/js

import { editor } from "./editor-state.js";
import { $ } from "./dom.js";
import { calculateEstimate, getQuantityOptions, calculateAddOnTotal, money } from "./pricing.js";
import { updateQuantityOptionPrices } from "./options-panel.js";

export function updatePrice() {
    if (!editor.invitation) return;
    updateQuantityOptionPrices();
    const qty = Number($("#quantity").value);
    const invoice = $("#orderInvoice");

    const liveTotal = document.getElementById("liveOrderTotalAmount");

    // Validate quantity.
    if (!getQuantityOptions(editor.invitation).includes(qty)) {
        $("#estimate").textContent = "Estimated order total: —";
        $("#unitEstimate").textContent = "";

        if (invoice) {
            invoice.replaceChildren();

            const message = document.createElement("p");
            message.className = "muted";
            message.textContent = "Select a quantity to see your invoice.";

            invoice.appendChild(message);
        }

        if (liveTotal) liveTotal.textContent = "—";

        return;
    }

    // Calculate invitation price.
    const invitationTotal = calculateEstimate(editor.invitation, editor.selection, qty);

    let addOnTotal = 0;

    const invoiceItems = []; // must come first

    // Invitation line item (replacement block starts here).
    const designBaseFee = Number(editor.invitation.designBaseFees?.[editor.selection.design] || 0);
    const cardsTotal = invitationTotal - designBaseFee;

    invoiceItems.push({
        title: editor.invitation.title,
        description: `${qty} invitations · ${money(cardsTotal / qty)} each`,
        price: cardsTotal
    });

    if (designBaseFee > 0) {
        invoiceItems.push({
            title: "Design fee",
            description: editor.selection.design,
            price: designBaseFee
        });
    }

    // Calculate each selected add-on separately.
    for (const [addOnId, state] of Object.entries(editor.selectedAddOns)) {
        if (!state.enabled) continue;

        const addOn = editor.availableAddOns.find((a) => a.id === addOnId);
        if (!addOn) continue;

        const design = addOn.designs?.find((d) => d.id === state.design);

        const itemTotal = calculateAddOnTotal(addOn, design, state.quantity, state.colorOption);

        addOnTotal += itemTotal;

        invoiceItems.push({
            title: addOn.title,
            description: `${state.quantity} units` + (design ? ` · ${design.title}` : "") +
                (state.colorOption ? ` · ${state.colorOption}` : ""),
            price: itemTotal
        });
    }

    // Calculate grand total.
    const total = invitationTotal + addOnTotal;

    // Update the floating total.
    if (liveTotal) {
        liveTotal.textContent = money(total);
    }

    // Update the existing estimate text for order review.
    $("#estimate").textContent = "Estimated order total: " + money(total);

    $("#unitEstimate").textContent = money(invitationTotal / qty) + " average per invitation, not including add-ons";

    // Build the itemized invoice.
    if (!invoice) return;
    
    document.dispatchEvent(new Event("draft:changed"));

    invoice.replaceChildren();

    // Invoice heading.
    const heading = document.createElement("h3");
    heading.className = "invoice-heading";
    heading.textContent = "Order Summary";

    invoice.appendChild(heading);

    // Invoice items.
    invoiceItems.forEach((item) => {
        const row = document.createElement("div");
        row.className = "invoice-item";

        const details = document.createElement("div");
        details.className = "invoice-item-details";

        const title = document.createElement("strong");
        title.className = "invoice-item-title";
        title.textContent = item.title;

        const description = document.createElement("span");
        description.className = "invoice-item-description";
        description.textContent = item.description;

        details.append(title, description);

        const price = document.createElement("strong");
        price.className = "invoice-item-price";
        price.textContent = money(item.price);

        row.append(details, price);

        invoice.appendChild(row);
    });

    // Divider.
    const divider = document.createElement("div");
    divider.className = "invoice-divider";

    invoice.appendChild(divider);

    // Grand total.
    const totalRow = document.createElement("div");
    totalRow.className = "invoice-total";

    const totalLabel = document.createElement("strong");
    totalLabel.textContent = "Total";

    const totalAmount = document.createElement("strong");
    totalAmount.className = "invoice-total-amount";
    totalAmount.textContent = money(total);

    totalRow.append(totalLabel, totalAmount);

    invoice.appendChild(totalRow);
}