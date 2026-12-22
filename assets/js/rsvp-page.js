// The guest RSVP page: /rsvp/<slug> (rsvp/index.html, via the _redirects rewrite).
// Reads the event and the every-event questions from their published CSVs (no script time),
// or asks the backend if they aren't set up or don't have the event yet. A reply is one POST.

import { CONFIG } from "./config.js";
import { parseCSV } from "./csv-loader.js";
import { normalizeSlug, cleanSettings, questionsFromRows, cleanQuestion, eventQuestions, headcountQuestions } from "./rsvp.js";

const $ = (s) => document.querySelector(s);

// The optional parts of the form (rsvp/index.html) may be taken out of the page; nothing breaks if they are.
const show = (sel, on) => { const n = $(sel); if (n) n.hidden = !on; };
const val = (sel) => ($(sel)?.value || "").trim();

// /rsvp/oratzsmith, /rsvp/oratzsmith/ or /rsvp/?e=oratzsmith
function slugFromUrl() {
    const fromPath = location.pathname.match(/\/rsvp\/([^/]+)\/?$/)?.[1];
    return normalizeSlug(decodeURIComponent(fromPath || new URLSearchParams(location.search).get("e") || ""));
}

const slug = slugFromUrl();
let event = null;
let questions = [];   // the extra questions this event asks

function todayISO() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

const isOpen = (ev) => ev.status === "open" && (!ev.deadline || todayISO() <= ev.deadline);

function prettyDate(iso) {
    const [y, m, d] = String(iso).split("-").map(Number);
    if (!y || !m || !d) return iso;
    return new Date(y, m - 1, d).toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric", year: "numeric" });
}

// From the published CSV. null if it isn't set up or doesn't list the event.
async function fromCsv() {
    if (!CONFIG.rsvpEventsCsvUrl) return null;
    try {
        const res = await fetch(CONFIG.rsvpEventsCsvUrl, { cache: "no-store" });
        if (!res.ok) return null;
        const row = parseCSV(await res.text()).find((r) => r.slug === slug);
        if (!row) return null;
        let settings = {};
        try { settings = JSON.parse(row.settings || "{}"); } catch { /* defaults */ }
        return { slug, title: row.title, dateText: row.dateText, deadline: row.deadline, status: row.status || "open", settings };
    } catch {
        return null;
    }
}

// { event, defaults } from the backend; event is null if there's no such page.
async function fromBackend() {
    const url = `${CONFIG.backendUrl}?action=rsvpEvent&slug=${encodeURIComponent(slug)}`;
    const res = await fetch(url, { cache: "no-store" });
    const text = await res.text();
    let j;
    try {
        j = JSON.parse(text);
    } catch {
        // Apps Script sent a page instead of data (not deployed, needs authorizing, or crashed).
        const title = text
            .replace(/<(head|script|style)[\s\S]*?<\/\1>/gi, " ")
            .replace(/<[^>]+>/g, " ").replace(/&quot;/g, '"').replace(/&amp;/g, "&").replace(/\s+/g, " ")
            .trim().slice(0, 200) || "no details";
        throw new Error(`The RSVP service sent back a page instead of data (HTTP ${res.status}): ${title}`);
    }
    if (j.ok) return { event: j.event, defaults: (j.defaults || []).map(cleanQuestion).filter(Boolean) };
    if (j.missing) return { event: null, defaults: [] };
    throw new Error(j.error || "Could not load this RSVP page.");
}

// The every-event questions from their published CSV, or null if that isn't set up.
async function defaultsFromCsv() {
    if (!CONFIG.rsvpQuestionsCsvUrl) return null;
    try {
        const res = await fetch(CONFIG.rsvpQuestionsCsvUrl, { cache: "no-store" });
        return res.ok ? questionsFromRows(parseCSV(await res.text())) : null;
    } catch {
        return null;
    }
}

// ---------------------------------------------------------------------------
// Extra questions
// ---------------------------------------------------------------------------

function el(tag, attrs = {}, text) {
    const n = document.createElement(tag);
    Object.entries(attrs).forEach(([k, v]) => { if (v !== undefined && v !== false) n.setAttribute(k, v === true ? "" : v); });
    if (text !== undefined) n.textContent = text;
    return n;
}

function questionLabel(q) {
    const frag = document.createDocumentFragment();
    frag.append(q.label);
    if (!q.required) frag.append(" ", el("span", { class: "rsvp-optional" }, "(optional)"));
    return frag;
}

// Radio buttons or checkboxes, styled like the attend choice.
function choiceGroup(q, options, multiple) {
    const set = el("fieldset", { class: "rsvp-choice rsvp-question", "data-q": q.id });
    const legend = el("legend");
    legend.append(questionLabel(q));
    set.append(legend);
    options.forEach((o) => {
        const label = el("label");
        label.append(el("input", { type: multiple ? "checkbox" : "radio", name: "q_" + q.id, value: o }), " ", el("span", { dir: "auto" }, o));
        set.append(label);
    });
    return set;
}

