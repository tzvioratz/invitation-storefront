// The host's private RSVP list: /rsvp-host/?e=<slug>&t=<token>
// One backend call each time it's opened or refreshed.

import { CONFIG } from "./config.js";
import { normalizeSlug, rsvpUrl, qrSvgString, answerText, headcountQuestions } from "./rsvp.js";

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

// The choice the guest picked ("Dinner", "Chuppah only"…), or Accepts / Declines.
const replyText = (r) => r.reply || (r.attending ? "Accepts" : r.other ? "Other" : "Declines");
const replyTone = (r) => (r.attending ? "is-yes" : r.other ? "is-other" : "is-no");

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
        const meta = $("#hostMeta");
        meta.replaceChildren(el("span", j.open ? "Open for replies" : "Closed to new replies", "host-status " + (j.open ? "is-open" : "is-closed")));
        [event.dateText, event.deadline ? `Reply by ${prettyDate(event.deadline)}` : ""].filter(Boolean).forEach((t) => {
            meta.append(el("span", null, "host-meta-sep"), el("span", t));
        });
        $("#hostActions").hidden = false;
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
    // One box per reply choice (Dinner / Chuppah only / Can't attend…): coming first, then other, then not.
    const kind = (r) => (r.attending ? 0 : r.other ? 1 : 2);
    const choices = new Map();
    current.forEach((r) => {
        const t = replyText(r);
        const c = choices.get(t) || { n: 0, kind: kind(r) };
        c.n++;
        choices.set(t, c);
    });
    const replyBoxes = [...choices]
        .sort((a, b) => a[1].kind - b[1].kind || b[1].n - a[1].n)
        .map(([t, c]) => [t, c.n, c.n === 1 ? "reply" : "replies"]);
    [
        ["Attending", people, people === 1 ? "guest coming" : "guests coming", true],
        ...replyBoxes,
        ["Replies", current.length, "in all"]
    ].forEach(([label, n, small, main]) => {
        const box = el("div", null, "host-stat" + (main ? " is-main" : ""));
        box.append(el("span", label, "host-stat-label"), el("strong", String(n)), el("small", small));
        stats.append(box);
    });

    // Answer counts: meals (by people), then pick-one / pick-any / yes-no questions (by reply).
    const groups = [];
    const coming = {};
    yes.forEach((r) => { const t = replyText(r); coming[t] = (coming[t] || 0) + (r.guests || 1); });
    if (Object.keys(coming).length > 1) groups.push(["Guests coming to", coming]);
    const meals = {};
    yes.forEach((r) => { if (r.meal) meals[r.meal] = (meals[r.meal] || 0) + (r.guests || 1); });
    if (Object.keys(meals).length) groups.push(["Meals", meals]);
    questions.filter((q) => ["choice", "multi", "yesno"].includes(q.type)).forEach((q) => {
        const counts = {};
        (q.options.length ? q.options : q.type === "yesno" ? ["Yes", "No"] : []).forEach((o) => { counts[o] = 0; });
        let any = false;
        current.forEach((r) => {
            const v = r.answers?.[q.id];
            (Array.isArray(v) ? v : v ? [v] : []).forEach((x) => { counts[x] = (counts[x] || 0) + 1; any = true; });
        });
        if (any) groups.push([q.label, counts]);
    });
    const breakdown = $("#hostBreakdown");
    breakdown.replaceChildren(...groups.map(([title, counts]) => {
        const g = el("div", null, "host-group");
        const t = el("p", title, "host-group-title");
        t.dir = "auto";
        const chips = el("div", null, "host-chips");
        Object.entries(counts).forEach(([answer, n]) => {
            const chip = el("span", null, "host-chip");
            chip.dir = "auto";
            chip.append(answer, el("b", String(n)));
            chips.append(chip);
        });
        g.append(t, chips);
        return g;
    }));

    buildHead();
    drawRows();
}

// ---------------------------------------------------------------------------
// The table: columns, sorting and filters
// ---------------------------------------------------------------------------

let columns = [];
let shown = [];                     // the replies the table shows now, in its order (the CSV uses this)
let sort = { key: "", dir: 0 };     // dir: 1 A→Z, -1 Z→A, 0 = newest first
const filters = {};                 // column key -> chosen value (lists) or text (contains)
const BLANK = "\u0000blank";

