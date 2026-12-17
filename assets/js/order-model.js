import { editor, invitationId } from "./editor-state.js";
import { $, esc } from "./dom.js";
import { getQuantityOptions } from "./pricing.js";
import { placementPages } from "./monogram.js";
import { showReview } from "./review-flow.js";

export function initReviewButton() { 
        $("#reviewButton").addEventListener("click", () => {
    const name = $("#customerName").value.trim();
    const email = $("#customerEmail").value.trim();
    const qty = Number($("#quantity").value);

    const validQuantities = getQuantityOptions(editor.invitation);

    if (
        !name ||
        !email ||
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
        !Number.isInteger(qty) ||
        !validQuantities.includes(qty)
    ) {
        alert("Enter your name, a valid email, and select one of the available quantities.");
        return;
    }

    // Validate enabled add-ons.
    for (const [addOnId, state] of Object.entries(editor.selectedAddOns)) {
        if (!state.enabled) continue;

        const addOn = editor.availableAddOns.find((a) => a.id === addOnId);
        if (!addOn) continue;

        const wording = state.wordingByDesign?.[state.design] || {};

        // Validate required template wording.
        if (state.rendered) {
            for (const field of state.rendered.fields) {
                if (!field.required) continue;

                const value = wording[field.id] ?? field.defaultValue ?? "";

                if (!String(value).trim()) {
                    alert(`Please complete "${field.label}" for ${addOn.title}.`);
                    return;
                }
            }
        }

        // Validate extra information, such as a return address.
        for (const field of addOn.customFields || []) {
            if (!field.required) continue;

            if (!String(state.customInfo?.[field.id] || "").trim()) {
                alert(`Please enter "${field.label}" for ${addOn.title}.`);
                return;
            }
        }
    }

    // Collect selected add-ons BEFORE building the summary.
    const orderAddOns = Object.entries(editor.selectedAddOns)
        .filter(([addOnId, state]) => state.enabled)
        .map(([addOnId, state]) => ({
            addOnId,
            quantity: Number(state.quantity),
            designId: state.design,
            wording: state.wordingByDesign?.[state.design] || {},
            customInfo: { ...(state.customInfo || {}) }
        }));

    // Build order summary.
    const summary = {
        Invitation: editor.invitation.title,
        Format: editor.selection.format,
        Paper: editor.selection.paper,
        Design: editor.selection.design,
        Quantity: qty,
        Name: name,
        Email: email,
        Phone: $("#customerPhone").value,
        Notes: $("#orderNotes").value,
        Estimate: $("#estimate").textContent,
        Monogram: placementPages(editor.mono).length
            ? "Yes — " + placementPages(editor.mono).map((i) => editor.rendered.pages[i]?.page.label || `Page ${i + 1}`).join(", ")
            : "None",
        };

    summary["Add-ons"] = orderAddOns.length
        ? orderAddOns
              .map((addOn) => {
                  const definition = editor.availableAddOns.find((a) => a.id === addOn.addOnId);

                  const design = definition?.designs.find((d) => d.id === addOn.designId);

                  return `${definition?.title || addOn.addOnId} — ${design?.title || ""} — Quantity: ${addOn.quantity}`;
              })
              .join("; ")
        : "None";

    // Save pending order.
    window.pendingOrder = {
        invitationId: editor.invitation.id,     // a pairing: the design it's priced as
        mix: editor.invitation.mix || null,     // { english, hebrew } for Mix & Match
        selection: editor.selection,
        wording: editor.wording,
        fieldStyles: { ...editor.fieldStyles },
        fontMap: { ...(editor.fontMap || {}) },
        quantity: qty,
        addOns: orderAddOns,
        customer: {
            name,
            email,
            phone: $("#customerPhone").value,
            notes: $("#orderNotes").value
        },
        extraLines: editor.extraLines.map((e) => ({ ...e })),
        removedFields: [...editor.removedFields]
    };

    $("#reviewSummary").innerHTML =
        "<dl>" +
        Object.entries(summary)
            .map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`)
            .join("") +
        "</dl>";

    showReview();
});

}