// preset-panel.js
//
// "Wording options": ready-made wordings for a block of lines (see wording-presets.js).
// The choices sit next to the lines they change, in the wording list:
//   - a block of several lines gets a bar above its first line ("Opening wording · … · Change ▾")
//   - a single line gets an "Options ▾" link next to its label, beside "Advanced"
// Either one opens the choices in a pop-up window (a sheet from the bottom on phones).
//
// Picking a wording rewrites the block's lines, adds or hides lines when it has more or fewer,
// and keeps each line's look from the template line in that position. Names and other `values`
// carry over from one wording to the next.
//
// The choice is kept in editor.presetState (saved with the draft):
//   { [groupId]: { option, extraIds, slotOf, values } }

import { editor, hooks } from "./editor-state.js";
import { el } from "./dom.js";
import { WORDING_PRESETS } from "./wording-presets.js";
import { addLineTo, removeLineFrom, hideTemplateLine, restoreTemplateLine, getLineHost } from "./line-manager.js";

const VAR_RE = /\{(\w+)\}/g;
const ONLY_VAR = /^\s*\{(\w+)\}\s*$/;

const fieldOf = (id) => editor.rendered?.fields.find((f) => f.id === id);
const current = (id) => editor.wording[id] ?? fieldOf(id)?.defaultValue ?? "";
const fillIn = (line, values) => line.replace(VAR_RE, (_, name) => values[name] ?? "");
const chosenName = (group) => editor.presetState?.[group.id]?.option || "As designed";
const pageOf = (group) => fieldOf(group.fields[0])?.occurrences[0]?.pageIndex ?? 0;

// ---------------------------------------------------------------------------
// Which wordings, and what they say
// ---------------------------------------------------------------------------

// The groups that fit this invitation (it must have every line the group lists).
function groupsForThisCard() {
    const ids = new Set((editor.rendered?.fields || []).map((f) => f.id));
    return WORDING_PRESETS.filter((g) =>
        (!g.invitations || g.invitations.includes("*") || g.invitations.includes(editor.invitation?.id)) &&
        g.fields?.length && g.fields.every((id) => ids.has(id)));
}

// The block's lines in the order they sit on the card, top to bottom.
function slotsOf(group) {
    const yOf = (id) => {
        const host = getLineHost(fieldOf(id)?.occurrences[0]?.node);
        const y = parseFloat(host?.getAttribute("y"));
        return Number.isFinite(y) ? y : Infinity;
    };
    return [...group.fields].sort((a, b) => yOf(a) - yOf(b));
}

// The customer's names (etc.) for this block, wherever the last wording put them.
function readValues(group) {
    const st = editor.presetState?.[group.id];
    const out = {};
    for (const [name, fieldId] of Object.entries(group.values || {})) {
        const at = st?.slotOf?.[name];
        if (at) out[name] = current(at);                                         // includes their edits since
        else if (st?.values && name in st.values) out[name] = st.values[name];   // not shown by that wording
        else out[name] = current(fieldId);                                       // nothing picked yet
    }
    return out;
}

// Every choice for a group, as the customer would see it now: [{ name, lines, option, picked }]
function choicesFor(group) {
    const values = readValues(group);
    const picked = editor.presetState?.[group.id]?.option ?? null;

    // "As designed" = the template's lines, with the customer's names in their own lines.
    const named = Object.fromEntries(Object.entries(group.values || {}).map(([n, id]) => [id, values[n]]));
    const design = slotsOf(group).map((id) => named[id] || fieldOf(id)?.defaultValue || "");

    return [
        { name: "As designed", lines: design, option: null },
        ...group.options.map((o) => ({ name: o.name, lines: o.lines.map((l) => fillIn(l, values)), option: o })),
    ].map((c) => ({ ...c, lines: c.lines.filter((l) => String(l).trim()), picked: (c.option?.name ?? null) === picked }));
}

// ---------------------------------------------------------------------------
// Applying a wording
// ---------------------------------------------------------------------------

