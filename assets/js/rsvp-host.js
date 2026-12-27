// The host's private RSVP list: /rsvp-host/?e=<slug>&t=<token>
// One backend call each time it's opened or refreshed, plus one per trash / restore / added reply.
// Two things are kept only in this browser and never sent anywhere: the host's guest list
// (to see who hasn't replied) and which replies they've already seen (to mark new ones).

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
let onlyNew = false;   // the table shows only replies that are new since the last visit
let event = null;
let eventQuestions = [];  // what the RSVP page asks (the add / edit form uses these)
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

// The event's stored reply choices ([{ label, kind }]), if it has any.
const storedChoices = () => (Array.isArray(event?.settings?.choices) ? event.settings.choices : []);

// ---------------------------------------------------------------------------
// Kept in this browser only (localStorage). Never sent to the server.
// ---------------------------------------------------------------------------

const store = {
    get(key, fallback) {
        try {
            const v = localStorage.getItem(key);
            return v == null ? fallback : JSON.parse(v);
        } catch { return fallback; }
    },
    set(key, value) {
        try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* private mode or full: just not kept */ }
    }
};
const SEEN_KEY = `rsvpHost.seen.${slug}`;      // { ids: [reply ids already seen], at: time of the last visit }
const GUESTS_KEY = `rsvpHost.guests.${slug}`;  // { text: the pasted list, marked: [names], unlinked: [names] }

// ── New since the last visit ──

let newIds = new Set();   // replies that weren't there last visit (kept for this whole visit, through refreshes)
let lastVisit = 0;

function trackNew() {
    const saved = store.get(SEEN_KEY, null);
    const ids = all.map((r) => r.id).filter(Boolean);
    if (saved && Array.isArray(saved.ids)) {
        const seen = new Set(saved.ids);
        ids.forEach((id) => { if (!seen.has(id)) newIds.add(id); });
        if (!lastVisit) lastVisit = Number(saved.at) || 0;
    }
    // First visit: nothing is "new". Afterwards: everything shown now counts as seen next time.
    store.set(SEEN_KEY, { ids: ids.slice(-5000), at: Date.now() });
}

// A reply the host made here isn't "new" to them.
function rememberSeen(id) {
    const saved = store.get(SEEN_KEY, { ids: [], at: Date.now() });
    saved.ids = [...(saved.ids || []), id].slice(-5000);
    store.set(SEEN_KEY, saved);
}

const visitText = (t) => new Date(t).toLocaleString(undefined, { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });

// ── The host's guest lists: who hasn't replied ──
// Works like a bank feed: names are matched to replies automatically, but each match waits in
// "To review" until the host approves it or says "Not them". The host can also match any guest
// to any reply by hand, and sees the replies that didn't match anyone on the list.
// One list per side when the event asks which side guests are coming for (each side usually
// keeps its own list); otherwise one list. Suggestions for a side's list come only from replies
// from that side, plus replies that didn't say (e.g. declines that skipped the question).

let guestLists = loadGuestLists();   // [{ side, text, marked, links, rejected, unlinked }]
let guestView = 0;                   // which list the panel shows
let guestTab = "";                   // "review" | "waiting" | "done" | "extra"; "" = pick one
let listEditing = -1;                // the list open in the dialog, or -1 for a new one

function loadGuestLists() {
    const g = store.get(GUESTS_KEY, null);
    const clean = (x) => ({
        side: String(x?.side || ""),
        text: String(x?.text || ""),
        marked: Array.isArray(x?.marked) ? x.marked : [],        // marked "replied" by hand (no reply here)
        // guest key -> { id, nk, hand }: matches the host approved (or made, when hand is set)
        links: x?.links && typeof x.links === "object" && !Array.isArray(x.links) ? x.links : {},
        rejected: Array.isArray(x?.rejected) ? x.rejected : [],  // "guest key\nreply id": "Not them"
        unlinked: Array.isArray(x?.unlinked) ? x.unlinked : []   // from older versions: never suggest by name
    });
    if (Array.isArray(g?.lists)) return g.lists.map(clean).filter((l) => l.text.trim());
    return g?.text ? [clean(g)] : [];   // saved before lists had sides
}
const saveGuestLists = () => store.set(GUESTS_KEY, { lists: guestLists });

// The event's "which side" question (Kallah / Chosson…), if it asks one.
const SIDE_WORDS = /\b(side|sides|kallah|kalla|chosson|chasan|chatan|bride|groom)\b|צד|כלה|חתן/i;
function sideQuestion() {
    return eventQuestions.find((q) => (q.type === "choice" || q.type === "multi") && q.options.length >= 2 &&
        (SIDE_WORDS.test(q.label) || q.options.some((o) => SIDE_WORDS.test(o)))) || null;
}
const sideAnswers = (r, q) => {
    const v = q ? r.answers?.[q.id] : null;
    return Array.isArray(v) ? v.map(String) : v ? [String(v)] : [];
};
const listName = (l) => (l.side ? `${l.side} list` : guestLists.length > 1 ? "Both sides" : "Guest list");

