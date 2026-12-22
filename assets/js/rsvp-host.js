// The host's private RSVP list: /rsvp-host/?e=<slug>&t=<token>
// One backend call each time it's opened or refreshed.

import { CONFIG } from "./config.js";
import { normalizeSlug, rsvpUrl, qrSvgString, answerText } from "./rsvp.js";

const $ = (s) => document.querySelector(s);
const params = new URLSearchParams(location.search);
const slug = normalizeSlug(params.get("e"));
const token = String(params.get("t") || "");

let replies = [];   // newest first, each with .replaced when a newer reply has the same name
let event = null;
let questions = [];   // extra questions: the event's, plus any answered ones no longer asked

function prettyDate(iso) {
    const [y, m, d] = String(iso).split("-").map(Number);
    return y && m && d ? new Date(y, m - 1, d).toLocaleDateString(undefined, { month: "long", day: "numeric", year: "numeric" }) : iso;
}

const nameKey = (n) => String(n).trim().toLowerCase().replace(/\s+/g, " ");

function el(tag, text, className) {
    const n = document.createElement(tag);
    if (text != null) n.textContent = text;
    if (className) n.className = className;
    return n;
}

async function load() {
    $("#hostError").textContent = "";
    $("#hostRefresh").disabled = true;
    try {
        if (!slug || !token) throw new Error("This link is incomplete. Please use the full link you were sent.");
        const res = await fetch(CONFIG.backendUrl, {
            method: "POST",
            headers: { "Content-Type": "text/plain;charset=utf-8" },
            body: JSON.stringify({ action: "rsvpList", slug, token })
        });
        const j = await res.json();
        if (!j.ok) throw new Error(j.error || "Could not load the replies.");

        event = j.event;
        questions = (j.questions || []).slice();
        j.replies.forEach((r) => Object.keys(r.answers || {}).forEach((id) => {
            if (!questions.some((q) => q.id === id)) questions.push({ id, label: id, type: "text", options: [] });
        }));
        const seen = new Set();
        replies = j.replies.slice().reverse().map((r) => {
            const key = nameKey(r.name);
            const replaced = seen.has(key);
            seen.add(key);
            return { ...r, replaced };
        });

        document.title = `RSVPs · ${event.title || slug}`;
        $("#hostTitle").textContent = event.title || slug;
        $("#hostMeta").textContent = [
            event.dateText,
            event.deadline ? `Reply by ${prettyDate(event.deadline)}` : "",
            j.open ? "Open for replies" : "Closed to new replies"
        ].filter(Boolean).join(" · ");
        $("#hostBody").hidden = false;
        draw();
    } catch (e) {
        $("#hostTitle").textContent = "Your RSVPs";
        $("#hostError").textContent = /fetch|network/i.test(e.message) ? "Couldn't connect. Please try again." : e.message;
    } finally {
        $("#hostRefresh").disabled = false;
    }
}

