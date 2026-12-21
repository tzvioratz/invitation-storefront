// print-rsvp.js
//
// The print page's "Online RSVP" panel: sets up (or updates) the RSVP page for the loaded
// order. The link name comes from the card's rsvpSlug field; changing it here changes the
// card too (remember "Save changes to sheet" so the order keeps the new name).

import { CONFIG } from "./config.js";
import {
    SLUG_FIELD, normalizeSlug, slugProblem, slugFromWording, rsvpUrl, rsvpDisplay,
    qrSvgString, DEFAULT_SETTINGS, cleanSettings
} from "./rsvp.js";

const $ = (s) => document.querySelector(s);

// opts: { backend(body) -> json, getOrder(), getSources(), setSlug(src, slug) -> Promise }
export function mountRsvpPanel(opts) {
    let cardSource = null;   // the source (invitation or add-on) whose card has the link
    let token = "";
    let loadId = 0;

    const status = (text, kind = "") => {
        const s = $("#rsvpStatusLine");
        s.textContent = text;
        s.classList.toggle("is-error", kind === "error");
        s.classList.toggle("is-ok", kind === "ok");
    };

    const hostUrl = (slug) =>
        `${String(CONFIG.siteUrl || location.origin).replace(/\/+$/, "")}/rsvp-host/?e=${slug}&t=${token}`;

    function fillForm(ev = null, extra = {}) {
        const order = opts.getOrder();
        const s = cleanSettings(ev?.settings || DEFAULT_SETTINGS);
        $("#rsvpTitle").value = ev?.title || "";
        $("#rsvpDateText").value = ev?.dateText || "";
        $("#rsvpDeadline").value = ev?.deadline || "";
        $("#rsvpStatus").value = ev?.status || "open";
        $("#rsvpMaxGuests").value = s.maxGuests;
        $("#rsvpMeals").value = s.meals.join(", ");
        $("#rsvpMessageText").value = s.message;
        $("#rsvpAskNote").checked = s.askNote;
        $("#rsvpAskEmail").checked = s.askEmail;
        $("#rsvpAskPhone").checked = s.askPhone;
        $("#rsvpHostEmail").value = extra.hostEmail ?? order?.raw?.["Email"] ?? "";
        $("#rsvpDigest").checked = !!extra.digest;
    }

    function showLinks(slug) {
        const box = $("#rsvpLinks");
        box.replaceChildren();
        if (!token) { box.hidden = true; return; }

        const guest = document.createElement("a");
        guest.href = rsvpUrl(slug);
        guest.target = "_blank";
        guest.rel = "noopener";
        guest.textContent = "Guest page: " + rsvpDisplay(slug);

        const button = (label, onClick) => {
            const b = document.createElement("button");
            b.type = "button";
            b.className = "text-button";
            b.textContent = label;
            b.addEventListener("click", (e) => onClick(e.currentTarget, label));
            return b;
        };
        const copy = (text) => async (b, label) => {
            try { await navigator.clipboard.writeText(text); b.textContent = "Copied"; }
            catch { window.prompt("Copy this:", text); }
            setTimeout(() => { b.textContent = label; }, 1500);
        };

        const host = hostUrl(slug);
        const email = $("#rsvpHostEmail").value.trim();
        const title = $("#rsvpTitle").value.trim() || "your event";

        box.append(
            guest,
            button("Copy host's private link", copy(host)),
            button("Email the host their link", () => {
                const body = `Here is your private page for the RSVPs to ${title}:\n\n${host}\n\n` +
                    `Keep this link to yourself: anyone with it can see the replies.\n` +
                    `Your guests reply at ${rsvpUrl(slug)}`;
                location.href = `mailto:${encodeURIComponent(email)}?subject=${encodeURIComponent("Your RSVPs: " + title)}&body=${encodeURIComponent(body)}`;
            }),
            button("Download QR code (SVG)", () => {
                const url = URL.createObjectURL(new Blob([qrSvgString(rsvpUrl(slug), 600)], { type: "image/svg+xml" }));
                const a = Object.assign(document.createElement("a"), { href: url, download: `rsvp-qr-${slug}.svg` });
                document.body.append(a);
                a.click();
                a.remove();
                setTimeout(() => URL.revokeObjectURL(url), 1000);
            })
        );
        box.hidden = false;
    }

    function slugHelp(slug) {
        const problem = slugProblem(slug);
        $("#rsvpSlugHelp").textContent = problem || "Guests go to " + rsvpDisplay(slug);
        return !problem;
    }

    // Looks the name up: is it free, this order's, or someone else's?
    async function check(slug) {
        const id = ++loadId;
        token = "";
        showLinks(slug);
        $("#rsvpSave").textContent = "Create RSVP page";
        if (!slugHelp(slug)) { status(""); return; }

        status("Checking…");
        try {
            const j = await opts.backend({ action: "rsvpAdminGet", slug });
            if (id !== loadId) return;   // another order or name since
            if (!j.ok) throw new Error(j.error);
            const order = opts.getOrder();

            if (!j.exists) {
                status(`"${slug}" is free. Fill in the details and create the page.`);
                return;
            }
            if (j.reference && order?.reference && j.reference !== order.reference) {
                status(`"${slug}" is already used by order ${j.reference}${j.customer ? " (" + j.customer + ")" : ""}. Choose another name.`, "error");
                return;
            }
            token = j.token;
            fillForm(j.event, { hostEmail: j.hostEmail, digest: j.digest });
            $("#rsvpSave").textContent = "Save RSVP settings";
            status(`This page is set up. ${j.replyCount} repl${j.replyCount === 1 ? "y" : "ies"} so far.`, "ok");
            showLinks(slug);
        } catch (e) {
            if (id === loadId) status("Couldn't check the name: " + e.message, "error");
        }
    }

    // Call after an order is loaded.
    function onOrderLoaded() {
        const sources = opts.getSources();
        cardSource = sources.find((s) => s.rendered?.fields?.some((f) => f.id === SLUG_FIELD)) || null;
        const slug = cardSource ? slugFromWording(cardSource.wording, cardSource.rendered.fields) : "";

        $("#rsvpIntro").textContent = cardSource
            ? `The link and QR code are on: ${cardSource.title}. Changing the name here changes the card.`
            : "This order's design has no RSVP link on it. You can still set up a page, and add the link or QR code to the card yourself.";
        $("#rsvpSlug").value = slug;
        fillForm();
        if (cardSource && !slug) {
            $("#rsvpSlugHelp").textContent = "";
            status(`The customer didn't fill in the RSVP link name on ${cardSource.title}. Type one here; it goes on the card too.`, "error");
            return;
        }
        check(slug);
    }

    $("#rsvpSlug").addEventListener("input", (e) => slugHelp(normalizeSlug(e.target.value)));

    $("#rsvpSlug").addEventListener("change", async (e) => {
        const slug = normalizeSlug(e.target.value);
        e.target.value = slug;
        if (cardSource && slug !== slugFromWording(cardSource.wording, cardSource.rendered.fields)) {
            await opts.setSlug(cardSource, slug);
        }
        fillForm();
        check(slug);
    });

    $("#rsvpSave").addEventListener("click", async (e) => {
        const button = e.currentTarget;
        const order = opts.getOrder();
        const slug = normalizeSlug($("#rsvpSlug").value);
        if (!order) return;
        if (!slugHelp(slug)) { status(slugProblem(slug), "error"); return; }

        const settings = cleanSettings({
            maxGuests: $("#rsvpMaxGuests").value,
            meals: $("#rsvpMeals").value.split(","),
            askNote: $("#rsvpAskNote").checked,
            askEmail: $("#rsvpAskEmail").checked,
            askPhone: $("#rsvpAskPhone").checked,
            message: $("#rsvpMessageText").value.trim()
        });
        const hostEmail = $("#rsvpHostEmail").value.trim();
        if ($("#rsvpDigest").checked && !hostEmail) {
            status("Add the host's email for the daily summary.", "error");
            return;
        }

        button.disabled = true;
        status("Saving…");
        try {
            const j = await opts.backend({
                action: "rsvpAdminSave",
                slug,
                reference: order.reference || "",
                customer: order.raw?.["Customer"] || "",
                hostEmail,
                title: $("#rsvpTitle").value.trim(),
                dateText: $("#rsvpDateText").value.trim(),
                deadline: $("#rsvpDeadline").value,
                status: $("#rsvpStatus").value,
                settings,
                digest: $("#rsvpDigest").checked
            });
            if (!j.ok) throw new Error(j.error || "Save failed.");
            token = j.token;
            button.textContent = "Save RSVP settings";

            const saved = order.raw?.["Wording JSON"] || "";
            const changedOnCard = cardSource && !saved.includes(`"${SLUG_FIELD}":"${slug}"`);
            status((j.created ? "RSVP page created." : "RSVP settings saved.") +
                (changedOnCard ? " The link name on the card changed: use \u201CSave changes to sheet\u201D so the order keeps it." : ""), "ok");
            showLinks(slug);
        } catch (err) {
            status("Not saved: " + err.message, "error");
        } finally {
            button.disabled = false;
        }
    });

    return { onOrderLoaded };
}