// One name per line, optionally followed by how many are invited: "Cohen family, 4" or
// "Cohen family<tab>4" (two columns pasted from a spreadsheet).
function parseGuestList(text) {
    const seen = new Set();
    return String(text || "").split(/\r?\n/).map((line) => {
        let name = line.trim();
        let count = 0;
        if (name.includes("\t")) {
            // Pasted from a spreadsheet: first column is the name, the second a count (if it's a number).
            const [first, second = ""] = name.split("\t");
            name = first.trim();
            if (/^\d{1,4}$/.test(second.trim())) count = Number(second.trim());
        } else {
            const m = name.match(/^(.*?)\s*[,;]\s*(\d{1,4})\s*$/);
            if (m && m[1].trim()) {
                name = m[1].trim();
                count = Number(m[2]);
            }
        }
        name = name.replace(/^["']|["']$/g, "").replace(/\s+/g, " ").slice(0, 120);
        if (!name || seen.has(nameKey(name))) return null;
        seen.add(nameKey(name));
        return { name, count };
    }).filter(Boolean);
}

// Words that don't tell people apart ("The Cohen Family" matches "Dovy Cohen").
const STOP_WORDS = new Set(["family", "the", "and", "mr", "mrs", "ms", "miss", "dr", "rabbi", "rav", "rebbetzin",
    "משפחת", "משפ", "הרב", "מר", "גב", "הגב", "ר"]);
const nameWords = (n) => nameKey(n).replace(/[^\p{L}\p{N}]+/gu, " ").split(" ")
    .filter((w) => w.length >= 2 && !STOP_WORDS.has(w));
const within = (a, b) => a.every((w) => b.includes(w));

// A reply's ID for remembering matches (rows typed into the sheet by hand have none: use the name).
const rid = (r) => r.id || "n:" + nameKey(r.name);
const rejectKey = (guestKey, r) => guestKey + "\n" + rid(r);

// The reply a saved match points to. When that person replied again (or the host edited the reply),
// their newest reply with the same name takes its place.
function linkedReply(link, current) {
    if (!link) return null;
    return current.find((r) => link.id && r.id === link.id) ||
        current.find((r) => nameKey(r.name) === link.nk) || null;
}

// Every name on a list, in one of four states:
//   done    - matched to a reply the host approved or picked, or marked "replied" by hand
//   review  - a suggested match waiting for the host (how: "exact" same name, "similar" same words)
//   waiting - no reply yet
// plus extra: the replies (from this list's side) that aren't matched to anyone on it.
// Suggestions: 1) the same name; 2) one name's words all appear in the other's, but only when exactly
// one reply fits (two Cohen replies for "Cohen family" stays unmatched rather than guessing).
function guestStatus(list) {
    const sq = sideQuestion();
    const fromSide = (r) => {
        if (!list.side || !sq) return true;
        const sides = sideAnswers(r, sq);
        return !sides.length || sides.includes(list.side);
    };
    const current = replies.filter((r) => !r.replaced);
    const pool = current.filter(fromSide).map((r) => ({ r, key: nameKey(r.name), words: nameWords(r.name) }));
    const used = new Set();
    const rejected = new Set(list.rejected);
    const noAuto = new Set(list.unlinked);
    const marked = new Set(list.marked);
    const guests = parseGuestList(list.text).map((g) => ({
        ...g, key: nameKey(g.name), words: nameWords(g.name), state: "waiting", reply: null, how: ""
    }));

    // Matches the host already made come first, from any side.
    guests.forEach((g) => {
        const link = list.links[g.key];
        const r = linkedReply(link, current);
        if (r) { used.add(r); g.reply = r; g.state = "done"; g.how = link.hand ? "hand" : "approved"; }
        else if (marked.has(g.key)) { g.state = "done"; g.how = "marked"; }
    });

    const free = (x, g) => !used.has(x.r) && !rejected.has(rejectKey(g.key, x.r));
    guests.forEach((g) => {
        if (g.state !== "waiting" || noAuto.has(g.key)) return;
        const p = pool.find((x) => free(x, g) && x.key === g.key);
        if (p) { used.add(p.r); g.reply = p.r; g.state = "review"; g.how = "exact"; }
    });
    guests.forEach((g) => {
        if (g.state !== "waiting" || noAuto.has(g.key) || !g.words.length) return;
        const fits = pool.filter((x) => free(x, g) && x.words.length && (within(g.words, x.words) || within(x.words, g.words)));
        if (fits.length === 1) { used.add(fits[0].r); g.reply = fits[0].r; g.state = "review"; g.how = "similar"; }
    });

    const extra = pool.filter((x) => !used.has(x.r)).map((x) => x.r);
    return { guests, extra };
}

// Every change to a list goes through here: saved, redrawn, and (with a message) undoable.
function changeList(list, fn, message) {
    const before = JSON.stringify({ text: list.text, marked: list.marked, links: list.links, rejected: list.rejected });
    fn();
    saveGuestLists();
    draw();
    if (message) toast(message, () => { Object.assign(list, JSON.parse(before)); saveGuestLists(); draw(); });
}

function setLink(list, key, r, hand) {
    list.links = { ...list.links, [key]: { id: r.id || "", nk: nameKey(r.name), ...(hand ? { hand: true } : {}) } };
    list.marked = list.marked.filter((k) => k !== key);
    list.rejected = list.rejected.filter((k) => k !== rejectKey(key, r));
}
function addRejected(list, key, r) {
    list.rejected = [...new Set([...list.rejected, rejectKey(key, r)])];
}

// When the host edits a reply, the edited copy is a new reply: matches follow it.
function retargetLinks(oldReply, newReply) {
    let changed = false;
    guestLists.forEach((l) => Object.entries(l.links).forEach(([k, v]) => {
        if (v.id && v.id === oldReply.id) {
            l.links[k] = { ...v, id: newReply.id || "", nk: nameKey(newReply.name) };
            changed = true;
        }
    }));
    if (changed) saveGuestLists();
}

// The sides that don't have a list on this device yet.
function freeSides() {
    const sq = sideQuestion();
    if (!sq) return [];
    return sq.options.filter((o) => !guestLists.some((l) => l.side === o));
}

// ── The "find a match" picker: a searchable list to choose one from ──

let pickItems = [];
let pickOnPick = null;

function openPicker(title, note, items, onPick) {
    pickItems = items;
    pickOnPick = onPick;
    $("#hostPickTitle").textContent = title;
    $("#hostPickNote").textContent = note;
    $("#hostPickSearch").value = "";
    drawPicker();
    $("#hostPick").showModal();
    $("#hostPickSearch").focus();
}
function pickerMatches() {
    const words = $("#hostPickSearch").value.toLowerCase().split(/\s+/).filter(Boolean);
    return pickItems.filter((it) => words.every((w) => it.search.toLowerCase().includes(w)));
}
function drawPicker() {
    const items = pickerMatches();
    const ul = $("#hostPickList");
    ul.replaceChildren(...items.slice(0, 300).map((it) => {
        const li = el("li");
        const b = el("button", null, "host-pick-item");
        b.type = "button";
        const who = el("span", null, "host-pick-who");
        const n = el("span", null, "host-pick-name");
        n.dir = "auto";
        if (it.isNew) n.append(Object.assign(el("span", null, "host-new-dot"), { title: "New since your last visit" }));
        n.append(it.label);
        who.append(n);
        if (it.sub) {
            const s = el("small", it.sub);
            s.dir = "auto";
            who.append(s);
        }
        b.append(who);
        if (it.badge) b.append(el("span", it.badge.text, "host-badge " + it.badge.tone));
        b.addEventListener("click", () => pick(it));
        li.append(b);
        return li;
    }));
    if (!items.length) ul.append(el("li", pickItems.length ? "Nothing matches that search." : "There's nothing to choose from yet.", "host-guest-empty"));
}
function pick(it) {
    $("#hostPick").close();
    pickOnPick?.(it.value);
}
$("#hostPickSearch").addEventListener("input", drawPicker);
$("#hostPickSearch").addEventListener("keydown", (e) => {
    if (e.key !== "Enter") return;
    e.preventDefault();
    const first = pickerMatches()[0];
    if (first) pick(first);
});
$("#hostPickCancel").addEventListener("click", () => $("#hostPick").close());
$("#hostPickForm").addEventListener("submit", (e) => e.preventDefault());

// Guest → reply: any current reply, closest names first, then replies nobody is matched to.
function findReplyFor(list, g, st) {
    const takenBy = new Map();
    st.guests.forEach((x) => { if (x.reply && x !== g) takenBy.set(x.reply, x); });
    const extra = new Set(st.extra);
    const score = (r) => nameWords(r.name).filter((w) => g.words.includes(w)).length;
    const items = replies.filter((r) => !r.replaced)
        .map((r) => ({ r, s: score(r), e: extra.has(r) ? 1 : 0 }))
        .sort((a, b) => b.s - a.s || b.e - a.e || collator.compare(a.r.name, b.r.name))
        .map(({ r }) => {
            const other = takenBy.get(r);
            return {
                value: r, label: r.name, isNew: newIds.has(r.id),
                badge: { text: replyText(r), tone: replyTone(r) },
                // Only worth saying when picking it would take it from someone else.
                sub: other ? `${other.state === "review" ? "Suggested for" : "Matched to"} ${other.name}` : "",
                search: [r.name, replyText(r), r.note, r.email, r.phone].filter(Boolean).join(" ")
            };
        });
    openPicker(`Find ${g.name}'s reply`, "Choose the reply that came from them, even if it's under another name.", items,
        (r) => changeList(list, () => setLink(list, g.key, r, true), `Matched ${g.name} to ${r.name}'s reply.`));
}

// Reply → guest: names on the list that aren't done yet, closest names first.
function findGuestFor(list, r, st) {
    const words = nameWords(r.name);
    const items = st.guests.filter((g) => g.state !== "done")
        .map((g) => ({ g, s: g.words.filter((w) => words.includes(w)).length }))
        .sort((a, b) => b.s - a.s || collator.compare(a.g.name, b.g.name))
        .map(({ g }) => ({
            value: g, label: g.name,
            sub: g.count ? `${g.count} invited` : "",
            search: g.name
        }));
    openPicker(`Who is "${r.name}"?`, `Choose the name on your ${listName(list)} this reply came from.`, items,
        (g) => changeList(list, () => setLink(list, g.key, r, true), `Matched ${g.name} to ${r.name}'s reply.`));
}

function drawGuests() {
    if (guestView >= guestLists.length) guestView = 0;
    const list = guestLists[guestView];
    const st = list ? guestStatus(list) : { guests: [], extra: [] };
    const by = (s) => st.guests.filter((g) => g.state === s);
    const review = by("review"), waiting = by("waiting"), done = by("done"), extra = st.extra;
    $("#hostGuestsEmpty").hidden = !!list;
    $("#hostGuestsMain").hidden = !list;
    $("#hostGuestsCopy").hidden = !waiting.length;
    $("#hostGuestsEdit").hidden = !list;
    // Another side's list can be added on this device too.
    $("#hostGuestsAdd").hidden = !list || !freeSides().length;
    $("#hostGuestsAdd").textContent = freeSides().length === 1 ? `Add ${freeSides()[0]} list` : "Add another list";
    if (!list) return;
    if (!guestTab) guestTab = review.length || extra.length ? "review" : "waiting";

    // Which list (only when there's more than one).
    const switcher = $("#hostGuestLists");
    switcher.hidden = guestLists.length < 2;
    switcher.replaceChildren(...guestLists.map((l, i) => {
        const b = el("button", null, "host-list-switch" + (i === guestView ? " is-active" : ""));
        b.type = "button";
        b.dir = "auto";
        b.setAttribute("aria-pressed", String(i === guestView));
        const ls = guestStatus(l);
        const r = ls.guests.filter((g) => g.state === "review").length + ls.extra.length;
        b.append(listName(l), el("small", ` · ${r ? `${r} to review · ` : ""}${ls.guests.filter((g) => g.state === "waiting").length} not replied`));
        b.addEventListener("click", () => { guestView = i; guestTab = ""; drawGuests(); });
        return b;
    }));
    $("#hostGuestsSide").hidden = !(list.side && sideQuestion());
    $("#hostGuestsSide").textContent = list.side
        ? `Suggestions come only from replies that answered "${list.side}" (or didn't say which side).` : "";

    // To review holds both: suggested matches to approve, and replies that matched no one.
    const tabs = [["review", "To review", review.length + extra.length], ["waiting", "Not replied", waiting.length],
        ["done", "Replied", done.length]];
    if (!tabs.some(([id]) => id === guestTab)) guestTab = "review";
    $("#hostGuestTabs").replaceChildren(...tabs.map(([id, label, n]) => {
        const b = el("button", null, "host-tab" + (guestTab === id ? " is-active" : "") + (id === "review" && n ? " has-review" : ""));
        b.append(label, el("b", String(n)));
        b.type = "button";
        b.setAttribute("role", "tab");
        b.setAttribute("aria-selected", String(guestTab === id));
        b.addEventListener("click", () => { guestTab = id; drawGuests(); });
        return b;
    }));

    const ul = $("#hostGuestList");
    ul.replaceChildren();
    // A heading over each part of To review: what it is, what to do, and (for matches) "Approve all".
    const heading = (title, n, hint, button) => {
        const li = el("li", null, "host-guest-group");
        const t = el("div", null, "host-guest-group-text");
        t.append(el("strong", `${title} · ${n}`), el("small", hint));
        li.append(t);
        if (button) li.append(button);
        ul.append(li);
    };
    let shownList;
    if (guestTab === "review") {
        shownList = [];
        if (review.length) {
            const all = el("button", review.length === 1 ? "Approve" : `Approve all ${review.length}`, "host-btn host-btn-primary");
            all.type = "button";
            all.addEventListener("click", () => changeList(list,
                () => review.forEach((g) => setLink(list, g.key, g.reply, false)),
                `Approved ${review.length} match${review.length === 1 ? "" : "es"}.`));
            shownList.push({ heading: ["Suggested matches", review.length, "Approve each one, or choose \"Not them\" if the reply is from someone else.", all] });
            review.forEach((g) => shownList.push({ kind: "review", item: g }));
        }
        if (extra.length) {
            shownList.push({ heading: ["Not on your list", extra.length, "Replies that matched no one. Match each to a guest, or add them to your list."] });
            extra.forEach((r) => shownList.push({ kind: "extra", item: r }));
        }
    } else {
        shownList = (guestTab === "waiting" ? waiting : done).map((g) => ({ kind: g.state, item: g }));
    }
    if (!shownList.length) {
        const empty = {
            review: "Nothing to review. New matches and replies show up here as they come in.",
            waiting: "Everyone on this list has replied.",
            done: "No one on this list has replied yet."
        }[guestTab];
        ul.append(el("li", empty, "host-guest-empty"));
        return;
    }

    const sq = sideQuestion();
    const replyLine = (r, prefix) => {
        const line = el("div", null, "host-guest-match");
        if (prefix) line.append(el("span", prefix, "host-match-arrow"));
        if (newIds.has(r.id)) line.append(Object.assign(el("span", null, "host-new-dot"), { title: "New since your last visit" }));
        const n = el("span", r.name, "host-match-name");
        n.dir = "auto";
        line.append(n, el("span", replyText(r), "host-badge " + replyTone(r)));
        if (r.attending && (r.guests || 1) > 1) line.append(el("small", `${r.guests} coming`));
        return line;
    };

    shownList.forEach(({ heading: h, kind, item }) => {
        if (h) { heading(...h); return; }
        const li = el("li", null, "host-guest");
        const who = el("div", null, "host-guest-who");
        const acts = el("div", null, "host-guest-acts");
        const btn = (label, title, onClick, primary) => {
            const b = el("button", label, primary ? "host-btn host-btn-primary host-btn-sm" : "host-link");
            b.type = "button";
            b.title = title;
            b.addEventListener("click", onClick);
            acts.append(b);
        };
        const nameLine = (name, count) => {
            const top = el("div", null, "host-guest-top");
            const n = el("span", name, "host-guest-name");
            n.dir = "auto";
            top.append(n);
            if (count) top.append(el("small", ` · ${count} invited`));
            return top;
        };

        if (kind === "extra") {
            // A reply that isn't matched to anyone on the list.
            const r = item;
            if (newIds.has(r.id)) li.classList.add("is-new");
            who.append(replyLine(r));
            const when = el("small", r.created ? `Received ${r.created}` : "", "host-guest-how");
            if (when.textContent) who.append(when);
            btn("Match to guest", "Choose who on your list this reply is from", () => findGuestFor(list, r, st), true);
            btn("Add to list", "Add this name to your guest list, matched to this reply", () => changeList(list, () => {
                if (!parseGuestList(list.text).some((g) => g.key === nameKey(r.name))) list.text = list.text.trimEnd() + "\n" + r.name;
                setLink(list, nameKey(r.name), r, true);
            }, `Added ${r.name} to your ${listName(list)}.`));
        } else {
            const g = item;
            who.append(nameLine(g.name, g.count));
            if (g.state === "review") {
                li.classList.add("is-review");
                if (newIds.has(g.reply.id)) li.classList.add("is-new");
                const line = replyLine(g.reply, "→");
                line.append(el("span", g.how === "exact" ? "Same name" : "Similar name", "host-match-tag"));
                who.append(line);
                btn("Approve", "Yes, this reply is from them", () => changeList(list, () => setLink(list, g.key, g.reply, false)), true);
                btn("Not them", "This reply is from someone else: don't suggest it for them again", () => changeList(list,
                    () => addRejected(list, g.key, g.reply), `"${g.reply.name}" won't be suggested for ${g.name} again.`));
                btn("Find other", "Choose a different reply for them", () => findReplyFor(list, g, st));
            } else if (g.state === "done") {
                if (g.how === "marked") {
                    who.append(el("small", "Marked as replied", "host-guest-how"));
                    btn("Undo", "Put them back on the not-replied list", () => changeList(list,
                        () => { list.marked = list.marked.filter((k) => k !== g.key); }));
                } else {
                    const line = replyLine(g.reply, "→");
                    line.append(el("span", g.reply.source === "host" ? "Added by you" : g.how === "hand" ? "Matched by you" : "Approved", "host-match-tag is-ok"));
                    who.append(line);
                    btn("Unmatch", "Wrong match: take it off and don't suggest this reply for them again", () => changeList(list, () => {
                        const links = { ...list.links };
                        delete links[g.key];
                        list.links = links;
                        addRejected(list, g.key, g.reply);
                    }, `Unmatched ${g.name}.`));
                }
            } else {
                // A side's list fills in the side on the reply too.
                const answers = list.side && sq ? { [sq.id]: sq.type === "multi" ? [list.side] : list.side } : {};
                btn("Find reply", "They replied under another name: choose their reply", () => findReplyFor(list, g, st), true);
                btn("Mark replied", "They replied by mail, phone or in person: fill in their answers",
                    () => openAdd(null, { name: g.name, answers, link: { list, key: g.key } }));
            }
        }
        li.append(who, acts);
        ul.append(li);
    });
}

$("#hostGuestsCopy").addEventListener("click", async () => {
    const list = guestLists[guestView];
    const names = list ? guestStatus(list).guests.filter((g) => g.state === "waiting").map((g) => g.name).join("\n") : "";
    try {
        await navigator.clipboard.writeText(names);
        toast("Copied the names of everyone on this list who hasn't replied.");
    } catch {
        window.prompt("Copy these names:", names);
    }
});

// The guest list dialog. i: the list to edit, or -1 for a new one.
function openGuestList(i) {
    listEditing = i;
    const list = guestLists[i];
    const sq = sideQuestion();
    $("#hostListError").textContent = "";
    $("#hostListTitle").textContent = !list ? "Add a guest list" : list.side ? `Edit ${list.side} list` : "Edit guest list";
    $("#hostListText").value = list ? list.text : "";

    // "Whose list is this?" only when the event asks which side guests are coming for.
    const field = $("#hostListSideField");
    field.hidden = !sq;
    if (sq) {
        $("#hostListSideLabel").textContent = `Whose list is this? (${sq.label})`;
        const sel = $("#hostListSide");
        sel.replaceChildren(
            new Option("Choose…", "", true, false),
            ...sq.options.map((o) => new Option(o, o)),
            new Option("Both sides (match all replies)", "*")
        );
        sel.options[0].disabled = true;
        sel.value = list ? (list.side || "*") : (freeSides()[0] ?? "");
        sel.required = true;
    } else {
        $("#hostListSide").required = false;
    }
    $("#hostList").showModal();
    $("#hostListText").focus();
}
$("#hostGuestsEdit").addEventListener("click", () => openGuestList(guestView));
$("#hostGuestsAdd").addEventListener("click", () => openGuestList(-1));
$("#hostGuestsStart").addEventListener("click", () => openGuestList(-1));
$("#hostListCancel").addEventListener("click", () => $("#hostList").close());
$("#hostListFile").addEventListener("change", async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const box = $("#hostListText");
    box.value = (box.value.trim() ? box.value.trimEnd() + "\n" : "") + text.replace(/^\uFEFF/, "");
    e.target.value = "";
});
$("#hostListDownload").addEventListener("click", () => {
    const list = guestLists[listEditing];
    const tag = list?.side ? "-" + normalizeSlug(list.side) : "";
    download(`guest-list-${slug}${tag}.txt`, "\uFEFF" + $("#hostListText").value, "text/plain;charset=utf-8");
});
$("#hostListForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const sq = sideQuestion();
    const picked = sq ? $("#hostListSide").value : "";
    const side = picked === "*" ? "" : picked;
    const text = $("#hostListText").value.slice(0, 200000);

    const other = guestLists.findIndex((l, i) => i !== listEditing && l.side === side);
    if (text.trim() && other >= 0) {
        $("#hostListError").textContent = side
            ? `There's already a ${side} list on this device. Open that one to change it.`
            : "There's already a list for both sides on this device. Open that one to change it.";
        return;
    }

    if (!text.trim()) {
        // Saving an empty list removes it.
        if (listEditing >= 0) guestLists.splice(listEditing, 1);
        guestView = 0;
    } else {
        const list = guestLists[listEditing] || { marked: [], links: {}, rejected: [], unlinked: [] };
        list.side = side;
        list.text = text;
        // Forget matches and marks for names no longer on the list.
        const keys = new Set(parseGuestList(text).map((g) => nameKey(g.name)));
        list.marked = list.marked.filter((k) => keys.has(k));
        list.unlinked = list.unlinked.filter((k) => keys.has(k));
        list.rejected = list.rejected.filter((k) => keys.has(k.split("\n")[0]));
        list.links = Object.fromEntries(Object.entries(list.links).filter(([k]) => keys.has(k)));
        if (listEditing < 0) guestLists.push(list);
        guestView = guestLists.indexOf(list);
    }
    saveGuestLists();
    $("#hostList").close();
    guestTab = "";   // a new list opens on "To review" when there are matches to check
    draw();
});

