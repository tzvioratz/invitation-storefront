//review-flow.js

import { editor } from "./editor-state.js";

import { rsvpUrl, rsvpDisplay } from "./rsvp.js";

import { $ } from "./dom.js";

import { CONFIG } from "./config.js";

import { uploadMonogram, serializeMonogram, placementPages } from "./monogram.js";

import { monogramForOrder } from "./addons-panel.js";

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

// The customer's links after ordering: their RSVP page and their private replies page.
function rsvpBox(rsvp) {
    const box = document.createElement("div");
    box.className = "order-rsvp";
    const h = document.createElement("h3");
    h.textContent = "Your online RSVP";
    box.append(h);

    if (rsvp.error) {
        const p = document.createElement("p");
        p.textContent = `We couldn't set up your RSVP page yet (${rsvp.error}). We'll be in touch about it; your order is fine.`;
        box.append(p);
        return box;
    }

    const site = String(CONFIG.siteUrl || location.origin).replace(/\/+$/, "");
    const hostUrl = `${site}/rsvp-host/?e=${rsvp.slug}&t=${rsvp.token}`;
    const row = (label, url, shown, note) => {
        const p = document.createElement("p");
        const a = Object.assign(document.createElement("a"), {
            href: url,
            target: "_blank",
            rel: "noopener",
            textContent: shown
        });
        const copy = Object.assign(document.createElement("button"), {
            type: "button",
            className: "text-button",
            textContent: "Copy"
        });
        copy.addEventListener("click", async () => {
            try {
                await navigator.clipboard.writeText(url);
                copy.textContent = "Copied";
            } catch {
                window.prompt("Copy this link:", url);
            }
            setTimeout(() => {
                copy.textContent = "Copy";
            }, 1500);
        });
        p.append(
            Object.assign(document.createElement("strong"), { textContent: label }),
            document.createElement("br"),
            a,
            " ",
            copy
        );
        if (note)
            p.append(
                document.createElement("br"),
                Object.assign(document.createElement("small"), { textContent: note })
            );
        return p;
    };
    box.append(
        row(
            "Guests reply at",
            rsvpUrl(rsvp.slug),
            rsvpDisplay(rsvp.slug),
            "It's live now. The QR code on your card goes here."
        )
        //row("Your private replies page", hostUrl, "Open your RSVP list", "Save this link and keep it to yourself: anyone with it can see the replies.")
    );
    return box;
}

function showOrderState(kind, reference, rsvp = null) {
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

        note.textContent = `We will email you a proof within 72 hours for approval. 

            Printing begins only after approval and payment.

            Price does not include delivery or shipping fees.`;

        const startOver = document.createElement("button");

        startOver.type = "button";

        startOver.className = $("#submitOrder").className;

        startOver.textContent = "Start over";

        startOver.addEventListener("click", () => {
            location.href = HOME_URL;
        });

        box.append(title, ref, note);
        if (rsvp) box.append(rsvpBox(rsvp));
        box.append(startOver);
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

        $("#reviewPanel").hidden = true; // the page stays locked; the loader takes over

        showOrderState("loading");

        try {
            if (!CONFIG.backendUrl || CONFIG.backendUrl.includes("REPLACE_WITH"))
                throw new Error("The order backend has not been configured. No order was submitted.");

            if (editor.mono && placementPages(editor.mono).length && !editor.mono.fileId) {
                await uploadMonogram(editor.mono, { scriptUrl: CONFIG.backendUrl });
            }

            // The invitation's monogram as before; each add-on gets its own, numbered from its first page.
            // ('' when it's on no page.) The upload above set fileId, so the copies carry it.
            const mono = monogramForOrder(editor.mono);

            window.pendingOrder.monogram = serializeMonogram(mono.invitation);

            window.pendingOrder.addOns.forEach((a) => {
                const s = serializeMonogram(mono.addOns[a.addOnId]);
                if (s) a.monogram = s; else delete a.monogram;
            });

            const response = await fetch(CONFIG.backendUrl, {
                method: "POST",

                headers: { "Content-Type": "text/plain;charset=utf-8" },

                body: JSON.stringify(window.pendingOrder)
            });

            const result = await response.json();

            if (!result.success || !result.reference)
                throw new Error(result.error || "The server did not confirm the order.");

            editor.draft?.clear();

            showOrderState("done", result.reference, result.rsvp || null);
        } catch (e) {
            // Back to the review screen so they can try again.

            hideOrderState();

            $("#reviewPanel").hidden = false;

            status.textContent = `We could not confirm your order: ${e.message}. Please try again or contact the business. Do not assume your request was received.`;
        } finally {
            $("#submitOrder").disabled = false;
        }
    });
}