// preset-panel.js
//
// "Wording options": ready-made wordings for a block of lines (see wording-presets.js).
// Each group gets a bar in the wording list, where its first line sits on the card
// (or where it would be, if that line is tucked away). The bar opens the choices in a
// pop-up window (a sheet from the bottom on phones). Click a wording to use it.
//
// A group shows on a design that has enough of its lines (minFields, default 2, or 1 for a
// one-line group). The wording fills the lines the design has, adds lines below when it has
// more, and hides the leftover lines when it has fewer. Each line keeps the look of the
// template line in that position. Names and other `values` carry over between wordings.
//
// The choice is kept in editor.presetState (saved with the draft):
//   { [groupId]: { option, extraIds, slotOf, values } }

import { editor, hooks } from "./editor-state.js";
import { el } from "./dom.js";
import { WORDING_PRESETS } from "./wording-presets.js";
import { addLineTo, removeLineFrom, hideTemplateLine, restoreTemplateLine, getLineHost } from "./line-manager.js";
import { updateRenderedWording } from "./template-renderer.js";
import { applyCase, detectCase } from "./text-case.js";

const VAR_RE = /\{(\w+)\}/g;
const ONLY_VAR = /^\s*\{(\w+)\}\s*$/;

const fieldOf = (id) => editor.rendered?.fields.find((f) => f.id === id);
const hasField = (id) => !!fieldOf(id);
const current = (id) => editor.wording[id] ?? fieldOf(id)?.defaultValue ?? "";
const fillIn = (line, values) => line.replace(VAR_RE, (_, name) => values[name] ?? "");
const chosenName = (group) => editor.presetState?.[group.id]?.option || "As designed";

// The group's lines that this design has.
const presentFields = (group) => (group.fields || []).filter(hasField);

// A value's line on this design: the first of its names the design has.
// (A value can list alternatives: ["eng_kallah_parents", "eng_bride_parents"].)
const valueField = (spec) => [].concat(spec).find(hasField) || [].concat(spec)[0];

const pageOf = (group) => fieldOf(presentFields(group)[0])?.occurrences[0]?.pageIndex ?? 0;

// ---------------------------------------------------------------------------
// Which wordings, and what they say
// ---------------------------------------------------------------------------

const explained = new Set();   // groups already explained in the Console, so it's said once

// The groups that fit this design.
function groupsForThisCard() {
    const ids = new Set((editor.rendered?.fields || []).map((f) => f.id));
    return WORDING_PRESETS.filter((g) => {
        if (g.invitations && !g.invitations.includes("*") && !g.invitations.includes(editor.invitation?.id)) return false;

        const listed = g.fields || [];
        const have = listed.filter((id) => ids.has(id));
        const need = g.minFields ?? Math.min(2, listed.length);
        if (have.length && have.length >= need) return true;

        const key = `${editor.invitation?.id}|${g.id}`;
        if (!explained.has(key)) {
            explained.add(key);
            console.info(
                `Wording options "${g.title}" not shown on "${editor.invitation?.id}": ` +
                `it has ${have.length ? have.join(", ") : "none"} of ${listed.join(", ")}.\n` +
                `Lines on this design: ${[...ids].join(", ")}`
            );
        }
        return false;
    });
}

// The group's lines on this design, in the order they sit on the card, top to bottom.
function slotsOf(group) {
    const yOf = (id) => {
        const host = getLineHost(fieldOf(id)?.occurrences[0]?.node);
        const y = parseFloat(host?.getAttribute("y"));
        return Number.isFinite(y) ? y : Infinity;
    };
    return presentFields(group).sort((a, b) => yOf(a) - yOf(b));
}