// ---------------------------------------------------------------------------
// Loading and the summary
// ---------------------------------------------------------------------------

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
        trackNew();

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
    const guestSt = guestLists.map(guestStatus);
    const guestAll = guestSt.map((st) => st.guests);
    const onLists = guestAll.reduce((n, l) => n + l.length, 0);
    const notReplied = guestAll.reduce((n, l) => n + l.filter((g) => g.state === "waiting").length, 0);
    // Suggested matches plus replies on no list (a reply that didn't say its side counts once).
    const toReview = guestAll.reduce((n, l) => n + l.filter((g) => g.state === "review").length, 0) +
        new Set(guestSt.flatMap((st) => st.extra)).size;

    const stats = $("#hostStats");
    stats.replaceChildren();
    // One box per reply choice (Dinner / Chuppah only / Can't attend…): coming first, then other, then not.
    // The event's own choices always get a box, even before anyone picks them.
    const kind = (r) => (r.attending ? 0 : r.other ? 1 : 2);
    const kindOf = { yes: 0, other: 1, no: 2 };
    const choices = new Map(storedChoices().map((c) => [c.label, { n: 0, kind: kindOf[c.kind] ?? 0 }]));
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
        ["Replies", current.length, "in all"],
        ...(onLists ? [["Not replied yet", notReplied, `of ${onLists} on your list${guestLists.length > 1 ? "s" : ""}` +
            (toReview ? ` · ${toReview} to review` : "")]] : [])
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

    // New since the last visit.
    const fresh = replies.filter((r) => newIds.has(r.id)).length;
    if (!fresh) onlyNew = false;
    $("#hostNew").hidden = !fresh || viewTrash || pageView === "list";
    if (fresh) {
        $("#hostNewText").textContent = `${fresh} new repl${fresh === 1 ? "y" : "ies"} since your last visit` +
            (lastVisit ? ` (${visitText(lastVisit)})` : "");
        $("#hostNewToggle").textContent = onlyNew ? "Show all" : "Show only new";
    }

    drawGuests();
    drawViews(onLists ? toReview : 0);

    // The trash switch, and the toolbar for the view shown.
    const tb = $("#hostTrash");
    tb.classList.toggle("is-active", viewTrash);
    tb.setAttribute("aria-pressed", String(viewTrash));
    $("#hostTrashLabel").textContent = viewTrash ? "Back to replies" : "Trash";
    $("#hostTrashCount").textContent = viewTrash || !trash.length ? "" : String(trash.length);
    $("#hostTrashCount").hidden = viewTrash || !trash.length;
    $("#hostNewestSwitch").hidden = viewTrash;
    $("#hostTrashNote").hidden = !viewTrash;
    $("#hostTableCard").classList.toggle("is-trash", viewTrash);

    buildHead();
    drawRows();
}