const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: "base" });

// One entry per column: label, the cell's text, what it sorts by, and how it filters.
function makeColumns() {
    const anyMeal = replies.some((r) => r.meal);
    const cols = [
        { key: "name", label: "Name", text: (r) => r.name, dir: "auto", cls: "host-cell-name",
          render: (r, td) => { td.append(r.name); if (r.replaced) td.append(el("span", "Older reply", "host-old-tag")); } },
        { key: "reply", label: "Reply", text: replyText, list: true,
          render: (r, td) => td.append(el("span", replyText(r), "host-badge " + replyTone(r))) },
        { key: "guests", label: headcountQuestions(questions).length ? "Total" : "Guests", text: (r) => (r.attending ? String(r.guests || 1) : "—"),
          sortBy: (r) => (r.attending ? r.guests || 1 : 0), list: true, cls: "host-cell-num", sum: true },
        ...(anyMeal ? [{ key: "meal", label: "Meal", text: (r) => r.meal, list: true }] : []),
        ...questions.map((q) => ({
            key: "q:" + q.id, label: q.label, dir: "auto",
            text: (r) => answerText(r.answers?.[q.id]),
            values: (r) => { const v = r.answers?.[q.id]; return Array.isArray(v) ? v : v ? [String(v)] : []; },
            sortBy: q.type === "number" ? (r) => Number(r.answers?.[q.id] ?? -Infinity) : null,
            cls: q.type === "number" ? "host-cell-num" : "",
            sum: q.type === "number",
            // Set answers: a dropdown. Typed answers: a "contains" box. Numbers: decided by how many there are.
            list: ["choice", "multi", "yesno"].includes(q.type) ? true : q.type === "number" ? undefined : false,
            options: q.options
        })),
        { key: "contact", label: "Contact", text: (r) => [r.email, r.phone].filter(Boolean).join(" · ") },
        { key: "note", label: "Note", text: (r) => r.note, dir: "auto", cls: "host-cell-note" },
        { key: "created", label: "Received", text: (r) => r.created, cls: "host-cell-muted" }
    ];
    // With headcount questions (males + females), their total sits right after them.
    const heads = headcountQuestions(questions);
    if (heads.length) {
        const total = cols.splice(cols.findIndex((c) => c.key === "guests"), 1)[0];
        const after = Math.max(...heads.map((q) => cols.findIndex((c) => c.key === "q:" + q.id)));
        cols.splice(after + 1, 0, total);
    }

    // Columns nobody has answered yet are left out (Name, Reply and Guests always show).
    const keep = new Set(["name", "reply", "guests"]);
    const used = cols.filter((c) => keep.has(c.key) || replies.some((r) => {
        const t = c.text(r);
        return t !== "" && t !== "—";
    }));
    cols.length = 0;
    cols.push(...used);

    // A column becomes a dropdown filter when its answers are a short list (12 or fewer).
    cols.forEach((c) => {
        c.values ||= (r) => { const t = c.text(r); return t && t !== "—" ? [t] : []; };
        if (c.list === undefined || c.list === null) {
            const distinct = new Set(replies.flatMap(c.values));
            c.list = distinct.size > 0 && distinct.size <= 12 && c.key !== "name" && c.key !== "note" && c.key !== "created";
        }
    });
    return cols;
}

