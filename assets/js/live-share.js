// live-share.js - live links: several people edit one design and see each other's changes.

//

// The design is kept by the order backend (Code.gs, "LiveDesigns" tab in the private Orders

// spreadsheet). The link is the editor's address with the design's id after the "#":

//   …/customize/?id=style-2#live=3f2a…

// Every open copy sends its changes a moment after they're made, and checks for other

// people's changes every few seconds: less often when nothing is happening, and not at all

// while the tab is in the background. Changes to different lines are merged; when two people

// change the same line, the later change wins. A text box someone is typing in is never

// overwritten while they're in it.



import { cleanRsvp, blankRsvp } from "./rsvp.js";
import { editor, hooks } from "./editor-state.js";

import { CONFIG } from "./config.js";

import { applyDraftState } from "./editor-draft.js";

import { buildAddOnControls } from "./addons-panel.js";

import { updateRenderedWording } from "./template-renderer.js";

import { drawPages } from "./preview.js";

import { pack, unpack, clean, shareState, notify, createShareLink, copyLink } from "./share-link.js";





const KEY = "live";

const ID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;



// How often to check for other people's changes.

const FAST = 4000;      // someone changed something in the last minute

const SLOW = 12000;     // quiet for a minute

const IDLE = 30000;     // quiet for 10 minutes



// { id, version, base, lastChange, busy, applying, pollTimer, pushTimer }

// base = the design as the server last had it (what both sides agree on).

let live = null;



// ---------------------------------------------------------------------------

// Comparing and merging designs

// ---------------------------------------------------------------------------



// JSON with sorted keys, so the same design always gives the same text.

function stable(v) {

    if (Array.isArray(v)) return `[${v.map(stable).join(",")}]`;

    if (v && typeof v === "object") {

        return `{${Object.keys(v).sort().map((k) => JSON.stringify(k) + ":" + stable(v[k])).join(",")}}`;

    }

    return JSON.stringify(v ?? null);

}

const same = (a, b) => stable(a) === stable(b);

const isObject = (v) => !!v && typeof v === "object" && !Array.isArray(v);



// Three-way merge, line by line: for each part, our change if we made one since `base`,

// otherwise theirs. depth 2 = per section (fields, styles…) and then per line inside it.

function merge3(base, local, remote, depth = 2) {

    const objects = [base, local, remote].every((v) => v === undefined || isObject(v));

    if (depth > 0 && objects) {

        const out = {};

        const keys = new Set([...Object.keys(base || {}), ...Object.keys(local || {}), ...Object.keys(remote || {})]);

        keys.forEach((k) => {

            const v = merge3(base?.[k], local?.[k], remote?.[k], depth - 1);

            if (v !== undefined) out[k] = v;

        });

        return out;

    }

    return same(local, base) ? remote : local;

}



// ---------------------------------------------------------------------------

// Talking to the backend

// ---------------------------------------------------------------------------



async function post(body, keepalive = false) {

    const res = await fetch(CONFIG.backendUrl, {

        method: "POST",

        headers: { "Content-Type": "text/plain;charset=utf-8" },   // avoids a CORS preflight

        body: JSON.stringify(body),

        keepalive

    });

    return res.json();

}



async function check(id, since) {

    const url = `${CONFIG.backendUrl}?action=live&id=${encodeURIComponent(id)}&since=${since || 0}`;

    return (await fetch(url, { cache: "no-store" })).json();

}



// ---------------------------------------------------------------------------

// Putting a design on screen without disturbing whoever is typing

// ---------------------------------------------------------------------------



function rememberFocus() {

    const el = document.activeElement;

    if (!el?.closest?.("#fieldControls") || !el.dataset?.field) return null;

    return { field: el.dataset.field, start: el.selectionStart, end: el.selectionEnd };

}



function restoreFocus(f) {

    if (!f) return;

    const el = document.querySelector(`#fieldControls [data-field="${CSS.escape(f.field)}"]`);

    if (!el || el === document.activeElement) return;

    el.focus({ preventScroll: true });

    try { el.setSelectionRange(f.start, f.end); } catch { /* not a text box */ }

}