// ── The page's two views: every reply (the table), or the host's own guest list ──
const VIEW_KEY = `rsvpHost.view.${slug}`;   // the view last open, so a refresh stays put
let pageView = store.get(VIEW_KEY, "replies") === "list" ? "list" : "replies";

function drawViews(toReview) {
    [["replies", "#hostViewReplies", "#hostPanelReplies"], ["list", "#hostViewList", "#hostPanelList"]].forEach(([id, tab, panel]) => {
        const on = pageView === id;
        $(tab).classList.toggle("is-active", on);
        $(tab).setAttribute("aria-selected", String(on));
        $(tab).tabIndex = on ? 0 : -1;
        $(panel).hidden = !on;
    });
    $("#hostViewReplies b").textContent = String(replies.filter((r) => !r.replaced).length);
    const badge = $("#hostViewList b");
    badge.hidden = !toReview;
    badge.textContent = String(toReview);
    badge.title = `${toReview} to review`;
    // The downloads and "new replies" note are about the table.
    $("#hostCsv").hidden = pageView !== "replies";
}
function showView(v) {
    pageView = v;
    store.set(VIEW_KEY, v);
    draw();
}
$("#hostViewReplies").addEventListener("click", () => showView("replies"));
$("#hostViewList").addEventListener("click", () => showView("list"));
// Arrow keys move between the two tabs.
$("#hostViews").addEventListener("keydown", (e) => {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    showView(pageView === "list" ? "replies" : "list");
    $(pageView === "list" ? "#hostViewList" : "#hostViewReplies").focus();
});

