// The host's private RSVP list: /rsvp-host/?e=<slug>&t=<token>
// One backend call each time it's opened or refreshed, plus one per trash / restore / added reply.

import { CONFIG } from "./config.js";
import { normalizeSlug, rsvpUrl, qrSvgString, answerText, headcountQuestions } from "./rsvp.js";

const $ = (s) => document.querySelector(s);
const params = new URLSearchParams(location.search);
const slug = normalizeSlug(params.get("e"));
const token = String(params.get("t") || "");

let all = [];          // every reply from the sheet, oldest first, trashed ones included
let replies = [];      // not in the trash: newest first, each with .replaced when a newer reply has the same name
let trash = [];        // in the trash, newest first
let viewTrash = false; // the table shows the trash instead of the replies
let event = null;
let eventQuestions = [];  // what the RSVP page asks (the "Add reply" form uses these)
let questions = [];       // table columns: the event's questions, plus any answered ones no longer asked

const TRASH_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg>';
const EDIT_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16v4zM13 7l4 4"/></svg>';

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

const friendly = (e) => (/fetch|network/i.test(e.message) ? "Couldn't connect. Please try again." : e.message);

async function call(body) {
    const res = await fetch(CONFIG.backendUrl, {
        method: "POST",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify(body)
    });
    const j = await res.json();
    if (!j.ok) throw new Error(j.error || "Something went wrong. Please try again.");
    return j;
}

// Splits the replies into the list and the trash, and marks older replies from the same name.
// Trashed replies never replace anyone.
function derive() {
    const seen = new Set();
    replies = [];
    trash = [];
    all.slice().reverse().forEach((r) => {
        if (r.deleted) {
            r.replaced = false;
            trash.push(r);
            return;
        }
        const key = nameKey(r.name);
        r.replaced = seen.has(key);
        seen.add(key);
        replies.push(r);
    });
}

// Answers to questions the event no longer asks still get a column.
function addAnsweredQuestions() {
    all.forEach((r) => Object.keys(r.answers || {}).forEach((id) => {
        if (!questions.some((q) => q.id === id)) questions.push({ id, label: id, type: "text", options: [] });
    }));
}