const STRUCTURE = ["extraLines", "removedFields", "selection", "presets", "palette", "fontMap", "qty", "picker"];



async function showDesign(next) {

    const now = shareState();

    if (same(now, next)) return;



    live.applying = true;

    const focus = rememberFocus();

    try {

        // The Online RSVP section: just its boxes (never under someone's cursor).

        if (!same(now.rsvp, next.rsvp)) {

            editor.rsvp = next.rsvp ? cleanRsvp(next.rsvp) : blankRsvp();

            hooks.fillRsvp?.();

        }

        if (STRUCTURE.some((k) => !same(now[k], next[k]))) {

            // Lines added or removed, options, fonts…: redraw everything.

            await applyDraftState(next, { valuesOnly: false });

        } else {

            // Just wording and styles: update in place.

            editor.wording = { ...next.fields };

            editor.fieldStyles = { ...next.styles };

            updateRenderedWording(editor.rendered, editor.wording, editor.fieldStyles, editor.extraLines);

            drawPages();

            if (!same(now.styles, next.styles)) hooks.rebuildFields();   // Advanced panels show the new values

            document.querySelectorAll("#fieldControls [data-field]").forEach((input) => {

                if (input === document.activeElement) return;              // never under someone's cursor

                const field = editor.rendered.fields.find((f) => f.id === input.dataset.field);

                input.value = editor.wording[input.dataset.field] ?? field?.defaultValue ?? "";

            });

        }

        if (!same(now.addOns, next.addOns)) await buildAddOnControls(next.addOns);

        hooks.updatePrice();

        restoreFocus(focus);

    } finally {

        live.applying = false;

    }

}



// ---------------------------------------------------------------------------

// Keeping in step

// ---------------------------------------------------------------------------



function delay() {

    const quiet = Date.now() - live.lastChange;

    return quiet < 60000 ? FAST : quiet < 600000 ? SLOW : IDLE;

}



function schedulePoll(ms) {

    if (!live) return;

    clearTimeout(live.pollTimer);

    if (document.hidden) return;   // no checks while the tab is in the background

    live.pollTimer = setTimeout(poll, ms ?? delay());

}



function schedulePush(ms = 1200) {

    if (!live) return;

    clearTimeout(live.pushTimer);

    live.pushTimer = setTimeout(push, ms);

}



// Someone else's version arrived: merge it with ours and show the result.

async function receive(version, data) {

    const remote = clean(await unpack(data));

    const merged = merge3(live.base, shareState(), remote);

    await showDesign(merged);

    live.base = remote;

    live.version = version;

    live.lastChange = Date.now();

    if (!same(merged, remote)) schedulePush(0);   // our own changes still need sending

}



async function poll() {

    if (!live) return;

    if (live.busy || live.applying) return schedulePoll(1000);

    live.busy = true;

    try {

        const r = await check(live.id, live.version);

        if (r.expired) return endLive("This live link has expired. Your design is still saved on this device.");

        if (!r.ok) throw new Error(r.error || "Check failed");

        if (r.changed) await receive(r.version, r.data);

        setStatus("live");

    } catch (e) {

        console.warn("Live check failed:", e);

        setStatus("offline");

    } finally {

        if (live) live.busy = false;

        schedulePoll();

    }

}



async function push() {

    if (!live) return;

    if (live.busy || live.applying) return schedulePush(500);

    const local = shareState();

    if (same(local, live.base)) return setStatus("live");



    live.busy = true;

    setStatus("saving");

    try {

        const r = await post({ action: "liveSave", id: live.id, baseVersion: live.version, data: await pack(local) });

        if (r.expired) return endLive("This live link has expired. Your design is still saved on this device.");

        if (r.conflict) {

            // Someone saved first: take theirs, merge ours in, and send again.

            live.busy = false;

            await receive(r.version, r.data);

            return;

        }

        if (!r.ok) throw new Error(r.error || "Save failed");

        live.base = local;

        live.version = r.version;

        live.lastChange = Date.now();

        setStatus("live");

    } catch (e) {

        console.warn("Live save failed:", e);

        setStatus("offline");

        schedulePush(5000);   // keep trying; nothing is lost

    } finally {

        if (live) live.busy = false;

        schedulePoll();

    }

}