// The customer's names (etc.) for this block, wherever the last wording put them.
function readValues(group) {
    const st = editor.presetState?.[group.id];
    const out = {};
    for (const [name, spec] of Object.entries(group.values || {})) {
        const at = st?.slotOf?.[name];
        if (at) out[name] = current(at);                                         // includes their edits since
        else if (st?.values && name in st.values) out[name] = st.values[name];   // not shown by that wording
        else out[name] = current(valueField(spec));                              // nothing picked yet
    }
    return out;
}
// ---------------------------------------------------------------------------
// Letter case for a block
// ---------------------------------------------------------------------------

// Every line of the block on the card: its own lines, then any lines a wording added.
function blockLineIds(group) {
    return [...slotsOf(group), ...(editor.presetState?.[group.id]?.extraIds || [])];
}

// "Match design": each line in the case of the template line in its spot
// (added lines follow the block's last line). { lineId: "upper" | "lower" | "" }
function matchCases(group) {
    const slots = slotsOf(group);
    return Object.fromEntries(blockLineIds(group).map((id, i) =>
        [id, detectCase(fieldOf(slots[Math.min(i, slots.length - 1)])?.defaultValue)]));
}

function setLineCase(id, mode) {
    const style = { ...(editor.fieldStyles[id] || {}) };
    if (mode) style.textCase = mode; else delete style.textCase;
    if (Object.keys(style).length) editor.fieldStyles[id] = style;
    else delete editor.fieldStyles[id];
}

// mode: "match", "upper", "title" or "lower".
function setBlockCase(group, mode) {
    const match = matchCases(group);
    blockLineIds(group).forEach((id) => setLineCase(id, mode === "match" ? match[id] : mode));
}

// The block's case now: "match", one of the others, or null when its lines differ.
function blockCase(group) {
    const ids = blockLineIds(group);
    const now = ids.map((id) => editor.fieldStyles[id]?.textCase || "");
    const match = matchCases(group);
    if (ids.every((id, i) => now[i] === match[id])) return "match";
    return now[0] && now.every((v) => v === now[0]) ? now[0] : null;
}

// The case the i-th line of a wording would show in (for the preview cards).
function caseForIndex(group, i) {
    const c = blockCase(group);
    if (c === "match") {
        const slots = slotsOf(group);
        return detectCase(fieldOf(slots[Math.min(i, slots.length - 1)])?.defaultValue);
    }
    return c || "";
}

// Does this group have English text (so letter case matters)?
function groupHasLatin(group) {
    return [
        ...group.options.flatMap((o) => o.lines),
        ...slotsOf(group).map((id) => fieldOf(id)?.defaultValue || "")
    ].some((t) => /[A-Za-z]/.test(t));
}