function questionControl(q) {
    if (q.type === "yesno") return choiceGroup(q, ["Yes", "No"], false);
    if (q.type === "multi") return choiceGroup(q, q.options, true);
    if (q.type === "choice" && q.options.length <= 5) return choiceGroup(q, q.options, false);

    const label = el("label", { class: "rsvp-question", "data-q": q.id });
    label.append(questionLabel(q));
    let input;
    if (q.type === "choice") {
        input = el("select", { name: "q_" + q.id });
        input.append(new Option("Choose…", ""), ...q.options.map((o) => new Option(o, o)));
    } else if (q.type === "long") {
        input = el("textarea", { name: "q_" + q.id, rows: 3, maxlength: 2000, dir: "auto" });
    } else if (q.type === "number") {
        input = q.countsGuests
            ? el("input", { name: "q_" + q.id, type: "number", min: 0, max: 999, step: 1, inputmode: "numeric" })
            : el("input", { name: "q_" + q.id, type: "number", min: 0, max: 9999, step: "any", inputmode: "decimal" });
    } else {
        input = el("input", { name: "q_" + q.id, type: "text", maxlength: 500, dir: "auto" });
    }
    label.append(input);
    return label;
}

function buildQuestions() {
    const box = $("#extraQuestions");
    box.replaceChildren(...questions.map(questionControl));
    showQuestions();
}

// Questions only for guests who are coming show once they say yes.
function showQuestions() {
    const yes = attendingChoice() === "yes";
    questions.forEach((q) => {
        const node = document.querySelector(`[data-q="${q.id}"]`);
        if (node) node.hidden = q.onlyIfAttending && !yes;
    });
}

// { id: answer } for the questions showing. Throws with a message if a required one is blank.
function collectAnswers() {
    const form = $("#rsvpForm");
    const out = {};
    for (const q of questions) {
        const node = document.querySelector(`[data-q="${q.id}"]`);
        if (!node || node.hidden) continue;
        let v;
        if (q.type === "multi") {
            v = [...form.querySelectorAll(`input[name="q_${q.id}"]:checked`)].map((i) => i.value);
        } else if (node.tagName === "FIELDSET") {
            v = form.querySelector(`input[name="q_${q.id}"]:checked`)?.value || "";
        } else {
            v = node.querySelector("input, select, textarea").value.trim();
        }
        const empty = Array.isArray(v) ? !v.length : !v;
        if (empty && q.required) {
            node.scrollIntoView({ behavior: "smooth", block: "center" });
            throw new Error("Please answer: " + q.label);
        }
        if (!empty) out[q.id] = v;
    }
    return out;
}

function showClosed(title, text) {
    $("#rsvpForm").hidden = true;
    $("#rsvpClosed").hidden = false;
    $("#closedTitle").textContent = title;
    $("#closedText").textContent = text;
}

function fillEvent(ev, defaults) {
    event = { ...ev, settings: cleanSettings(ev.settings) };
    const s = event.settings;
    questions = eventQuestions(s, defaults);

    document.title = `RSVP · ${ev.title || slug}`;
    $("#rsvpEvent").hidden = false;
    $("#rsvpTitle").textContent = ev.title || "You're invited";
    if ($("#rsvpDate")) $("#rsvpDate").textContent = ev.dateText || "";
    show("#rsvpDate", ev.dateText);
    if ($("#rsvpMessage")) $("#rsvpMessage").textContent = s.message;
    show("#rsvpMessage", s.message);
    $("#rsvpDeadline").textContent = ev.deadline ? `Kindly reply by ${prettyDate(ev.deadline)}` : "";

    if (!isOpen(event)) {
        showClosed("RSVPs are closed", "Replies for this event are no longer being taken online. Please contact the hosts directly.");
        return;
    }

    // Number attending: 1…max (hidden when the hosts only ask yes/no).
    const guests = $("#fGuests");
    guests?.replaceChildren();
    for (let n = 1; n <= Math.max(1, s.maxGuests); n++) guests?.add(new Option(String(n), String(n)));
    // Headcount questions (e.g. males + females) take the place of "Number attending".
    show("#guestsWrap", s.maxGuests > 1 && !headcountQuestions(questions).length);

    show("#mealWrap", s.meals.length);
    $("#fMeal")?.replaceChildren(new Option("Choose…", ""), ...s.meals.map((m) => new Option(m, m)));

    show("#emailWrap", s.askEmail);
    show("#phoneWrap", s.askPhone);
    show("#noteWrap", s.askNote);
    buildQuestions();
    $("#rsvpForm").hidden = false;
}

// The attend choices are in rsvp/index.html. Each is value="yes" (counts as coming), value="no", or
// value="other" (e.g. "Chuppah only": not counted and not asked the "if attending" questions),
// and can have a short name for the host's list: data-reply="Chuppah only". So a page can offer
// more than two choices, e.g. Dinner / Chuppah only / Can't attend.
function attendingChoice() {
    return document.querySelector("input[name='attending']:checked")?.value || "";
}

