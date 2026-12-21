// The guest RSVP page: /rsvp/<slug> (rsvp/index.html, via the _redirects rewrite).
// Reads the event from the published RsvpPublic CSV (no script time), or asks the
// backend if the CSV isn't set up or doesn't have the event yet. A reply is one POST.

import { CONFIG } from "./config.js";
import { parseCSV } from "./csv-loader.js";
import { normalizeSlug, cleanSettings } from "./rsvp.js";

const $ = (s) => document.querySelector(s);

// /rsvp/oratzsmith, /rsvp/oratzsmith/ or /rsvp/?e=oratzsmith
function slugFromUrl() {
    const fromPath = location.pathname.match(/\/rsvp\/([^/]+)\/?$/)?.[1];
    return normalizeSlug(decodeURIComponent(fromPath || new URLSearchParams(location.search).get("e") || ""));
}

const slug = slugFromUrl();
let event = null;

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

async function fromBackend() {
    const url = `${CONFIG.backendUrl}?action=rsvpEvent&slug=${encodeURIComponent(slug)}`;
    const j = await (await fetch(url, { cache: "no-store" })).json();
    if (j.ok) return j.event;
    if (j.missing) return null;
    throw new Error(j.error || "Could not load this RSVP page.");
}

function showClosed(title, text) {
    $("#rsvpForm").hidden = true;
    $("#rsvpClosed").hidden = false;
    $("#closedTitle").textContent = title;
    $("#closedText").textContent = text;
}

function fillEvent(ev) {
    event = { ...ev, settings: cleanSettings(ev.settings) };
    const s = event.settings;

    document.title = `RSVP · ${ev.title || slug}`;
    $("#rsvpEvent").hidden = false;
    $("#rsvpTitle").textContent = ev.title || "You're invited";
    $("#rsvpDate").textContent = ev.dateText || "";
    $("#rsvpDate").hidden = !ev.dateText;
    $("#rsvpMessage").textContent = s.message;
    $("#rsvpMessage").hidden = !s.message;
    $("#rsvpDeadline").textContent = ev.deadline ? `Kindly reply by ${prettyDate(ev.deadline)}` : "";

    if (!isOpen(event)) {
        showClosed("RSVPs are closed", "Replies for this event are no longer being taken online. Please contact the hosts directly.");
        return;
    }

    // Number attending: 1…max (hidden when the hosts only ask yes/no).
    const guests = $("#fGuests");
    guests.replaceChildren();
    for (let n = 1; n <= Math.max(1, s.maxGuests); n++) guests.add(new Option(String(n), String(n)));
    $("#guestsWrap").hidden = s.maxGuests <= 1;

    $("#mealWrap").hidden = !s.meals.length;
    $("#fMeal").replaceChildren(new Option("Choose…", ""), ...s.meals.map((m) => new Option(m, m)));

    $("#emailWrap").hidden = !s.askEmail;
    $("#phoneWrap").hidden = !s.askPhone;
    $("#noteWrap").hidden = !s.askNote;
    $("#rsvpForm").hidden = false;
}

function attendingChoice() {
    return document.querySelector("input[name='attending']:checked")?.value || "";
}

document.querySelectorAll("input[name='attending']").forEach((r) =>
    r.addEventListener("change", () => { $("#attendingFields").hidden = attendingChoice() !== "yes"; }));

$("#rsvpForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const err = $("#rsvpError");
    const s = event.settings;
    const attending = attendingChoice();
    const name = $("#fName").value.trim();

    err.textContent = "";
    if (!name) { err.textContent = "Please enter your name."; $("#fName").focus(); return; }
    if (!attending) { err.textContent = "Please let the hosts know whether you'll attend."; return; }
    if (attending === "yes" && s.meals.length && !$("#fMeal").value) { err.textContent = "Please choose a meal."; return; }

    const body = {
        action: "rsvpSubmit",
        slug,
        name,
        attending,
        guests: attending === "yes" ? Number($("#fGuests").value) || 1 : 0,
        meal: attending === "yes" ? $("#fMeal").value : "",
        email: $("#fEmail").value.trim(),
        phone: $("#fPhone").value.trim(),
        note: $("#fNote").value.trim(),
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
        $("#doneTitle").textContent = attending === "yes" ? "Thank you!" : "Thank you for letting us know";
        $("#doneText").textContent = attending === "yes"
            ? `Your reply has been sent. We look forward to celebrating with you${body.guests > 1 ? " (" + body.guests + " attending)" : ""}.`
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
    $("#attendingFields").hidden = true;
    $("#rsvpDone").hidden = true;
    $("#rsvpForm").hidden = false;
    $("#fName").focus();
});

// Start
try {
    if (!slug) throw Object.assign(new Error(), { missing: true });
    const ev = (await fromCsv()) || (await fromBackend());
    $("#rsvpLoading").hidden = true;
    if (!ev) {
        showClosed("Page not found", "There's no RSVP page at this address. Please check the link on your invitation.");
    } else {
        fillEvent(ev);
    }
} catch (e) {
    $("#rsvpLoading").hidden = true;
    showClosed(e.missing ? "Page not found" : "Something went wrong",
        e.missing ? "There's no RSVP page at this address. Please check the link on your invitation."
                  : "This page couldn't be loaded. Please try again in a moment.");
}