// Every choice for a group, as the customer would see it now: [{ name, lines, option, picked }]
function choicesFor(group) {
    const values = readValues(group);
    const picked = editor.presetState?.[group.id]?.option ?? null;

    // "As designed" = the template's lines, with the customer's names in their own lines.
    const named = Object.fromEntries(
        Object.entries(group.values || {}).map(([n, spec]) => [valueField(spec), values[n]])
    );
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
    const slots = slotsOf(group);

    // Undo the previous wording for this block.
    (prev?.extraIds || []).forEach((id) => {
        removeLineFrom(editor, id);
        editor.revealedHidden.delete(id);
    });
    slots.forEach((id) => restoreTemplateLine(editor, id));

    if (!option) {
        // The template's wording, with the customer's names back in their own lines.
        slots.forEach((id) => delete editor.wording[id]);
        for (const [name, spec] of Object.entries(group.values || {})) {
            if (values[name]) editor.wording[valueField(spec)] = values[name];
        }
        delete state[group.id];
    } else {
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
    
    // First wording for this block: match the design's case, so a wording written in
    // lowercase shows in capitals on a design whose lines are in capitals.
    if (!blockLineIds(group).some((id) => editor.fieldStyles[id]?.textCase)) setBlockCase(group, "match");
    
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

    const single = presentFields(group).length === 1;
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
    let caseChanged = false;

    const choose = async (option) => {
        close();
        await applyPreset(group, option);   // rebuilds the wording list (and this group's bar)
    };

    // The choices, shown in the block's letter case.
    function fillList() {
        list.replaceChildren();
        choicesFor(group).forEach(({ name, lines, option, picked }) => {
            const shown = lines.map((l, i) => applyCase(l, caseForIndex(group, i)));

            if (single) {
                // One line: a short list, click a wording to use it.
                const row = el("button", "preset-row" + (picked ? " is-selected" : ""));
                row.type = "button";
                const text = el("span", "preset-row-text", shown[0] || "");
                text.dir = "auto";
                useFont(text);
                row.append(text);
                if (!option) row.append(el("span", "preset-row-note", "as designed"));
                if (picked) row.append(el("span", "preset-row-check", "\u2713"));
                row.addEventListener("click", () => { if (!picked) choose(option); else close(); });
                list.append(row);
                return;
            }

            // A block: the whole card is the button.
            const card = el("button", "preset-card" + (picked ? " is-selected" : ""));
            card.type = "button";
            card.setAttribute("aria-pressed", String(picked));

            const title = el("span", "preset-name", name);
            if (picked) title.append(el("span", "preset-row-check", " \u2713"));

            const text = el("span", "preset-lines");
            useFont(text);
            shown.forEach((l) => {
                const line = el("span", "preset-line", l);
                line.dir = "auto";
                text.append(line);
            });

            card.append(title, text);
            card.addEventListener("click", () => { if (!picked) choose(option); else close(); });
            list.append(card);
        });
    }

    // Letter case for the whole block (only for wordings with English text).
    let caseRow = null;
    if (groupHasLatin(group)) {
        caseRow = el("div", "preset-case-row");
        caseRow.append(el("span", "preset-case-label", "Letters"));
        const box = el("div", "case-choices");
        const choices = [
            ["match", "Match design", "Like the design's own lines"],
            ["upper", "ABC", "ALL CAPS"],
            ["title", "Abc", "Title Case"],
            ["lower", "abc", "lowercase"]
        ];
        const buttons = choices.map(([value, text, title]) => {
            const b = el("button", "", text);
            b.type = "button";
            b.title = title;
            b.setAttribute("aria-label", title);
            b.addEventListener("click", () => {
                setBlockCase(group, value);
                updateRenderedWording(editor.rendered, editor.wording, editor.fieldStyles, editor.extraLines);
                hooks.redraw?.();
                caseChanged = true;
                showCaseButtons();
                fillList();
            });
            box.append(b);
            return [b, value];
        });
        const showCaseButtons = () => {
            const c = blockCase(group);
            buttons.forEach(([b, value]) => b.setAttribute("aria-pressed", String(value === c)));
        };
        showCaseButtons();
        caseRow.append(box);
    }

    fillList();
    pop.append(...[head, caseRow, list].filter(Boolean));

    // Next to the bar on a computer; a sheet from the bottom on a phone.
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
        // A case change: refresh the lines' Advanced panels and save the draft.
        if (caseChanged) {
            caseChanged = false;
            hooks.rebuildFields?.();
            document.dispatchEvent(new Event("draft:changed"));
        }
    }

    closeOpen = close;
    document.body.append(pop);
    place();
    anchor.setAttribute("aria-expanded", "true");
    document.addEventListener("pointerdown", outside, true);
    document.addEventListener("keydown", onKey);
    addEventListener("resize", place);
    addEventListener("scroll", place, true);

    pop.querySelector(".is-selected")?.scrollIntoView({ block: "nearest" });
    (pop.querySelector(".preset-row:not(.is-selected), .preset-card:not(.is-selected)") || x)
        .focus({ preventScroll: true });
}

// Older editor.js code called this to build the box at the top. The choices now live in
// the wording list, so it only hides that old box.
export function buildPresetPanel(host) {
    if (host) host.hidden = true;
}