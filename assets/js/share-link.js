// share-link.js - share a design as a link (a snapshot), plus the helpers live links use.

//

// A snapshot link is the editor's own address with the design packed in after the "#":

//   …/customize/?id=style-2#design=1z<packed design>

// Everything after "#" stays in the browser (it is never sent to the website), so the link

// needs no server. Opening it loads that design as the visitor's own copy.

//

// Left out on purpose: name / email / phone / notes (so forwarding a link doesn't pass them

// on) and the monogram image (too big for a link).



import { cleanRsvp } from "./rsvp.js";
import { editor, hooks } from "./editor-state.js";

import { getDraftState, applyDraftState } from "./editor-draft.js";

import { buildAddOnControls } from "./addons-panel.js";

import { sanitizeFieldStyles } from "./field-discovery.js";

import { sanitizeExtraLines, sanitizeRemovedFields } from "./line-manager.js";



const KEY = "design";

const VERSION = "1";



// ---------------------------------------------------------------------------

// Packing: JSON -> compressed -> base64url (safe in a link)

// ---------------------------------------------------------------------------



function toBase64Url(bytes) {

    let bin = "";

    for (let i = 0; i < bytes.length; i += 0x8000) {

        bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));

    }

    return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

}



function fromBase64Url(text) {

    const b64 = text.replace(/-/g, "+").replace(/_/g, "/");

    const bin = atob(b64 + "===".slice((b64.length + 3) % 4));

    return Uint8Array.from(bin, (c) => c.charCodeAt(0));

}



async function through(bytes, stream) {

    const piped = new Blob([bytes]).stream().pipeThrough(stream);

    return new Uint8Array(await new Response(piped).arrayBuffer());

}



// "1z…" = compressed, "1j…" = plain (browsers without compression support).

export async function pack(obj) {

    const bytes = new TextEncoder().encode(JSON.stringify(obj));

    if (typeof CompressionStream === "function") {

        return VERSION + "z" + toBase64Url(await through(bytes, new CompressionStream("deflate-raw")));

    }

    return VERSION + "j" + toBase64Url(bytes);

}



export async function unpack(text) {

    if (!text || text[0] !== VERSION) throw new Error("Unknown link version.");

    let bytes = fromBase64Url(text.slice(2));

    if (text[1] === "z") bytes = await through(bytes, new DecompressionStream("deflate-raw"));

    else if (text[1] !== "j") throw new Error("Unknown link format.");

    return JSON.parse(new TextDecoder().decode(bytes));

}



// ---------------------------------------------------------------------------

// What a shared design holds, and checking one that comes from a link or the server

// ---------------------------------------------------------------------------



const ID_RE = /^[A-Za-z0-9_-]{1,80}$/;

const isObject = (v) => !!v && typeof v === "object" && !Array.isArray(v);



// { id: "text" } with only sensible ids and text.

function texts(obj, max = 2000) {

    if (!isObject(obj)) return {};

    return Object.fromEntries(

        Object.entries(obj)

            .filter(([k, v]) => ID_RE.test(k) && typeof v === "string")

            .map(([k, v]) => [k, v.slice(0, max)])

    );

}



// The customer's add-on choices: on/off, quantity, design, its wording and extra details.
// Used by share links, live links and drafts.

export function addOnState() {

    return Object.fromEntries(

        Object.entries(editor.selectedAddOns || {}).map(([id, s]) => [id, {

            enabled: !!s.enabled,

            quantity: s.quantity,

            design: s.design,

            wordingByDesign: s.wordingByDesign || {},

            customInfo: s.customInfo || {},

            // The same options as the invitation (addons-panel.js).
            colorOption: s.colorOption || "",

            fieldStyles: s.fieldStyles || {},

            fontMap: s.fontMap || {},

            linesByDesign: s.linesByDesign || {},

            palette: [...(s.palette || [])]

        }])

    );

}



// The design as it is now, without the customer's contact details.

export function shareState() {

    const { contact, ...state } = getDraftState();

    state.fields = texts(editor.wording);   // includes lines cleared on purpose

    state.addOns = addOnState();

    return state;

}



// Anyone can edit a link, so everything in one is checked like outside input.