// option = one of the group's options, or null for "As designed".
export async function applyPreset(group, option) {
    const state = (editor.presetState ||= {});
    const values = readValues(group);   // read before anything changes
    const prev = state[group.id];

    // Undo the previous wording for this block.
    (prev?.extraIds || []).forEach((id) => {
        removeLineFrom(editor, id);
        editor.revealedHidden.delete(id);
    });
    group.fields.forEach((id) => restoreTemplateLine(editor, id));

    if (!option) {
        // The template's wording, with the customer's names back in their own lines.
        group.fields.forEach((id) => delete editor.wording[id]);
        for (const [name, fieldId] of Object.entries(group.values || {})) {
            if (values[name]) editor.wording[fieldId] = values[name];
        }
        delete state[group.id];
    } else {
        const slots = slotsOf(group);
        const extraIds = [];
        const slotOf = {};
        let ref = slots[slots.length - 1];

        option.lines.forEach((line, i) => {
            let id = slots[i];
            if (!id) {   // more lines than the block has: add one below the last
                id = addLineTo(editor, ref, "below").id;
                extraIds.push(id);
                ref = id;
            }
            editor.wording[id] = fillIn(line, values);
            const only = ONLY_VAR.exec(line);
            if (only) slotOf[only[1]] = id;
        });

        // Fewer lines than the block has: hide the rest.
        slots.slice(option.lines.length).forEach((id) => hideTemplateLine(editor, id));

        state[group.id] = { option: option.name, extraIds, slotOf, values };
    }

    // Show the block's page, redraw (this also rebuilds the wording list), and save the draft.
    editor.activePage = pageOf(group);
    await hooks.refresh();
    hooks.rebuildFields();
    hooks.syncFonts?.();
    document.dispatchEvent(new Event("draft:changed"));
}

// ---------------------------------------------------------------------------
// In the wording list
// ---------------------------------------------------------------------------

// Call at the end of buildFields(). container = #fieldControls, sections = one per page.
// Each group gets a bar placed where its first line sits on the card: just above that
// line's text box, or, if the line is tucked away, just above the next line that's shown.
export function addPresetControls(container, sections) {
    closePresetPopup();

    const wrapOf = (id) =>
        container.querySelector(`.field-control-wrap [data-field="${CSS.escape(id)}"]`)?.closest(".field-control-wrap");
    const fields = editor.rendered?.fields || [];   // in the order they appear on the card

    groupsForThisCard().forEach((group) => {
        const bar = el("button", "preset-bar");
        bar.type = "button";
        bar.setAttribute("aria-haspopup", "dialog");
        bar.append(
            el("span", "preset-bar-title", group.title || "Wording options"),
            el("span", "preset-bar-current", chosenName(group)),
            el("span", "preset-bar-change", "Change \u25BE")
        );
        bar.addEventListener("click", () => openPresetPopup(bar, group));

        // The block's first line, then every line after it on the same page: the first one
        // with a text box showing is where the bar goes.
        const page = pageOf(group);
        const from = Math.max(0, fields.findIndex((f) => f.id === slotsOf(group)[0]));
        const anchor = fields.slice(from)
            .filter((f) => (f.occurrences[0]?.pageIndex ?? 0) === page)
            .map((f) => wrapOf(f.id))
            .find(Boolean);

        if (anchor) {
            anchor.before(bar);
        } else {
            // Nothing shown below it on this page: end of the page's section,
            // above the "Removed lines" box if there is one.
            const section = sections[page] || sections[0];
            const removedBox = section?.querySelector(".removed-lines");
            if (removedBox) removedBox.before(bar); else section?.append(bar);
        }
    });
}
// ---------------------------------------------------------------------------
// The pop-up window
// ---------------------------------------------------------------------------

let closeOpen = null;

export function closePresetPopup() {
    closeOpen?.();
}