function buildHead() {
    columns = makeColumns();
    Object.keys(filters).forEach((k) => { if (!columns.some((c) => c.key === k)) delete filters[k]; });
    if (sort.key && !columns.some((c) => c.key === sort.key)) sort = { key: "", dir: 0 };

    const titles = el("tr");
    const controls = el("tr", null, "host-filter-row");

    columns.forEach((c) => {
        const th = el("th", null, c.cls === "host-cell-num" ? "host-cell-num" : "");
        th.setAttribute("aria-sort", sort.key === c.key ? (sort.dir > 0 ? "ascending" : "descending") : "none");
        const b = el("button", null, "host-sort");
        b.type = "button";
        b.dir = c.dir || "";
        b.append(c.label, el("span", sort.key === c.key ? (sort.dir > 0 ? "\u25B2" : "\u25BC") : "", "host-sort-mark"));
        b.title = "Sort by " + c.label;
        b.addEventListener("click", () => {
            if (sort.key !== c.key) sort = { key: c.key, dir: 1 };
            else sort = sort.dir === 1 ? { key: c.key, dir: -1 } : { key: "", dir: 0 };
            buildHead();
            drawRows();
        });
        th.append(b);
        titles.append(th);

        const fh = el("th");
        if (c.list) {
            const sel = el("select");
            sel.setAttribute("aria-label", "Filter " + c.label);
            const found = new Set(replies.flatMap(c.values));
            const ordered = [...new Set([...(c.options || []).filter((o) => found.has(o)), ...[...found].sort(collator.compare)])];
            sel.append(new Option("All", ""), ...ordered.map((v) => new Option(v, v)));
            if (replies.some((r) => !c.values(r).length)) sel.append(new Option("(blank)", BLANK));
            sel.value = filters[c.key] || "";
            if (sel.value !== (filters[c.key] || "")) delete filters[c.key];   // that answer is gone
            sel.classList.toggle("is-active", !!sel.value);
            sel.addEventListener("change", () => {
                if (sel.value) filters[c.key] = sel.value; else delete filters[c.key];
                sel.classList.toggle("is-active", !!sel.value);
                drawRows();
            });
            fh.append(sel);
        } else {
            const input = el("input");
            input.type = "search";
            input.placeholder = "Filter…";
            input.dir = "auto";
            input.setAttribute("aria-label", "Filter " + c.label);
            input.value = filters[c.key] || "";
            input.classList.toggle("is-active", !!input.value.trim());
            input.addEventListener("input", () => {
                if (input.value.trim()) filters[c.key] = input.value; else delete filters[c.key];
                input.classList.toggle("is-active", !!input.value.trim());
                drawRows();
            });
            fh.append(input);
        }
        controls.append(fh);
    });
    $("#hostHead").replaceChildren(titles, controls);
}

function matches(r) {
    if ($("#hostNewestOnly").checked && r.replaced) return false;
    const words = $("#hostSearch").value.toLowerCase().split(/\s+/).filter(Boolean);
    if (words.length) {
        const all = columns.map((c) => c.text(r)).join(" ").toLowerCase();
        if (!words.every((w) => all.includes(w))) return false;
    }
    return columns.every((c) => {
        const f = filters[c.key];
        if (!f) return true;
        if (!c.list) return c.text(r).toLowerCase().includes(f.trim().toLowerCase());
        const vals = c.values(r);
        return f === BLANK ? !vals.length : vals.includes(f);
    });
}

function drawRows() {
    let list = replies.filter(matches);
    if (sort.key) {
        const c = columns.find((x) => x.key === sort.key);
        const by = c.sortBy || c.text;
        list = list
            .map((r, i) => ({ r, i, v: by(r) }))
            .sort((a, b) => {
                // Blanks always last, whichever way.
                const ea = a.v === "" || a.v === -Infinity, eb = b.v === "" || b.v === -Infinity;
                if (ea !== eb) return ea ? 1 : -1;
                const d = typeof a.v === "number" && typeof b.v === "number" ? a.v - b.v : collator.compare(String(a.v), String(b.v));
                return d * sort.dir || a.i - b.i;
            })
            .map((x) => x.r);
    }

    shown = list;
    const rows = $("#hostRows");
    rows.replaceChildren();
    list.forEach((r) => {
        const tr = el("tr", null, r.replaced ? "is-replaced" : "");
        if (r.replaced) tr.title = "Replaced by a newer reply from the same name";
        columns.forEach((c) => {
            const td = el("td", null, c.cls || "");
            if (c.render) c.render(r, td);
            else td.textContent = c.text(r);
            if (c.dir) td.dir = c.dir;
            tr.append(td);
        });
        rows.append(tr);
    });
    if (!list.length) {
        const tr = el("tr", null, "host-empty");
        const td = el("td", replies.length ? "No replies match these filters." : "No replies yet. They'll appear here as guests respond.");
        td.colSpan = columns.length;
        tr.append(td);
        rows.append(tr);
    }

    drawTotals(list.filter((r) => !r.replaced));

    const filtering = Object.keys(filters).length || $("#hostSearch").value.trim() || $("#hostNewestOnly").checked;
    $("#hostShowing").textContent = filtering ? `${list.length} of ${replies.length} shown` : `${replies.length} repl${replies.length === 1 ? "y" : "ies"}`;
    $("#hostClear").hidden = !Object.keys(filters).length && !$("#hostSearch").value.trim() && !sort.key;
}

