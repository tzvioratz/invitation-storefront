// rsvp-editor.js
//
// The customer's "Online RSVP" section in the editor (customize/index.html).
// Shown when the design, or an add-on the customer chose (e.g. a reply card with a QR code),
// has the RSVP link name field (rsvpSlug). The customer types the link name and sets up their
// RSVP page here (the link name box is left out of the wording lists); it's
// saved with drafts, share links and the order, and the backend makes the page when the
// order comes in. You can still change anything on the print page.
//
// Every option on the print panel is here except "Most people per reply" (always 45) and
// Open/Closed (always open).

import { CONFIG } from "./config.js";
import { editor, hooks } from "./editor-state.js";
import { parseCSV } from "./csv-loader.js";
import {
    SLUG_FIELD, slugProblem, slugFromWording, rsvpDisplay, questionsFromRows,
    cleanQuestion, blankRsvp, cleanRsvp
} from "./rsvp.js";
import { questionEditor } from "./rsvp-settings-ui.js";
import { updateRenderedWording } from "./template-renderer.js";
import { drawPages } from "./preview.js";
import { redrawAddOns } from "./addons-panel.js";

const $ = (s) => document.querySelector(s);
const GUEST_LIMIT = 45;

editor.rsvp = blankRsvp();

// Where the RSVP link is: the invitation, or a chosen add-on's design. null if nowhere.
export function rsvpCard() {
    if (editor.rendered?.fields?.some((f) => f.id === SLUG_FIELD)) {
        return {
            title: editor.invitation?.title || "your invitation", fields: editor.rendered.fields, wording: editor.wording,
            set: (value) => {
                editor.wording[SLUG_FIELD] = value;
                updateRenderedWording(editor.rendered, editor.wording, editor.fieldStyles, editor.extraLines);
                drawPages();
            }
        };
    }
    for (const addOn of editor.availableAddOns || []) {
        const st = editor.selectedAddOns?.[addOn.id];
        if (!st?.enabled || !st.rendered?.fields?.some((f) => f.id === SLUG_FIELD)) continue;
        return {
            title: addOn.title, fields: st.rendered.fields, wording: st.wordingByDesign?.[st.design] || {},
            set: (value) => {
                st.wordingByDesign ||= {};
                (st.wordingByDesign[st.design] ||= {})[SLUG_FIELD] = value;
                redrawAddOns();
            }
        };
    }
    return null;
}

const currentSlug = () => {
    const card = rsvpCard();
    return card ? slugFromWording(card.wording, card.fields) : "";
};

// Is the link name free? { slug, state: "checking" | "free" | "taken" | "unknown" }
let check = { slug: "", state: "" };
let checkTimer;

// Anything stopping the order? A message, or null.
export function rsvpProblem() {
    const card = rsvpCard();
    if (!card) return null;
    const slug = currentSlug();
    const problem = slugProblem(slug);
    if (problem) return `Online RSVP: ${problem} Type it in "Your RSVP link" in the Online RSVP section.`;
    if (check.slug === slug && check.state === "taken") {
        return `Online RSVP: "${slug}" is already taken. Please choose another name in "Your RSVP link" in the Online RSVP section.`;
    }
    const unusable = panel?.questions.unusable() || [];
    if (unusable.length) return `Online RSVP: add at least one answer to choose from for: ${unusable.join(", ")}.`;
    return null;
}

// What goes with the order (null when there's no RSVP link on anything ordered).
export function rsvpForOrder() {
    if (!rsvpCard()) return null;
    const r = cleanRsvp(editor.rsvp);
    return { slug: currentSlug(), ...r, settings: { ...r.settings, maxGuests: GUEST_LIMIT } };
}

// The every-event questions: from their published CSV if set up, otherwise the backend.
async function loadDefaults() {
    try {
        if (CONFIG.rsvpQuestionsCsvUrl) {
            const res = await fetch(CONFIG.rsvpQuestionsCsvUrl, { cache: "no-store" });
            if (res.ok) return questionsFromRows(parseCSV(await res.text()));
        }
        const j = await (await fetch(`${CONFIG.backendUrl}?action=rsvpDefaults`, { cache: "no-store" })).json();
        return j.ok ? j.defaults.map(cleanQuestion).filter(Boolean) : [];
    } catch {
        return [];
    }
}

let panel = null;