function replyName() {
    const input = document.querySelector("input[name='attending']:checked");
    if (!input) return "";
    return (input.dataset.reply || input.closest("label")?.textContent || "").trim().replace(/\s+/g, " ").slice(0, 80);
}

document.querySelectorAll("input[name='attending']").forEach((r) =>
    r.addEventListener("change", () => { show("#attendingFields", attendingChoice() === "yes"); showQuestions(); }));

$("#rsvpForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const err = $("#rsvpError");
    const s = event.settings;
    const attending = attendingChoice();
    const name = $("#fName").value.trim();

    err.textContent = "";
    if (!name) { err.textContent = "Please enter your name."; $("#fName").focus(); return; }
    if (!attending) { err.textContent = "Please let the hosts know whether you'll attend."; return; }
    if (attending === "yes" && s.meals.length && $("#fMeal") && !val("#fMeal")) { err.textContent = "Please choose a meal."; return; }
    let answers;
    try { answers = collectAnswers(); } catch (ex) { err.textContent = ex.message; return; }
    const heads = headcountQuestions(questions).filter((q) => !(q.onlyIfAttending && attending !== "yes"));
    const headTotal = heads.reduce((n, q) => n + (Number(answers[q.id]) || 0), 0);
    if (attending === "yes" && heads.length) {
        if (heads.some((q) => answers[q.id] && !Number.isInteger(Number(answers[q.id])))) {
            err.textContent = "Please enter whole numbers for how many are coming."; return;
        }
        if (headTotal < 1) { err.textContent = "Please enter how many will attend."; return; }
    }

    const body = {
        action: "rsvpSubmit",
        slug,
        name,
        attending,
        reply: replyName(),
        guests: attending !== "yes" ? 0 : heads.length ? headTotal : Number(val("#fGuests")) || 1,
        meal: attending === "yes" ? val("#fMeal") : "",
        email: val("#fEmail"),
        phone: val("#fPhone"),
        note: val("#fNote"),
        answers,
        website: e.target.elements.website.value
    };

    const button = $("#rsvpSubmit");
    button.disabled = true;
    button.textContent = "Sending…";
    try {
        const res = await fetch(CONFIG.backendUrl, {
            method: "POST",
            headers: { "Content-Type": "text/plain;charset=utf-8" },   // avoids a CORS preflight
            body: JSON.stringify(body)
        });
        const j = await res.json();
        if (!j.ok) throw new Error(j.error || "Your reply couldn't be sent. Please try again.");

        $("#rsvpForm").hidden = true;
        $("#rsvpDone").hidden = false;
        $("#doneTitle").textContent = attending === "no" ? "Thank you for letting us know" : "Thank you!";
        $("#doneText").textContent =
            attending === "yes" ? `Your reply has been sent. We look forward to celebrating with you${body.guests > 1 ? " (" + body.guests + " attending)" : ""}.`
            : attending === "other" ? "Your reply has been sent. We look forward to seeing you."
            : "Your reply has been sent. You'll be missed.";
        $("#rsvpCard").scrollIntoView({ behavior: "smooth", block: "start" });
    } catch (ex) {
        err.textContent = /fetch|network/i.test(ex.message)
            ? "Your reply couldn't be sent. Check your connection and try again."
            : ex.message;
    } finally {
        button.disabled = false;
        button.textContent = "Send reply";
    }
});

$("#rsvpAgain").addEventListener("click", () => {
    $("#rsvpForm").reset();
    show("#attendingFields", false);
    showQuestions();
    $("#rsvpDone").hidden = true;
    $("#rsvpForm").hidden = false;
    $("#fName").focus();
});

// Start
try {
    if (!slug) throw Object.assign(new Error(), { missing: true });
    // Both from published CSVs when they're set up (no script time); otherwise one backend call.
    let [ev, defaults] = await Promise.all([fromCsv(), defaultsFromCsv()]);
    if (!ev || !defaults) {
        const b = await fromBackend();
        ev ||= b.event;
        defaults ||= b.defaults;
    }
    $("#rsvpLoading").hidden = true;
    if (!ev) {
        showClosed("Page not found", "There's no RSVP page at this address. Please check the link on your invitation.");
    } else {
        fillEvent(ev, defaults);
    }
} catch (e) {
    $("#rsvpLoading").hidden = true;
    showClosed(e.missing ? "Page not found" : "Something went wrong",
        e.missing ? "There's no RSVP page at this address. Please check the link on your invitation."
                  : "This page couldn't be loaded. Please try again in a moment.");
    if (!e.missing) {
        console.error("RSVP page failed to load:", e);
        // The reason, small, so it can be passed on to whoever runs the site.
        const detail = document.createElement("p");
        detail.className = "rsvp-small rsvp-detail";
        detail.textContent = "Details: " + (e.message || String(e));
        $("#rsvpClosed").append(detail);
    }
}