function draw() {
    const current = replies.filter((r) => !r.replaced);
    const yes = current.filter((r) => r.attending);
    const people = yes.reduce((n, r) => n + (r.guests || 1), 0);

    const stats = $("#hostStats");
    stats.replaceChildren();
    [
        [people, people === 1 ? "person attending" : "people attending"],
        [yes.length, yes.length === 1 ? "reply accepting" : "replies accepting"],
        [current.length - yes.length, "can't attend"],
        [current.length, current.length === 1 ? "reply in all" : "replies in all"]
    ].forEach(([n, label]) => {
        const box = el("div", null, "rsvp-stat");
        box.append(el("strong", String(n)), el("span", label));
        stats.append(box);
    });

    const meals = {};
    yes.forEach((r) => { if (r.meal) meals[r.meal] = (meals[r.meal] || 0) + (r.guests || 1); });
    const mealList = Object.entries(meals);
    $("#hostMeals").textContent = mealList.length
        ? "Meals: " + mealList.map(([m, n]) => `${m} ${n}`).join(" · ")
        : "";
    $("#hostMeals").hidden = !mealList.length;
    const anyMeal = replies.some((r) => r.meal);
    $("#mealHead").hidden = !anyMeal;

    // Counts for pick-one / pick-any / yes-no questions (newest replies only).
    const tallies = $("#hostTallies");
    tallies.replaceChildren();
    questions.filter((q) => ["choice", "multi", "yesno"].includes(q.type)).forEach((q) => {
        const counts = {};
        current.forEach((r) => {
            const v = r.answers?.[q.id];
            (Array.isArray(v) ? v : v ? [v] : []).forEach((x) => { counts[x] = (counts[x] || 0) + 1; });
        });
        const list = Object.entries(counts);
        if (!list.length) return;
        const p = el("p");
        p.append(el("strong", q.label + ": "), list.map(([a, n]) => `${a} ${n}`).join(" · "));
        tallies.append(p);
    });

    // A column per extra question, after Meal.
    document.querySelectorAll("th.q-col").forEach((th) => th.remove());
    const contactHead = $("#contactHead");
    questions.forEach((q) => {
        const th = el("th", q.label, "q-col");
        th.dir = "auto";
        contactHead.before(th);
    });

    const words = $("#hostSearch").value.toLowerCase().split(/\s+/).filter(Boolean);
    const rows = $("#hostRows");
    rows.replaceChildren();
    replies
        .filter((r) => words.every((w) =>
            `${r.name} ${r.note} ${r.email} ${r.phone} ${Object.values(r.answers || {}).map(answerText).join(" ")}`
                .toLowerCase().includes(w)))
        .forEach((r) => {
            const tr = el("tr", null, r.replaced ? "is-replaced" : "");
            const name = el("td", r.name);
            name.dir = "auto";
            if (r.replaced) name.title = "Replaced by a newer reply";
            const meal = el("td", r.meal);
            meal.hidden = !anyMeal;
            const note = el("td", r.note);
            note.dir = "auto";
            tr.append(
                name,
                el("td", r.attending ? "Accepts" : "Declines", r.attending ? "is-yes" : "is-no"),
                el("td", r.attending ? String(r.guests || 1) : "—"),
                meal,
                ...questions.map((q) => {
                    const td = el("td", answerText(r.answers?.[q.id]));
                    td.dir = "auto";
                    return td;
                }),
                el("td", [r.email, r.phone].filter(Boolean).join(" · ")),
                note,
                el("td", r.created)
            );
            rows.append(tr);
        });
    if (!rows.children.length) {
        const tr = el("tr");
        const td = el("td", replies.length ? "No replies match." : "No replies yet.");
        td.colSpan = 7 + questions.length;
        tr.append(td);
        rows.append(tr);
    }
}

function download(name, text, type) {
    const url = URL.createObjectURL(new Blob([text], { type }));
    const a = Object.assign(document.createElement("a"), { href: url, download: name });
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function csvCell(v) {
    const s = String(v ?? "");
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

$("#hostRefresh").addEventListener("click", load);
$("#hostSearch").addEventListener("input", draw);

$("#hostCsv").addEventListener("click", () => {
    const head = ["Name", "Reply", "Attending", "Meal", ...questions.map((q) => q.label),
        "Email", "Phone", "Note", "Received", "Counted"];
    const lines = [head, ...replies.map((r) => [
        r.name, r.attending ? "Accepts" : "Declines", r.attending ? r.guests || 1 : 0, r.meal,
        ...questions.map((q) => answerText(r.answers?.[q.id])),
        r.email, r.phone, r.note, r.created, r.replaced ? "No (newer reply)" : "Yes"
    ])].map((row) => row.map(csvCell).join(","));
    // The BOM makes Excel read Hebrew names correctly.
    download(`rsvps-${slug}.csv`, "\uFEFF" + lines.join("\r\n"), "text/csv;charset=utf-8");
});

$("#hostCopy").addEventListener("click", async (e) => {
    const b = e.currentTarget;
    try { await navigator.clipboard.writeText(rsvpUrl(slug)); b.textContent = "Copied"; }
    catch { window.prompt("Copy this link:", rsvpUrl(slug)); }
    setTimeout(() => { b.textContent = "Copy guest link"; }, 1500);
});

$("#hostQr").addEventListener("click", () => {
    download(`rsvp-qr-${slug}.svg`, qrSvgString(rsvpUrl(slug), 600), "image/svg+xml");
});

load();
