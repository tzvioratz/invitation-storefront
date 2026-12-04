import { editor } from "./editor-state.js";
import { $ } from "./dom.js";
import { CONFIG } from "./config.js";
import { uploadMonogram, serializeMonogram, placementPages } from "./monogram.js";

const HOME_URL = new URL("../", location.href).href;

function setOverlayOpen(open) {
    document.body.classList.toggle("order-overlay-open", open);
}

export function showReview() {
    const panel = $("#reviewPanel");
    $("#submitStatus").textContent = "";
    panel.hidden = false;
    panel.scrollTop = 0;
    setOverlayOpen(true);
    panel.setAttribute("tabindex", "-1");
    panel.focus();
}

function hideReview() {
    $("#reviewPanel").hidden = true;
    setOverlayOpen(false);
}

let orderState = null;

function showOrderState(kind, reference) {
    if (!orderState) {
        orderState = document.createElement("div");
        orderState.className = "order-state";
        orderState.setAttribute("role", "status");
        orderState.setAttribute("aria-live", "polite");
        document.body.append(orderState);
    }

    const box = document.createElement("div");
    box.className = "order-state-box";

    if (kind === "loading") {
        const spinner = document.createElement("div");
        spinner.className = "order-spinner";

        const text = document.createElement("p");
        text.textContent = "Submitting your order…";

        box.append(spinner, text);
    } else {
        const title = document.createElement("h2");
        title.textContent = "Order request received";

        const ref = document.createElement("p");
        ref.innerHTML = "Reference: <strong></strong>";
        ref.querySelector("strong").textContent = reference;

        const note = document.createElement("p");
        note.textContent =
            `We will email you a proof within 72 hours for approval. 
            Printing begins only after approval and payment.
            Price does not include delivery or shipping fees.`;

        const startOver = document.createElement("button");
        startOver.type = "button";
        startOver.className = $("#submitOrder").className;
        startOver.textContent = "Start over";
        startOver.addEventListener("click", () => { location.href = HOME_URL; });

        box.append(title, ref, note, startOver);
    }

    orderState.replaceChildren(box);
    orderState.hidden = false;
    setOverlayOpen(true);
}

function hideOrderState() {
    if (orderState) orderState.hidden = true;
}

export function initReviewFlow() { 
    // Move the review panel to the end of <body> so it can cover the whole screen.
$("#reviewPanel").classList.add("review-overlay");
document.body.append($("#reviewPanel"));

// Make "Continue editing" look like the Submit button.
$("#editOrder").className = $("#submitOrder").className;
$("#editOrder").textContent = "Continue editing";

// Put both buttons in one row so they can be spaced and centered.
const reviewActions = document.createElement("div");
reviewActions.className = "review-actions";
$("#editOrder").before(reviewActions);
reviewActions.append($("#editOrder"), $("#submitOrder"));


$("#editOrder").addEventListener("click", hideReview);
$("#submitOrder").addEventListener("click", async () => {
    const status = $("#submitStatus");
    status.textContent = "";
    $("#submitOrder").disabled = true;

    $("#reviewPanel").hidden = true;   // the page stays locked; the loader takes over
    showOrderState("loading");

    try {
        if (!CONFIG.backendUrl || CONFIG.backendUrl.includes("REPLACE_WITH"))
            throw new Error("The order backend has not been configured. No order was submitted.");
        
 if (editor.mono && placementPages(editor.mono).length && !editor.mono.fileId) {
    await uploadMonogram(editor.mono, { scriptUrl: CONFIG.backendUrl });
}
window.pendingOrder.monogram = serializeMonogram(editor.mono);   // '' when it's on no page

        const response = await fetch(CONFIG.backendUrl, {
            method: "POST",
            headers: { "Content-Type": "text/plain;charset=utf-8" },
            body: JSON.stringify(window.pendingOrder)
        });

        const result = await response.json();

        if (!result.success || !result.reference)
            throw new Error(result.error || "The server did not confirm the order.");
        
        editor.draft?.clear();

        showOrderState("done", result.reference);
    } catch (e) {
        // Back to the review screen so they can try again.
        hideOrderState();
        $("#reviewPanel").hidden = false;
        status.textContent =
            `We could not confirm your order: ${e.message}. Please try again or contact the business. Do not assume your request was received.`;
    } finally {
        $("#submitOrder").disabled = false;
    }
});
}