// A totals row under the table, for the rows shown (older duplicate replies left out).
function drawTotals(rows) {
    const foot = $("#hostFoot");
    foot.replaceChildren();
    if (!rows.length) return;
    const fmt = (n) => (Math.round(n * 100) / 100).toLocaleString();
    const tr = el("tr");
    tr.title = "Totals for the replies shown (older duplicate replies aren't counted)";
    columns.forEach((c) => {
        const td = el("td", null, c.cls === "host-cell-num" ? "host-cell-num" : "");
        if (c.key === "name") {
            td.append(el("span", "Total", "host-foot-label"), el("small", `${rows.length} repl${rows.length === 1 ? "y" : "ies"}`));
        } else if (c.key === "reply") {
            const counts = {};
            rows.forEach((r) => { const t = replyText(r); counts[t] = (counts[t] || 0) + 1; });
            Object.entries(counts).sort((a, b) => b[1] - a[1]).forEach(([t, n]) => {
                const line = el("small");
                line.dir = "auto";
                line.append(t + " ", el("b", String(n)));
                td.append(line);
            });
        } else if (c.sum) {
            const by = c.sortBy || ((r) => Number(c.text(r)));
            const total = rows.reduce((n, r) => { const v = by(r); return n + (Number.isFinite(v) ? v : 0); }, 0);
            td.append(el("strong", fmt(total)));
        } else if (c.list) {
            const counts = {};
            rows.forEach((r) => c.values(r).forEach((v) => { counts[v] = (counts[v] || 0) + 1; }));
            Object.entries(counts).sort((a, b) => b[1] - a[1]).forEach(([v, n]) => {
                const line = el("small");
                line.dir = "auto";
                line.append(v + " ", el("b", String(n)));
                td.append(line);
            });
        } else if (c.key !== "created") {
            const n = rows.filter((r) => c.text(r)).length;
            if (n) td.append(el("small", `${n} answered`));
        }
        tr.append(td);
    });
    foot.append(tr);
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
$("#hostSearch").addEventListener("input", drawRows);
$("#hostNewestOnly").addEventListener("change", drawRows);
$("#hostClear").addEventListener("click", () => {
    Object.keys(filters).forEach((k) => delete filters[k]);
    $("#hostSearch").value = "";
    sort = { key: "", dir: 0 };
    buildHead();
    drawRows();
});

$("#hostCsv").addEventListener("click", () => {
    // The table's columns, in its order, for the rows it shows (plus whether each reply counts).
    const cell = (c, r) => (c.key === "guests" ? (r.attending ? r.guests || 1 : 0) : c.text(r));
    const lines = [
        [...columns.map((c) => c.label), "Counted"],
        ...shown.map((r) => [...columns.map((c) => cell(c, r)), r.replaced ? "No (newer reply)" : "Yes"])
    ].map((row) => row.map(csvCell).join(","));
    // The BOM makes Excel read Hebrew names correctly.
    download(`rsvps-${slug}.csv`, "\uFEFF" + lines.join("\r\n"), "text/csv;charset=utf-8");
});

$("#hostCopy").addEventListener("click", async (e) => {
    const b = e.currentTarget;
    const label = b.querySelector("span");
    try { await navigator.clipboard.writeText(rsvpUrl(slug)); label.textContent = "Copied"; }
    catch { window.prompt("Copy this link:", rsvpUrl(slug)); }
    setTimeout(() => { label.textContent = "Copy guest link"; }, 1500);
});

$("#hostQr").addEventListener("click", () => {
    download(`rsvp-qr-${slug}.svg`, qrSvgString(rsvpUrl(slug), 600), "image/svg+xml");
});

load();