export function mountRsvpEditor() {
    const section = $("#rsvpSection");
    if (!section) return;

    const changed = () => document.dispatchEvent(new Event("draft:changed"));   // saves the draft / live link
    const questions = questionEditor(
        { defaultsBox: $("#rsvpDefaults"), extraBox: $("#rsvpQuestions"), addButton: $("#rsvpAddQuestion") },
        { loading: "Loading…", noDefaults: "None.", plain: true },
        () => { Object.assign(editor.rsvp.settings, questions.get()); changed(); }
    );
    panel = { questions };
    let defaultsLoaded = false;

    // ---- The boxes: editor.rsvp <-> the page ----
    const text = {
        "#rsvpTitle": ["title"], "#rsvpDateText": ["dateText"], "#rsvpDeadline": ["deadline"],
        "#rsvpMessageText": ["settings", "message"], "#rsvpAfterText": ["settings", "after"]
    };
    const ticks = { "#rsvpAskNote": "askNote", "#rsvpAskEmail": "askEmail", "#rsvpAskPhone": "askPhone" };

    function fill() {
        editor.rsvp = cleanRsvp(editor.rsvp);
        const r = editor.rsvp;
        for (const [sel, path] of Object.entries(text)) {
            const el = $(sel);
            if (el && el !== document.activeElement) el.value = path.length === 1 ? r[path[0]] : r.settings[path[1]];
        }
        const slugBox = $("#rsvpSlugInput");
        const card = rsvpCard();
        if (slugBox && card && slugBox !== document.activeElement) slugBox.value = currentSlug() || "";
        for (const [sel, key] of Object.entries(ticks)) if ($(sel)) $(sel).checked = r.settings[key];
        questions.set(r.settings);
    }

    for (const [sel, path] of Object.entries(text)) {
        $(sel)?.addEventListener("input", (e) => {
            if (path.length === 1) editor.rsvp[path[0]] = e.target.value;
            else editor.rsvp.settings[path[1]] = e.target.value;
        });
    }
    // The link name: saved in the card's wording (field rsvpSlug), so the QR code and link on the
    // card update as it's typed.
    $("#rsvpSlugInput")?.addEventListener("input", (e) => {
        rsvpCard()?.set(e.target.value);
        checkSlug();
    });
    for (const [sel, key] of Object.entries(ticks)) {
        $(sel)?.addEventListener("change", (e) => { editor.rsvp.settings[key] = e.target.checked; });
    }

    // ---- The link line and the "is it free?" check ----
    function drawLink() {
        const line = $("#rsvpLinkLine");
        const card = rsvpCard();
        if (!card) return;
        const slug = currentSlug();
        const problem = slugProblem(slug);
        line.replaceChildren();
        line.className = "rsvp-link-line";
        if (problem) {
            line.append(slug ? problem : "Type a name above to choose your link.");
            line.classList.add("is-waiting");
            return;
        }
        line.append("Your guests will reply at ", Object.assign(document.createElement("strong"), { textContent: rsvpDisplay(slug) }));
        const state = check.slug === slug ? check.state : "checking";
        const badge = document.createElement("span");
        badge.className = "rsvp-link-state is-" + state;
        badge.textContent = { checking: "Checking…", free: "\u2713 Available", taken: "Already taken: choose another name", unknown: "" }[state] || "";
        if (badge.textContent) line.append(" ", badge);
    }

    function checkSlug() {
        const slug = currentSlug();
        if (slugProblem(slug) || check.slug === slug) return drawLink();
        check = { slug, state: "checking" };
        drawLink();
        clearTimeout(checkTimer);
        checkTimer = setTimeout(async () => {
            try {
                const j = await (await fetch(`${CONFIG.backendUrl}?action=rsvpCheck&slug=${encodeURIComponent(slug)}`, { cache: "no-store" })).json();
                if (check.slug !== slug) return;
                check.state = j.ok ? (j.available ? "free" : "taken") : "unknown";
            } catch {
                if (check.slug === slug) check.state = "unknown";   // can't tell; the order will say
            }
            drawLink();
        }, 600);
    }

    // ---- Shown only when something being ordered has the RSVP link ----
    function sync() {
        const card = rsvpCard();
        section.hidden = !card;
        if (!card) return;
        if (!defaultsLoaded) {
            defaultsLoaded = true;
            loadDefaults().then((list) => questions.setDefaults(list));
        }
        $("#rsvpWhere").textContent = card.title;
        const slugBox = $("#rsvpSlugInput");
        if (slugBox && slugBox !== document.activeElement) slugBox.value = currentSlug() || "";
        checkSlug();
    }

    // Add-ons switched on or off, or another design picked: these all update the price.
    const updatePrice = hooks.updatePrice;
    hooks.updatePrice = (...args) => { const r = updatePrice?.(...args); sync(); return r; };
    // The link name typed in the wording (invitation or add-on).
    document.addEventListener("input", (e) => {
        if (e.target?.dataset?.field === SLUG_FIELD) setTimeout(checkSlug, 0);   // after the editor stores it
    });

    hooks.fillRsvp = () => { fill(); sync(); };
    fill();
    sync();
}