async function load() {
    $("#hostError").textContent = "";
    $("#hostRefresh").disabled = true;
    try {
        if (!slug || !token) throw new Error("This link is incomplete. Please use the full link you were sent.");
        const j = await call({ action: "rsvpList", slug, token });

        event = j.event;
        eventQuestions = j.questions || [];
        questions = eventQuestions.slice();
        all = j.replies.slice();
        addAnsweredQuestions();
        derive();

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
        $("#hostError").textContent = friendly(e);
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

    // The trash switch, and the toolbar for the view shown.
    const tb = $("#hostTrash");
    tb.classList.toggle("is-active", viewTrash);
    tb.setAttribute("aria-pressed", String(viewTrash));
    $("#hostTrashLabel").textContent = viewTrash ? "Back to replies" : "Trash";
    $("#hostTrashCount").textContent = viewTrash || !trash.length ? "" : String(trash.length);
    $("#hostTrashCount").hidden = viewTrash || !trash.length;
    $("#hostNewestSwitch").hidden = viewTrash;
    $("#hostTrashNote").hidden = !viewTrash;
    document.querySelector(".host-card").classList.toggle("is-trash", viewTrash);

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

// The replies the table is about: the list, or the trash.
const source = () => (viewTrash ? trash : replies);

// One entry per column: label, the cell's text, what it sorts by, and how it filters.
function makeColumns() {
    const rows = source();
    const anyMeal = rows.some((r) => r.meal);
    const cols = [
        { key: "name", label: "Name", text: (r) => r.name, dir: "auto", cls: "host-cell-name",
          render: (r, td) => {
              td.append(r.name);
              if (r.replaced) td.append(el("span", "Older reply", "host-old-tag"));
              if (r.source === "host") td.append(el("span", "Added by you", "host-added-tag"));
          } },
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
        { key: "created", label: "Received", text: (r) => r.created, cls: "host-cell-muted" },
        ...(viewTrash ? [{ key: "deleted", label: "Deleted", text: (r) => r.deleted, cls: "host-cell-muted" }] : [])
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
    const used = cols.filter((c) => keep.has(c.key) || rows.some((r) => {
        const t = c.text(r);
        return t !== "" && t !== "—";
    }));
    cols.length = 0;
    cols.push(...used);

    // A column becomes a dropdown filter when its answers are a short list (12 or fewer).
    cols.forEach((c) => {
        c.values ||= (r) => { const t = c.text(r); return t && t !== "—" ? [t] : []; };
        if (c.list === undefined || c.list === null) {
            const distinct = new Set(rows.flatMap(c.values));
            c.list = distinct.size > 0 && distinct.size <= 12 && !["name", "note", "created", "deleted"].includes(c.key);
        }
    });
    return cols;
}

function buildHead() {
    columns = makeColumns();
    const rows = source();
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
            const found = new Set(rows.flatMap(c.values));
            const ordered = [...new Set([...(c.options || []).filter((o) => found.has(o)), ...[...found].sort(collator.compare)])];
            sel.append(new Option("All", ""), ...ordered.map((v) => new Option(v, v)));
            if (rows.some((r) => !c.values(r).length)) sel.append(new Option("(blank)", BLANK));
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

    // The trash / restore buttons' column.
    const act = el("th", null, "host-cell-act");
    act.append(el("span", "Actions", "host-sr-only"));
    titles.append(act);
    controls.append(el("th", null, "host-cell-act"));

    $("#hostHead").replaceChildren(titles, controls);
}

function matches(r) {
    if (!viewTrash && $("#hostNewestOnly").checked && r.replaced) return false;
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

// The last cell of a row: edit or move to trash; in the trash, restore.
function actionCell(r) {
    const td = el("td", null, "host-cell-act");
    if (!r.id) return td;   // a row without an ID (typed into the sheet by hand) can't be changed here
    const button = (html, cls, title, label, onClick) => {
        const b = el("button", null, "host-row-btn " + cls);
        b.type = "button";
        b.disabled = !!r.busy;
        b.innerHTML = html;
        b.title = title;
        if (label) b.setAttribute("aria-label", label);
        b.addEventListener("click", onClick);
        td.append(b);
    };
    if (viewTrash) {
        button("Restore", "is-restore", "Put this reply back in the list", "", () => setDeleted(r, false));
    } else {
        button(EDIT_ICON + "<span>Edit</span>", "is-edit", "Change this reply",
            "Edit " + r.name + "'s reply", () => openAdd(r));
        button(TRASH_ICON + "<span>Delete</span>", "is-delete", "Move to trash (you can restore it from the Trash)",
            "Move " + r.name + "'s reply to trash", () => setDeleted(r, true));
    }
    return td;
}

function drawRows() {
    const rowsAll = source();
    let list = rowsAll.filter(matches);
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
        tr.append(actionCell(r));
        rows.append(tr);
    });
    if (!list.length) {
        const tr = el("tr", null, "host-empty");
        const text = viewTrash
            ? (rowsAll.length ? "No deleted replies match these filters." : "The trash is empty. Replies you delete go here, and you can restore them any time.")
            : (rowsAll.length ? "No replies match these filters." : "No replies yet. They'll appear here as guests respond.");
        const td = el("td", text);
        td.colSpan = columns.length + 1;
        tr.append(td);
        rows.append(tr);
    }

    if (viewTrash) $("#hostFoot").replaceChildren();
    else drawTotals(list.filter((r) => !r.replaced));

    const total = rowsAll.length;
    const filtering = Object.keys(filters).length || $("#hostSearch").value.trim() || (!viewTrash && $("#hostNewestOnly").checked);
    $("#hostShowing").textContent = filtering ? `${list.length} of ${total} shown`
        : viewTrash ? `${total} in trash`
        : `${total} repl${total === 1 ? "y" : "ies"}`;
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
    tr.append(el("td", null, "host-cell-act"));
    foot.append(tr);
}

// ---------------------------------------------------------------------------
// Trash and restore
// ---------------------------------------------------------------------------

let toastTimer = 0;
function toast(text, undo) {
    const t = $("#hostToast");
    $("#hostToastText").textContent = text;
    const u = $("#hostToastUndo");
    u.hidden = !undo;
    u.onclick = undo ? () => { t.hidden = true; undo(); } : null;
    t.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { t.hidden = true; }, 7000);
}

// The list changes at once; if the sheet can't be updated, it changes back.
async function setDeleted(r, del) {
    if (r.busy) return;
    const before = r.deleted;
    r.deleted = del ? (r.deleted || "just now") : "";
    r.busy = true;
    derive();
    draw();
    toast(del ? `${r.name}'s reply moved to trash.` : `${r.name}'s reply restored.`, () => setDeleted(r, !del));
    try {
        const j = await call({ action: "rsvpHostDelete", slug, token, id: r.id, deleted: del });
        r.deleted = del ? (j.deleted || r.deleted) : "";
    } catch (e) {
        r.deleted = before;
        $("#hostToast").hidden = true;
        $("#hostError").textContent = (del ? "Couldn't move that reply to trash: " : "Couldn't restore that reply: ") + friendly(e);
    } finally {
        r.busy = false;
        derive();
        draw();
    }
}

$("#hostTrash").addEventListener("click", () => {
    viewTrash = !viewTrash;
    draw();
});

// ---------------------------------------------------------------------------
// Add a reply by hand (mailed-in cards, phone calls…). Nothing but the name is required.
// ---------------------------------------------------------------------------

let addChoices = [];
let editing = null;   // the reply being edited, or null when adding a new one

// The reply choices to offer: the ones guests have picked, plus Accepts / Declines if none of that kind.
function replyChoices() {
    const map = new Map();
    all.forEach((r) => {
        const text = replyText(r);
        if (!map.has(text)) map.set(text, { text, reply: r.reply, kind: r.attending ? "yes" : r.other ? "other" : "no" });
    });
    const list = [...map.values()];
    if (!list.some((c) => c.kind === "yes")) list.push({ text: "Accepts", reply: "", kind: "yes" });
    if (!list.some((c) => c.kind === "no")) list.push({ text: "Declines", reply: "", kind: "no" });
    const order = { yes: 0, other: 1, no: 2 };
    return list.sort((a, b) => order[a.kind] - order[b.kind]);
}

let fieldSeq = 0;
function field(labelText, control) {
    const wrap = el("div", null, "host-field");
    control.id ||= "hostAddField" + ++fieldSeq;
    const label = el("label", labelText);
    label.htmlFor = control.id;
    label.dir = "auto";
    wrap.append(label, control);
    return wrap;
}

function questionField(q) {
    const name = "q:" + q.id;
    if (q.type === "multi") {
        const fs = el("fieldset", null, "host-field host-field-group");
        const lg = el("legend", q.label);
        lg.dir = "auto";
        fs.append(lg);
        q.options.forEach((o) => {
            const lab = el("label", null, "host-check");
            lab.dir = "auto";
            const cb = el("input");
            cb.type = "checkbox";
            cb.name = name;
            cb.value = o;
            lab.append(cb, " " + o);
            fs.append(lab);
        });
        return fs;
    }
    let c;
    if (q.type === "choice" || q.type === "yesno") {
        c = el("select");
        c.append(new Option("—", ""), ...(q.type === "yesno" ? ["Yes", "No"] : q.options).map((o) => new Option(o, o)));
        c.dir = "auto";
    } else if (q.type === "long") {
        c = el("textarea");
        c.rows = 3;
        c.maxLength = 2000;
        c.dir = "auto";
    } else if (q.type === "number") {
        c = el("input");
        c.type = "number";
        c.min = "0";
        c.max = "9999";
        c.step = q.countsGuests ? "1" : "any";
        c.inputMode = q.countsGuests ? "numeric" : "decimal";
    } else {
        c = el("input");
        c.type = "text";
        c.maxLength = 500;
        c.dir = "auto";
    }
    c.name = name;
    return field(q.label, c);
}

// r: a reply to edit (the form opens filled in with it), or nothing to add a new one.
// Saving an edit adds the changed reply and moves the old one to the trash.
function openAdd(r) {
    editing = r && r.id ? r : null;
    const box = $("#hostAddFields");
    box.replaceChildren();
    $("#hostAddError").textContent = "";
    $("#hostAddTitle").textContent = editing ? "Edit reply" : "Add a reply";
    $(".host-dialog-note").textContent = editing
        ? "Change anything below. The old version goes to the Trash, so you can restore it if needed."
        : "For guests who replied by mail or phone. Only the name is needed; leave anything you don't know blank.";
    $("#hostAddSave").textContent = editing ? "Save changes" : "Add reply";
    addChoices = replyChoices();

    const name = el("input");
    name.name = "name";
    name.required = true;
    name.maxLength = 120;
    name.autocomplete = "off";
    name.dir = "auto";
    box.append(field("Name", name));

    const sel = el("select");
    sel.name = "reply";
    sel.dir = "auto";
    addChoices.forEach((c, i) => sel.append(new Option(c.text, String(i))));
    box.append(field("Reply", sel));

    if (!headcountQuestions(eventQuestions).length) {
        const g = el("input");
        g.type = "number";
        g.name = "guests";
        g.min = "1";
        g.max = "9999";
        g.step = "1";
        g.inputMode = "numeric";
        g.placeholder = "1";
        const f = field("Number attending", g);
        f.dataset.attending = "";
        box.append(f);
    }

    eventQuestions.forEach((q) => {
        const f = questionField(q);
        if (q.onlyIfAttending) f.dataset.attending = "";
        box.append(f);
    });

    const email = el("input");
    email.type = "email";
    email.name = "email";
    email.maxLength = 200;
    const phone = el("input");
    phone.type = "tel";
    phone.name = "phone";
    phone.maxLength = 40;
    const note = el("textarea");
    note.name = "note";
    note.rows = 2;
    note.maxLength = 1000;
    note.dir = "auto";
    box.append(field("Email", email), field("Phone", phone), field("Note", note));

    // Questions only asked of guests who are coming show only for a "coming" reply.
    const sync = () => {
        const yes = addChoices[sel.value]?.kind === "yes";
        box.querySelectorAll("[data-attending]").forEach((n) => { n.hidden = !yes; });
    };
    if (editing) fillForm(editing, $("#hostAddForm"));
    sel.addEventListener("change", sync);
    sync();

    $("#hostAdd").showModal();
    name.focus();
}

// Puts a reply's answers into the form.
function fillForm(r, f) {
    const set = (n, v) => { if (f.elements[n]) f.elements[n].value = v == null ? "" : String(v); };
    set("name", r.name);
    const i = addChoices.findIndex((c) => c.text === replyText(r));
    if (i >= 0) set("reply", i);
    if (r.attending && !headcountQuestions(eventQuestions).length) set("guests", r.guests || 1);
    eventQuestions.forEach((q) => {
        const v = r.answers?.[q.id];
        if (v == null || v === "") return;
        if (q.type === "multi") {
            const picked = Array.isArray(v) ? v.map(String) : [String(v)];
            f.querySelectorAll(`input[name="q:${q.id}"]`).forEach((cb) => { cb.checked = picked.includes(cb.value); });
        } else {
            set("q:" + q.id, answerText(v));   // a pick-one answer that's no longer an option stays blank
        }
    });
    set("email", r.email);
    set("phone", r.phone);
    set("note", r.note);
}

$("#hostAddOpen").addEventListener("click", () => openAdd());
$("#hostAddCancel").addEventListener("click", () => $("#hostAdd").close());

$("#hostAddForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const f = e.currentTarget;
    const choice = addChoices[f.elements.reply.value] || addChoices[0];
    const yes = choice.kind === "yes";
    const val = (n) => String(f.elements[n]?.value || "").trim();

    const answers = {};
    eventQuestions.forEach((q) => {
        if (q.onlyIfAttending && !yes) return;
        if (q.type === "multi") {
            const v = [...f.querySelectorAll(`input[name="q:${q.id}"]:checked`)].map((x) => x.value);
            if (v.length) answers[q.id] = v;
        } else {
            const v = val("q:" + q.id);
            if (v) answers[q.id] = v;
        }
    });

    // Answers to questions the event no longer asks are kept as they were.
    if (editing) {
        Object.entries(editing.answers || {}).forEach(([id, v]) => {
            if (!eventQuestions.some((q) => q.id === id)) answers[id] = v;
        });
    }

    const old = editing;
    const save = $("#hostAddSave");
    save.disabled = true;
    save.textContent = old ? "Saving…" : "Adding…";
    $("#hostAddError").textContent = "";
    try {
        const j = await call({
            action: "rsvpHostAdd", slug, token,
            name: val("name"), attending: choice.kind, reply: choice.reply,
            guests: yes ? val("guests") : "", answers,
            email: val("email"), phone: val("phone"), note: val("note")
        });
        all.push(j.reply);
        // An edit: the new version is saved, so the old one goes to the trash.
        let oldError = "";
        if (old) {
            try {
                const d = await call({ action: "rsvpHostDelete", slug, token, id: old.id, deleted: true });
                old.deleted = d.deleted || "just now";
            } catch (err) {
                oldError = friendly(err);
            }
        }
        addAnsweredQuestions();
        derive();
        viewTrash = false;
        draw();
        $("#hostAdd").close();
        if (oldError) {
            $("#hostError").textContent = `The changes were saved, but the old version of ${old.name}'s reply ` +
                `couldn't be moved to trash (${oldError}). Please delete it yourself.`;
        }
        toast(old ? `Saved changes to ${j.reply.name}'s reply.` : `Added ${j.reply.name}'s reply.`);
    } catch (err) {
        $("#hostAddError").textContent = friendly(err);
    } finally {
        save.disabled = false;
        save.textContent = old ? "Save changes" : "Add reply";
    }
});

// ---------------------------------------------------------------------------
// Downloads and links
// ---------------------------------------------------------------------------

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
    const counted = (r) => (r.deleted ? "No (in trash)" : r.replaced ? "No (newer reply)" : "Yes");
    const lines = [
        [...columns.map((c) => c.label), "Counted"],
        ...shown.map((r) => [...columns.map((c) => cell(c, r)), counted(r)])
    ].map((row) => row.map(csvCell).join(","));
    // The BOM makes Excel read Hebrew names correctly.
    download(`rsvps-${slug}${viewTrash ? "-trash" : ""}.csv`, "\uFEFF" + lines.join("\r\n"), "text/csv;charset=utf-8");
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