// Our changes: send them a moment after they stop.

["input", "change", "draft:changed"].forEach((type) =>

    document.addEventListener(type, () => {

        if (!live || live.applying) return;

        live.lastChange = Date.now();

        schedulePush();

    })

);



// Leaving the tab: send what's waiting. Coming back: check right away.

document.addEventListener("visibilitychange", () => {

    if (!live) return;

    if (document.hidden) {

        clearTimeout(live.pollTimer);

        clearTimeout(live.pushTimer);

        push();

    } else {

        live.lastChange = Date.now();

        schedulePoll(0);

    }

});



// ---------------------------------------------------------------------------

// Starting, joining and stopping

// ---------------------------------------------------------------------------



const liveUrl = (id) => {

    const url = new URL(location.href);

    url.hash = `${KEY}=${id}`;

    return url.href;

};



const designTitle = () => editor.invitation?.title || "My invitation";



function begin(id, version, base) {

    live = { id, version, base, lastChange: Date.now(), busy: false, applying: false };

    history.replaceState(null, "", liveUrl(id));   // a reload stays live

    setStatus("live");

    schedulePoll();

    schedulePush(0);   // anything that differs from the server's copy

}



function endLive(message) {

    if (!live) return;

    clearTimeout(live.pollTimer);

    clearTimeout(live.pushTimer);

    live = null;

    history.replaceState(null, "", location.pathname + location.search);

    document.querySelector(".live-status")?.setAttribute("hidden", "");

    if (message) notify(message, 8000);

}



// The warning before going live. Asked during the click, before anything is made.

function confirmLive() {

    return confirm(

        "Start a live link?\n\n" +

        "Anyone you send it to, and anyone they forward it to, can see and change this design. " +

        "Your name, email and phone are not shared.\n\n" +

        "The link stops working 30 days after the last change."

    );

}



// Makes the live design on the server and starts keeping in step. Resolves to its link.

async function createLive() {

    const state = shareState();

    const r = await post({ action: "liveCreate", data: await pack(state) });

    if (!r.ok) throw new Error(r.error || "Could not start a live link.");

    begin(r.id, r.version, state);

    return liveUrl(r.id);

}



// The live id in this page's address, or null.

export function liveIdFromUrl() {

    const id = new URLSearchParams(location.hash.slice(1)).get(KEY);

    return id && ID_RE.test(id) ? id : null;

}



// Opens a live link: shows the design and starts keeping in step.

export async function joinLive(id) {

    try {

        const r = await check(id, 0);

        if (!r.ok) {

            history.replaceState(null, "", location.pathname + location.search);

            notify(r.expired ? "This live link has expired." : "This live link couldn't be opened.", 8000);

            return false;

        }

        const remote = clean(await unpack(r.data));

        await applyDraftState(remote, { valuesOnly: false });

        await buildAddOnControls(remote.addOns);

        hooks.updatePrice();

        begin(id, r.version, remote);

        notify("You're editing a live design. Everyone with the link sees your changes, and you see theirs.", 8000);

        return true;

    } catch (e) {

        console.warn("Could not join the live design:", e);

        notify("This live link couldn't be opened. Please check your connection and reload.", 8000);

        return false;

    }

}



// ---------------------------------------------------------------------------

// The Share button, its menu, and the "● Live" tag

// ---------------------------------------------------------------------------



let closeMenu = null;