$("#hostNewToggle").addEventListener("click", () => {
    onlyNew = !onlyNew;
    draw();
});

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
              if (!viewTrash && newIds.has(r.id)) {
                  const dot = el("span", null, "host-new-dot");
                  dot.title = "New since your last visit";
                  td.append(dot);
              }
              td.append(r.name);
              if (r.replaced) td.append(el("span", "Older reply", "host-old-tag"));
              if (r.source === "host") td.append(el("span", "Added by you", "host-added-tag"));
          } },
        { key: "reply", label: "Reply", text: replyText, list: true, options: storedChoices().map((c) => c.label),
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

    // The phone layout's sort menu follows the column sort.
    const ms = $("#hostSortMobile");
    const sv = sort.key ? `${sort.key}:${sort.dir}` : "";
    ms.value = [...ms.options].some((o) => o.value === sv) ? sv : "";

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

    // The edit / trash / restore buttons' column.
    const act = el("th", null, "host-cell-act");
    act.append(el("span", "Actions", "host-sr-only"));
    titles.append(act);
    controls.append(el("th", null, "host-cell-act"));

    $("#hostHead").replaceChildren(titles, controls);
}

$("#hostSortMobile").addEventListener("change", (e) => {
    const [key, dir] = e.target.value.split(":");
    sort = key ? { key, dir: Number(dir) } : { key: "", dir: 0 };
    buildHead();
    drawRows();
});

