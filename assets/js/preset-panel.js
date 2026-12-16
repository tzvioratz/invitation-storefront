// preset-panel.js
//
// "Wording options": ready-made wordings for a block of lines (see wording-presets.js).
// Picking one rewrites those lines, adds or hides lines when it has more or fewer, and
// keeps each line's look from the template line in that position. Names and other
// `values` carry over from one wording to the next.
//
// The choice is kept in editor.presetState (saved with the draft):
//   { [groupId]: { option, extraIds, slotOf, values } }
//     option   the wording's name
//     extraIds lines this wording added (removed again when another is picked)
//     slotOf   which line each value was put on, so the customer's edits to it are kept
//     values   the values as they were, for ones this wording doesn't show

import { editor, hooks } from "./editor-state.js";
import { el } from "./dom.js";
import { WORDING_PRESETS } from "./wording-presets.js";
import { addLineTo, removeLineFrom, hideTemplateLine, restoreTemplateLine, getLineHost } from "./line-manager.js";

const VAR_RE = /\{(\w+)\}/g;
const ONLY_VAR = /^\s*\{(\w+)\}\s*$/;

const fieldOf = (id) => editor.rendered?.fields.find((f) => f.id === id);
const current = (id) => editor.wording[id] ?? fieldOf(id)?.defaultValue ?? "";
const fillIn = (line, values) => line.replace(VAR_RE, (_, name) => values[name] ?? "");

// The block's lines in the order they sit on the card, top to bottom,
// whatever order they're listed in wording-presets.js.
function slotsOf(group) {
    const yOf = (id) => {
        const host = getLineHost(fieldOf(id)?.occurrences[0]?.node);
        const y = parseFloat(host?.getAttribute("y"));
        return Number.isFinite(y) ? y : Infinity;
    };
    return [...group.fields].sort((a, b) => yOf(a) - yOf(b));
}

// The groups that fit this invitation.
function groupsForThisCard() {
    const ids = new Set((editor.rendered?.fields || []).map((f) => f.id));
    return WORDING_PRESETS.filter((g) =>
        (!g.invitations || g.invitations.includes("*") || g.invitations.includes(editor.invitation?.id)) &&
        g.fields?.length && g.fields.every((id) => ids.has(id)));
}

// The customer's names (etc.) for this block, wherever the last wording put them.
function readValues(group) {
    const st = editor.presetState?.[group.id];
    const out = {};
    for (const [name, fieldId] of Object.entries(group.values || {})) {
        const at = st?.slotOf?.[name];
        if (at) out[name] = current(at);                                  // includes their edits since
        else if (st?.values && name in st.values) out[name] = st.values[name];   // not shown by that wording
        else out[name] = current(fieldId);                                // nothing picked yet
    }
    return out;
}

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

    // Show the block's page, redraw, and save the draft.
    const page = fieldOf(group.fields[0])?.occurrences[0]?.pageIndex;
    if (page != null) editor.activePage = page;
    await hooks.refresh();
    hooks.rebuildFields();
    hooks.syncFonts?.();
    document.dispatchEvent(new Event("draft:changed"));
}

// Builds the "Wording options" box(es) into host. Safe to call again to refresh.
export function buildPresetPanel(host) {
    if (!host) return;
    host.replaceChildren();
    const groups = groupsForThisCard();
    host.hidden = !groups.length;
    groups.forEach((group) => host.append(makeGroup(group)));
}

function makeGroup(group) {
    const box = el("section", "preset-group");

    const toggle = el("button", "preset-toggle");
    toggle.type = "button";
    const title = el("span", "preset-toggle-title", group.title || "Wording options");
    const chosen = el("span", "preset-toggle-current");
    const arrow = el("span", "preset-toggle-arrow");
    toggle.append(title, chosen, arrow);

    const list = el("div", "preset-options");

    // Preview the wordings in the block's own font.
    const font = fieldOf(group.fields[0])?.styleDefaults?.fontFamily || "";

    const showChosen = () => {
        chosen.textContent = editor.presetState?.[group.id]?.option || "As designed";
    };

    function fillList() {
        list.replaceChildren();
        const values = readValues(group);
        const picked = editor.presetState?.[group.id]?.option ?? null;

        // "As designed" = the template's lines, with the customer's names in their own lines.
        const named = Object.fromEntries(Object.entries(group.values || {}).map(([n, id]) => [id, values[n]]));
        const design = slotsOf(group).map((id) => named[id] || fieldOf(id)?.defaultValue || "");
        const cards = [
            { name: "As designed", lines: design, option: null },
            ...group.options.map((o) => ({ name: o.name, lines: o.lines.map((l) => fillIn(l, values)), option: o })),
        ];

        cards.forEach(({ name, lines, option }) => {
            const isPicked = (option?.name ?? null) === picked;
            const card = el("div", "preset-card" + (isPicked ? " is-selected" : ""));
            card.append(el("span", "preset-name", name));

            const text = el("div", "preset-lines");
            if (font && !/var\(/.test(font)) text.style.fontFamily = font;
            lines.filter((l) => String(l).trim()).forEach((l) => {
                const line = el("div", "", l);
                line.dir = "auto";
                text.append(line);
            });

            const pick = el("button", "button", isPicked ? "Selected" : "Select");
            pick.type = "button";
            pick.disabled = isPicked;
            pick.addEventListener("click", async () => {
                pick.disabled = true;
                await applyPreset(group, option);
                showChosen();
                fillList();
            });

            card.append(text, pick);
            list.append(card);
        });
    }

    const setOpen = (open) => {
        list.hidden = !open;
        toggle.setAttribute("aria-expanded", String(open));
        arrow.textContent = open ? "\u25B4" : "\u25BE";
        if (open) fillList();   // built when opened, so it shows the names typed so far
    };
    toggle.addEventListener("click", () => setOpen(list.hidden));
    setOpen(false);
    showChosen();

    box.append(toggle, list);
    return box;
}