// print-rsvp.js
//
// The print page's "Online RSVP" panel: sets up (or updates) the RSVP page for the loaded
// order. The link name comes from the card's rsvpSlug field; changing it here changes the
// card too (remember "Save changes to sheet" so the order keeps the new name).

import { CONFIG } from "./config.js";
import {
    SLUG_FIELD, normalizeSlug, slugProblem, slugFromWording, rsvpUrl, rsvpDisplay,
    qrSvgString, DEFAULT_SETTINGS, cleanSettings, cleanQuestion, QUESTION_TYPES
} from "./rsvp.js";

const $ = (s) => document.querySelector(s);

// opts: { backend(body) -> json, getOrder(), getSources(), setSlug(src, slug) -> Promise }
export function mountRsvpPanel(opts) {
    let cardSource = null;   // the source (invitation or add-on) whose card has the link
    let token = "";
    let loadId = 0;
    let defaults = null;      // every-event questions (from the backend), null until loaded
    let skip = new Set();     // ids of every-event questions this event doesn't ask
    let extra = [];           // this event's own questions, as edited here

    const newId = () => "q" + Math.random().toString(36).slice(2, 8);

    // ---- Every-event questions: a tick box each ----
    function drawDefaults() {
        const box = $("#rsvpDefaults");
        box.replaceChildren();
        if (!defaults) {
            box.append(Object.assign(document.createElement("p"), { className: "rsvp-q-empty", textContent: "These show once the link name is set." }));
            return;
        }
        if (!defaults.length) {
            box.append(Object.assign(document.createElement("p"), { className: "rsvp-q-empty", textContent: "None yet. Add rows to the RsvpQuestions tab." }));
            return;
        }
        defaults.forEach((q) => {
            const label = document.createElement("label");
            label.className = "check";
            const input = Object.assign(document.createElement("input"), { type: "checkbox", checked: !skip.has(q.id) });
            input.addEventListener("change", () => { input.checked ? skip.delete(q.id) : skip.add(q.id); });
            label.append(input, " " + q.label + (q.onlyIfAttending ? " (if attending)" : ""));
            box.append(label);
        });
    }

    // ---- This event's own questions: an editable card each ----
    function drawExtra() {
        const box = $("#rsvpQuestions");
        box.replaceChildren();
        if (!extra.length) {
            box.append(Object.assign(document.createElement("p"), { className: "rsvp-q-empty", textContent: "None." }));
        }
        extra.forEach((q, i) => {
            const card = document.createElement("div");
            card.className = "rsvp-q";

            const text = Object.assign(document.createElement("input"), { type: "text", value: q.label, placeholder: "Question, e.g. Will you join us for the Aufruf?", maxLength: 300 });
            text.dir = "auto";
            text.addEventListener("input", () => { q.label = text.value; });

            const type = document.createElement("select");
            QUESTION_TYPES.forEach(([v, name]) => type.add(new Option(name, v)));
            type.value = q.type;

            const options = Object.assign(document.createElement("textarea"), { rows: 3, value: q.options, placeholder: "One answer per line" });
            options.dir = "auto";
            options.hidden = !["choice", "multi"].includes(q.type);
            options.addEventListener("input", () => { q.options = options.value; });
            type.addEventListener("change", () => { q.type = type.value; options.hidden = !["choice", "multi"].includes(q.type); });

            const tick = (name, key) => {
                const l = document.createElement("label");
                l.className = "check";
                const c = Object.assign(document.createElement("input"), { type: "checkbox", checked: !!q[key] });
                c.addEventListener("change", () => { q[key] = c.checked; });
                l.append(c, " " + name);
                return l;
            };

            const tool = (sym, title, onClick, disabled, cls = "") => {
                const b = Object.assign(document.createElement("button"), { type: "button", textContent: sym, title, disabled, className: cls });
                b.setAttribute("aria-label", title);
                b.addEventListener("click", onClick);
                return b;
            };
            const tools = document.createElement("span");
            tools.className = "rsvp-q-tools";
            tools.append(
                tool("\u2191", "Move up", () => { [extra[i - 1], extra[i]] = [extra[i], extra[i - 1]]; drawExtra(); }, i === 0),
                tool("\u2193", "Move down", () => { [extra[i + 1], extra[i]] = [extra[i], extra[i + 1]]; drawExtra(); }, i === extra.length - 1),
                tool("\u00d7", "Remove this question", () => { extra.splice(i, 1); drawExtra(); }, false, "danger")
            );

            const row = document.createElement("div");
            row.className = "rsvp-q-row";
            row.append(type, tick("Required", "required"), tick("Only if attending", "onlyIfAttending"), tools);

            card.append(text, row, options);
            box.append(card);
        });
    }

    $("#rsvpAddQuestion").addEventListener("click", () => {
        extra.push({ id: newId(), label: "", type: "text", options: "", required: false, onlyIfAttending: false });
        drawExtra();
        $("#rsvpQuestions").lastElementChild?.querySelector("input")?.focus();
    });

    const status = (text, kind = "") => {
        const s = $("#rsvpStatusLine");
        s.textContent = text;
        s.classList.toggle("is-error", kind === "error");
        s.classList.toggle("is-ok", kind === "ok");
    };

    const hostUrl = (slug) =>
        `${String(CONFIG.siteUrl || location.origin).replace(/\/+$/, "")}/rsvp-host/?e=${slug}&t=${token}`;

    function fillForm(ev = null, more = {}) {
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
        $("#rsvpHostEmail").value = more.hostEmail ?? order?.raw?.["Email"] ?? "";
        $("#rsvpDigest").checked = !!more.digest;
        skip = new Set(s.skipDefaults);
        extra = s.questions.map((q) => ({ ...q, options: q.options.join("\n") }));
        drawDefaults();
        drawExtra();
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
            defaults = j.defaults || [];
            drawDefaults();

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
            message: $("#rsvpMessageText").value.trim(),
            questions: extra.filter((q) => q.label.trim()),
            skipDefaults: [...skip]
        });
        const unusable = extra.filter((q) => q.label.trim() && !cleanQuestion(q));
        if (unusable.length) {
            status(`Add at least one answer to: ${unusable.map((q) => q.label.trim()).join(", ")}`, "error");
            return;
        }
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