export function clean(raw) {

    if (!isObject(raw)) throw new Error("Not a design.");



    const fonts = (map) => isObject(map)

        ? Object.fromEntries(Object.entries(map).filter(([k, v]) =>

            k.length < 300 && typeof v === "string" && /^[\p{L}\p{N} _-]{0,60}$/u.test(v)))

        : {};

    const fontMap = fonts(raw.fontMap);

    const colors = (list) => Array.isArray(list) ? list.filter((c) => /^#[0-9a-f]{6}$/i.test(c)) : [];



    const addOns = {};

    if (isObject(raw.addOns)) {

        for (const [id, a] of Object.entries(raw.addOns)) {

            if (!ID_RE.test(id) || !isObject(a)) continue;

            const byDesign = {};

            if (isObject(a.wordingByDesign)) {

                for (const [designId, wording] of Object.entries(a.wordingByDesign)) {

                    if (ID_RE.test(designId)) byDesign[designId] = texts(wording);

                }

            }

            const linesByDesign = {};

            if (isObject(a.linesByDesign)) {

                for (const [designId, l] of Object.entries(a.linesByDesign)) {

                    if (!ID_RE.test(designId) || !isObject(l)) continue;

                    linesByDesign[designId] = {
                        extraLines: sanitizeExtraLines(l.extraLines),
                        removedFields: sanitizeRemovedFields(l.removedFields)
                    };

                }

            }

            addOns[id] = {

                enabled: !!a.enabled,

                quantity: Number(a.quantity) || 0,

                design: String(a.design || ""),

                wordingByDesign: byDesign,

                customInfo: texts(a.customInfo),

                colorOption: typeof a.colorOption === "string" ? a.colorOption.slice(0, 100) : "",   // only offered options are used

                fieldStyles: sanitizeFieldStyles(a.fieldStyles),

                fontMap: fonts(a.fontMap),

                linesByDesign,

                palette: colors(a.palette)

            };

        }

    }



    return {

        fields: texts(raw.fields),

        styles: sanitizeFieldStyles(raw.styles),

        fontMap,

        extraLines: sanitizeExtraLines(raw.extraLines),

        removedFields: sanitizeRemovedFields(raw.removedFields),

        selection: isObject(raw.selection) ? raw.selection : {},   // only allowed choices are used

        qty: Number(raw.qty) || null,                              // only offered quantities are used

        picker: isObject(raw.picker) ? raw.picker : null,

        palette: colors(raw.palette),

        presets: isObject(raw.presets) ? raw.presets : {},

        rsvp: isObject(raw.rsvp) ? cleanRsvp(raw.rsvp) : undefined,   // Online RSVP section

        addOns

    };

}



// ---------------------------------------------------------------------------

// Messages and sending a link

// ---------------------------------------------------------------------------



export function notify(text, ms = 6000) {

    document.querySelector(".share-note")?.remove();

    const box = document.createElement("div");

    box.className = "catalog-update-notice share-note";

    box.setAttribute("role", "status");

    box.textContent = text;

    document.body.append(box);

    setTimeout(() => box.remove(), ms);

}



// Copies a link and says so. The link is never shown.

// url can be a promise (a link still being made): the copy starts right away, during the

// click, and the link is filled in when it's ready. Some browsers (Safari) only allow

// copying during a click, so this is what makes it work there.

// Returns true if it was copied. Says nothing if making the link failed (the caller does).

export async function copyLink(url, message) {

    const extra = editor.mono ? " (The monogram isn't included.)" : "";

    const pending = Promise.resolve(url);

    let notMade = false;

    pending.catch(() => { notMade = true; });



    try {

        if (window.ClipboardItem && navigator.clipboard?.write) {

            await navigator.clipboard.write([new ClipboardItem({

                "text/plain": pending.then((u) => new Blob([u], { type: "text/plain" }))

            })]);

        } else {

            await navigator.clipboard.writeText(await pending);

        }

        notify(message + extra);

        return true;

    } catch {

        if (notMade) return false;

        // The clipboard said no: one more try the older way.

        try {

            if (copyTheOldWay(await pending)) {

                notify(message + extra);

                return true;

            }

        } catch { /* fall through */ }

        notify("Sorry, the link couldn't be copied. Please try again.");

        return false;

    }

}



function copyTheOldWay(text) {

    const box = document.createElement("textarea");

    box.value = text;

    box.setAttribute("readonly", "");

    box.style.cssText = "position:fixed;top:-1000px;left:0;opacity:0";

    document.body.append(box);

    box.select();

    let ok = false;

    try { ok = document.execCommand("copy"); } catch { /* not supported */ }

    box.remove();

    return ok;

}

// ---------------------------------------------------------------------------

// Snapshot links

// ---------------------------------------------------------------------------



export async function createShareLink() {

    const url = new URL(location.href);

    url.hash = `${KEY}=${await pack(shareState())}`;

    return url.href;

}



// The design in this page's snapshot link, or null. Removes it from the address afterwards,

// so a reload doesn't undo the visitor's own changes.

export async function readSharedDesign() {

    const value = new URLSearchParams(location.hash.slice(1)).get(KEY);

    if (!value) return null;

    history.replaceState(null, "", location.pathname + location.search);

    try {

        return clean(await unpack(value));

    } catch (e) {

        console.warn("Shared design link could not be read:", e);

        notify("This shared link couldn't be opened. Part of it may have been cut off when it was copied.");

        return null;

    }

}



export async function applySharedDesign(state) {

    await applyDraftState(state, { valuesOnly: false });

    await buildAddOnControls(state.addOns);

    hooks.updatePrice();

    document.dispatchEvent(new Event("draft:changed"));

    notify("You're looking at a shared design. Any changes you make are saved on this device as your own copy.", 9000);

}