function openPresetPopup(anchor, group) {
    if (closeOpen && anchor.getAttribute("aria-expanded") === "true") return closePresetPopup();
    closePresetPopup();

    // Show the block's page in the preview.
    const page = pageOf(group);
    if (page !== editor.activePage) {
        editor.activePage = page;
        hooks.redraw?.();
    }

    const single = group.fields.length === 1;
    const pop = el("div", "preset-pop" + (single ? " is-compact" : ""));
    pop.setAttribute("role", "dialog");
    pop.setAttribute("aria-label", group.title || "Wording options");

    const head = el("div", "preset-pop-head");
    head.append(el("strong", "", group.title || "Wording options"));
    const x = el("button", "preset-pop-close", "\u00D7");
    x.type = "button";
    x.setAttribute("aria-label", "Close");
    x.addEventListener("click", () => close());
    head.append(x);

    const list = el("div", "preset-pop-list");
    const font = fieldOf(slotsOf(group)[0])?.styleDefaults?.fontFamily || "";
    const useFont = (node) => { if (font && !/var\(/.test(font)) node.style.fontFamily = font; };

    const choose = async (option) => {
        close(false);
        await applyPreset(group, option);   // rebuilds the wording list (and this group's bar/link)
    };

    choicesFor(group).forEach(({ name, lines, option, picked }) => {
        if (single) {
            // One line: a short list, click a wording to use it.
            const row = el("button", "preset-row" + (picked ? " is-selected" : ""));
            row.type = "button";
            const text = el("span", "preset-row-text", lines[0] || "");
            text.dir = "auto";
            useFont(text);
            row.append(text);
            if (!option) row.append(el("span", "preset-row-note", "as designed"));
            if (picked) row.append(el("span", "preset-row-check", "\u2713"));
            row.addEventListener("click", () => { if (!picked) choose(option); else close(); });
            list.append(row);
            return;
        }

        // A block: the whole card is the button, like the short list.
        const card = el("button", "preset-card" + (picked ? " is-selected" : ""));
        card.type = "button";
        card.setAttribute("aria-pressed", String(picked));

        const name_ = el("span", "preset-name", name);
        if (picked) name_.append(el("span", "preset-row-check", " \u2713"));

        const text = el("span", "preset-lines");
        useFont(text);
        lines.forEach((l) => {
            const line = el("span", "preset-line", l);
            line.dir = "auto";
            text.append(line);
        });

        card.append(name_, text);
        card.addEventListener("click", () => { if (!picked) choose(option); else close(); });
        list.append(card);
    });

    pop.append(head, list);

    // Next to the bar/link on a computer; a sheet from the bottom on a phone.
    function place() {
        if (!anchor.isConnected) return close();   // the wording list was rebuilt
        if (innerWidth < 600) {
            pop.classList.add("is-sheet");
            pop.style.cssText = "";
            return;
        }
        pop.classList.remove("is-sheet");
        const r = anchor.getBoundingClientRect();
        const w = Math.min(single ? 340 : 400, innerWidth - 16);
        const below = innerHeight - r.bottom - 12;
        const above = r.top - 12;
        const down = below >= 320 || below >= above;
        pop.style.width = `${w}px`;
        pop.style.left = `${Math.min(Math.max(8, r.left), innerWidth - w - 8)}px`;
        pop.style.maxHeight = `${Math.min(560, down ? below : above)}px`;
        pop.style.top = down ? `${r.bottom + 4}px` : "";
        pop.style.bottom = down ? "" : `${innerHeight - r.top + 4}px`;
    }

    const outside = (e) => { if (!pop.contains(e.target) && !anchor.contains(e.target)) close(); };
    const onKey = (e) => { if (e.key === "Escape") { close(); anchor.focus(); } };

    function close() {
        if (closeOpen !== close) return;
        closeOpen = null;
        pop.remove();
        anchor.setAttribute("aria-expanded", "false");
        document.removeEventListener("pointerdown", outside, true);
        document.removeEventListener("keydown", onKey);
        removeEventListener("resize", place);
        removeEventListener("scroll", place, true);
    }

    closeOpen = close;
    document.body.append(pop);
    place();
    anchor.setAttribute("aria-expanded", "true");
    document.addEventListener("pointerdown", outside, true);
    document.addEventListener("keydown", onKey);
    addEventListener("resize", place);
    addEventListener("scroll", place, true);

    const selected = pop.querySelector(".is-selected");
    selected?.scrollIntoView({ block: "nearest" });
        (pop.querySelector(".preset-row:not(.is-selected), .preset-card:not(.is-selected)") || x)
        .focus({ preventScroll: true });
}

// Older editor.js code called this to build the box at the top. The choices now live in
// the wording list, so it only hides that old box.
export function buildPresetPanel(host) {
    if (host) host.hidden = true;
}