function openShareMenu(anchor) {

    if (closeMenu) return closeMenu();



    const menu = document.createElement("div");

    menu.className = "share-menu";

    menu.setAttribute("role", "menu");



    const item = (title, hint, onClick, extraClass = "") => {

        const b = document.createElement("button");

        b.type = "button";

        b.className = "share-menu-item " + extraClass;

        b.setAttribute("role", "menuitem");

        const t = document.createElement("strong");

        t.textContent = title;

        const s = document.createElement("small");

        s.textContent = hint;

        b.append(t, s);

        b.addEventListener("click", () => { close(); onClick(); });   // runs inside the click, so copying is allowed

        menu.append(b);

    };



    const LIVE_COPIED = "Live link copied! Anyone you send it to can edit this design with you.";

    const COPY_COPIED = "Link copied! Paste it into a message or email to share your design.";



    if (live) {

        item("Copy the live link", "Everyone with it edits this same design.",

            () => copyLink(liveUrl(live.id), LIVE_COPIED));

        item("Stop live sharing here", "This device stops syncing. Your design stays saved here.",

            () => endLive("Live sharing stopped on this device. Your design is still saved here."), "is-quiet");

    } else {

        item("Start a live link", "Edit together. Everyone sees changes within seconds.", () => {

            if (!confirmLive()) return;

            const made = createLive();

            made.catch((e) => {

                console.warn(e);

                notify("The live link couldn't be started. Please try again.");

            });

            copyLink(made, LIVE_COPIED);

        });

        item("Send a copy", "A snapshot. Changes they make don't affect yours.",

            () => copyLink(createShareLink(), COPY_COPIED));

    }



    document.body.append(menu);

    const r = anchor.getBoundingClientRect();

    menu.style.top = `${r.bottom + 6}px`;

    menu.style.left = `${Math.max(8, Math.min(r.right - menu.offsetWidth, innerWidth - menu.offsetWidth - 8))}px`;



    const outside = (e) => { if (!menu.contains(e.target) && !anchor.contains(e.target)) close(); };

    const onKey = (e) => { if (e.key === "Escape") { close(); anchor.focus(); } };



    function close() {

        menu.remove();

        closeMenu = null;

        document.removeEventListener("pointerdown", outside, true);

        document.removeEventListener("keydown", onKey);

        removeEventListener("scroll", close, true);

    }



    closeMenu = close;

    document.addEventListener("pointerdown", outside, true);

    document.addEventListener("keydown", onKey);

    addEventListener("scroll", close, true);

    menu.querySelector("button")?.focus();

}



// The live status, as a line at the bottom of the Current Order Total box.

function setStatus(kind) {

    const box = document.getElementById("liveOrderTotal");

    let status = document.querySelector(".live-status");

    if (!status && box) {

        status = document.createElement("button");

        status.type = "button";

        status.className = "live-status";

        status.addEventListener("click", () => openShareMenu(status));

        box.append(status);

    }

    if (!status) return;

    status.hidden = !live;

    status.dataset.state = kind;

    status.textContent = { saving: "Saving\u2026", offline: "Offline, retrying" }[kind] || "Live";

    status.title = kind === "offline"

        ? "Can't reach the server right now. Your changes are kept and will be sent when it's back."

        : "This design is shared live. Click to copy the link or stop sharing.";

}



// The Share button, in the preview's button row next to Reset.

export function addShareButton() {

    const wrap = document.querySelector(".large-preview-wrap");

    if (!wrap || wrap.querySelector(".preview-share-button")) return;



    const btn = document.createElement("button");

    btn.type = "button";

    btn.className = "preview-zoom-button preview-share-button";

    btn.title = "Share this design";

    btn.setAttribute("aria-label", "Share this design");

    btn.setAttribute("aria-haspopup", "menu");

    btn.innerHTML = `

        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor"

             stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">

            <circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/>

            <path d="M8.6 13.5l6.8 4M15.4 6.5l-6.8 4"/>

        </svg>`;

    btn.addEventListener("click", () => openShareMenu(btn));

    wrap.appendChild(btn);

}