function matches(r) {
    if (!viewTrash && onlyNew && !newIds.has(r.id)) return false;
    if (!viewTrash && $("#hostNewestOnly").checked && r.replaced) return false;
    const words = $("#hostSearch").value.toLowerCase().split(/\s+/).filter(Boolean);
    if (words.length) {
        const text = columns.map((c) => c.text(r)).join(" ").toLowerCase();
        if (!words.every((w) => text.includes(w))) return false;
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
        const tr = el("tr", null, [r.replaced ? "is-replaced" : "", !viewTrash && newIds.has(r.id) ? "is-new" : ""].join(" ").trim());
        if (r.replaced) tr.title = "Replaced by a newer reply from the same name";
        columns.forEach((c) => {
            const td = el("td", null, c.cls || "");
            if (c.render) c.render(r, td);
            else td.textContent = c.text(r);
            if (c.dir) td.dir = c.dir;
            td.dataset.label = c.label;   // the phone layout shows it before the answer
            const t = c.text(r);
            if ((t === "" || t === "—") && c.key !== "name" && c.key !== "reply") td.classList.add("is-blank");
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
    const filtering = Object.keys(filters).length || $("#hostSearch").value.trim() ||
        (!viewTrash && ($("#hostNewestOnly").checked || onlyNew));
    $("#hostShowing").textContent = filtering ? `${list.length} of ${total} shown`
        : viewTrash ? `${total} in trash`
        : `${total} repl${total === 1 ? "y" : "ies"}`;
    $("#hostClear").hidden = !Object.keys(filters).length && !$("#hostSearch").value.trim() && !sort.key && !onlyNew;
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
        td.dataset.label = c.label;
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
        if (!td.childNodes.length) td.classList.add("is-blank");
        tr.append(td);
    });
    tr.append(el("td", null, "host-cell-act is-blank"));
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
// Add a reply by hand (mailed-in cards, phone calls…), one or a batch, or edit one.
// Nothing but the name is required.
// ---------------------------------------------------------------------------

let addChoices = [];
let editing = null;     // the reply being edited, or null when adding
let batch = [];         // names added since the form was opened ("Add & add another")
let wantAnother = false;
let pendingLink = null; // { list, key }: a guest-list name the next added reply is matched to

// The reply choices to offer: the event's own (in its order), then any others guests have
// picked; plain Accepts / Declines when the event has none of that kind.
function replyChoices() {
    const map = new Map(storedChoices().map((c) => [c.label, { text: c.label, reply: c.label, kind: c.kind }]));
    const own = map.size > 0;
    all.forEach((r) => {
        const text = replyText(r);
        if (!map.has(text)) map.set(text, { text, reply: r.reply, kind: r.attending ? "yes" : r.other ? "other" : "no" });
    });
    const list = [...map.values()];
    if (!list.some((c) => c.kind === "yes")) list.push({ text: "Accepts", reply: "", kind: "yes" });
    if (!list.some((c) => c.kind === "no")) list.push({ text: "Declines", reply: "", kind: "no" });
    if (own) return list;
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

// r: a reply to edit (the form opens filled in with it). prefill: { name, answers, link } for a new one
// (link: the guest-list name it's for, matched to the reply once it's saved).
// Saving an edit adds the changed reply and moves the old one to the trash.
function openAdd(r, prefill) {
    editing = r && r.id ? r : null;
    pendingLink = (!editing && prefill?.link) || null;
    batch = [];
    buildAddForm(prefill);
    const d = $("#hostAdd");
    if (!d.open) d.showModal();
    $("#hostAddForm").elements.name.focus();
}

function buildAddForm(prefill) {
    const form = $("#hostAddForm");
    const box = $("#hostAddFields");
    box.replaceChildren();
    $("#hostAddError").textContent = "";
    $("#hostAddTitle").textContent = editing ? "Edit reply" : pendingLink ? "Mark as replied" : "Add a reply";
    $("#hostAddNote").textContent = editing
        ? "Change anything below. The old version goes to the Trash, so you can restore it if needed."
        : pendingLink
            ? `Fill in what ${prefill?.name || "they"} told you. Only the name is needed; leave anything you don't know blank.`
            : "For guests who replied by mail or phone. Only the name is needed; leave anything you don't know blank.";

    // "Add & add another" comes first, so pressing Enter saves and starts the next one.
    // When editing it's hidden and moved after "Save changes" (Enter saves the edit).
    const another = $("#hostAddAnother"), save = $("#hostAddSave");
    save.textContent = editing ? "Save changes" : pendingLink ? "Save reply" : "Add reply";
    // "Add & add another" is for typing in a stack of cards, not for one guest from the list.
    another.hidden = another.disabled = !!(editing || pendingLink);
    if (editing) save.after(another); else save.before(another);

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

    if (editing) fillForm(editing, form);
    else if (prefill) {
        if (prefill.name) name.value = prefill.name;
        setAnswers(form, prefill.answers);
    }

    // Questions only asked of guests who are coming show only for a "coming" reply.
    const sync = () => {
        const yes = addChoices[sel.value]?.kind === "yes";
        box.querySelectorAll("[data-attending]").forEach((n) => { n.hidden = !yes; });
    };
    sel.addEventListener("change", sync);
    sync();
    drawBatch();
}

function drawBatch() {
    const p = $("#hostAddDone");
    p.hidden = !batch.length;
    p.textContent = batch.length ? `Added ${batch.length}: ${batch.join(", ")}` : "";
    $("#hostAddCancel").textContent = batch.length ? "Done" : "Cancel";
}

// Puts answers ({ questionId: value }) into the form's question fields.
function setAnswers(f, answers) {
    eventQuestions.forEach((q) => {
        const v = answers?.[q.id];
        if (v == null || v === "") return;
        if (q.type === "multi") {
            const picked = Array.isArray(v) ? v.map(String) : [String(v)];
            f.querySelectorAll(`input[name="q:${q.id}"]`).forEach((cb) => { cb.checked = picked.includes(cb.value); });
        } else if (f.elements["q:" + q.id]) {
            f.elements["q:" + q.id].value = answerText(v);   // a pick-one answer that's no longer an option stays blank
        }
    });
}

// Puts a reply's answers into the form.
function fillForm(r, f) {
    const set = (n, v) => { if (f.elements[n]) f.elements[n].value = v == null ? "" : String(v); };
    set("name", r.name);
    const i = addChoices.findIndex((c) => c.text === replyText(r));
    if (i >= 0) set("reply", i);
    if (r.attending && !headcountQuestions(eventQuestions).length) set("guests", r.guests || 1);
    setAnswers(f, r.answers);
    set("email", r.email);
    set("phone", r.phone);
    set("note", r.note);
}

$("#hostAddOpen").addEventListener("click", () => openAdd());
$("#hostAddCancel").addEventListener("click", () => $("#hostAdd").close());
// Which button sent the form (pressing Enter "clicks" the first one).
$("#hostAddAnother").addEventListener("click", () => { wantAnother = true; });
$("#hostAddSave").addEventListener("click", () => { wantAnother = false; });

$("#hostAddForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const f = e.currentTarget;
    const another = wantAnother && !editing;
    wantAnother = false;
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
    const buttons = [$("#hostAddSave"), $("#hostAddAnother")];
    buttons.forEach((b) => { b.disabled = true; });
    const pressed = another ? $("#hostAddAnother") : $("#hostAddSave");
    const label = pressed.textContent;
    pressed.textContent = old ? "Saving…" : "Adding…";
    $("#hostAddError").textContent = "";
    try {
        const j = await call({
            action: "rsvpHostAdd", slug, token,
            name: val("name"), attending: choice.kind, reply: choice.reply,
            guests: yes ? val("guests") : "", answers,
            email: val("email"), phone: val("phone"), note: val("note")
        });
        all.push(j.reply);
        rememberSeen(j.reply.id);
        // Added from the guest list: it's their reply, no need to review it.
        if (pendingLink && !old) {
            setLink(pendingLink.list, pendingLink.key, j.reply, true);
            saveGuestLists();
        }
        pendingLink = null;
        // An edited reply is saved as a new one: guest-list matches move to it.
        if (old) retargetLinks(old, j.reply);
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
        if (another) {
            batch.push(j.reply.name);
            const done = batch.slice();
            buildAddForm();
            batch = done;
            drawBatch();
            f.elements.name.focus();
        } else {
            $("#hostAdd").close();
            if (oldError) {
                $("#hostError").textContent = `The changes were saved, but the old version of ${old.name}'s reply ` +
                    `couldn't be moved to trash (${oldError}). Please delete it yourself.`;
            }
            toast(old ? `Saved changes to ${j.reply.name}'s reply.` : `Added ${j.reply.name}'s reply.`);
        }
    } catch (err) {
        $("#hostAddError").textContent = friendly(err);
    } finally {
        pressed.textContent = label;
        $("#hostAddSave").disabled = false;
        $("#hostAddAnother").disabled = !!(editing || pendingLink);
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
    onlyNew = false;
    draw();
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
