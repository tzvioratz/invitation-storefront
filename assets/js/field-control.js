import { createAdvancedControls } from "./field-advanced.js";
import { getLineHost } from "./line-manager.js";
import { createHebrewKeyboard } from "./hebrew-keyboard.js";
import { lineButton } from "./dom.js";
import { getHiddenFieldGroups } from "./field-discovery.js";

// One wording field: input, Hebrew keyboard, Advanced panel, line tools.
export function createFieldControl(f, {
    value, onInput, onFocus,
    styles = null, onStyleChange = () => {}, designOption = "",palette = null,
    cardFont = null,   // (field, templateFont) => the font the line follows, for the Advanced font button
    lines = null   // { isExtra, add(position), remove(), removeTemplate() }
}) {
    const wrap = document.createElement("div");
    wrap.className = "field-control-wrap";

    const label = document.createElement("label");
    label.className = "field-control";
    label.textContent = f.label + (f.required ? " *" : "");

    const input = document.createElement(f.multiline ? "textarea" : "input");
    input.dataset.field = f.id;
    input.placeholder = f.placeholder;
    input.maxLength = f.maxLength;
    if (f.required) input.required = true;
    input.value = value;

    const update = () => onInput(input.value);
    if (onFocus) input.addEventListener("focus", onFocus);
    input.addEventListener("input", update);
    input.addEventListener("blur", update);
    label.appendChild(input);

    const toggle = document.createElement("button");
    toggle.type = "button";
    toggle.className = "hebrew-keyboard-toggle";
    toggle.textContent = "⌨";
    toggle.setAttribute("data-tooltip", "Open Hebrew keyboard");
    toggle.setAttribute("aria-label", "Open Hebrew keyboard");

    const keyboard = createHebrewKeyboard(input, update);
    toggle.addEventListener("click", () => {
        const open = keyboard.hidden;
        const root = wrap.closest("#fieldControls") || document;
        root.querySelectorAll(".hebrew-keyboard").forEach((k) => { k.hidden = true; });
        root.querySelectorAll(".hebrew-keyboard-toggle").forEach((b) => b.classList.remove("active"));
        keyboard.hidden = !open;
        if (open) { toggle.classList.add("active"); input.focus(); }
    });

    const inputRow = document.createElement("div");
    inputRow.className = "field-input-row";
    inputRow.append(input, toggle);

    const labelRow = document.createElement("div");
    labelRow.className = "field-label-row";
    labelRow.appendChild(label);

    let panel = null;
    if (f.advanced && styles) {
        const adv = createAdvancedControls(f, styles, onStyleChange, designOption, palette, cardFont);
        labelRow.append(adv.toggle);
        panel = adv.panel;
        // Opening Advanced shows this line's page in the preview, with the line outlined.
        adv.toggle.addEventListener("click", () => {
            if (!adv.panel.hidden) onFocus?.();
        });

    }

    const tools = document.createElement("span");
    tools.className = "field-line-tools";
    if (lines) {
        if (getLineHost(f.occurrences[0]?.node)) {
            tools.append(
                lineButton("↑ Add line", "Add a line above", () => lines.add("above")),
                lineButton("↓ Add line", "Add a line below", () => lines.add("below"))
            );
        }
        if (lines.isExtra) {
            tools.append(lineButton("✕ Remove", "Remove this line", () => lines.remove(), "danger"));
        } else if (!f.required) {
            tools.append(lineButton("✕ Remove", "Remove this line from the invitation", () => lines.removeTemplate(), "danger"));
        }
    }
    if (tools.children.length) (panel || labelRow).append(tools);

    wrap.append(labelRow, inputRow, keyboard);
    if (panel) wrap.append(panel);
    return wrap;
}

// One section (heading) per page.
export function createPageSections(container, labels) {
    return labels.map((text) => {
        const section = document.createElement("div");
        section.className = "field-page-section";
        const heading = document.createElement("h3");
        heading.textContent = text;
        section.appendChild(heading);
        container.appendChild(section);
        return section;
    });
}

// Builds every field, collapsing runs of hidden fields behind "+ Show N hidden fields".
export function renderFieldsWithHiddenGroups({ fields, sectionFor, revealed, buildField, rebuild }) {
    const groups = getHiddenFieldGroups(fields);
    const groupOf = new Map();
    groups.forEach((g) => g.forEach((f) => groupOf.set(f, g)));
    const wrappers = new Map();

    fields.forEach((f) => {
        const section = sectionFor(f);

        if (f.hiddenFromEditor && !revealed.has(f.id)) {
            const group = groupOf.get(f);
            if (group[0] === f) {
                const btn = document.createElement("button");
                btn.type = "button";
                btn.className = "show-more-fields";
                btn.textContent = `+ Show ${group.length} hidden field${group.length === 1 ? "" : "s"}`;
                btn.addEventListener("click", () => {
                    group.forEach((x) => revealed.add(x.id));
                    rebuild();
                });
                section.appendChild(btn);
            }
            return;
        }

        const wrap = buildField(f);
        if (f.hiddenFromEditor) wrap.classList.add("field-revealed");
        section.appendChild(wrap);
        wrappers.set(f.id, wrap);
    });

    groups.forEach((group) => {
        const shown = group.filter((f) => revealed.has(f.id));
        if (!shown.length) return;
        const last = wrappers.get(shown[shown.length - 1].id);
        if (!last) return;

        const hide = document.createElement("button");
        hide.type = "button";
        hide.className = "hide-revealed-fields";
        hide.textContent = "Hide optional fields";
        hide.addEventListener("click", () => {
            group.forEach((f) => revealed.delete(f.id));
            rebuild();
        });
        last.after(hide);
    });
}

// "Removed lines (N)" box with a Restore button per line.
export function renderRemovedLines({ sections, fields, removed, onRestore }) {
    sections.forEach((section, pageIndex) => {
        const gone = fields.filter(
            (f) => removed.includes(f.id) && (f.occurrences[0]?.pageIndex ?? 0) === pageIndex
        );
        if (!gone.length) return;

        const box = document.createElement("div");
        box.className = "removed-lines";
        const title = document.createElement("strong");
        title.textContent = `Removed lines (${gone.length})`;
        box.appendChild(title);

        gone.forEach((f) => {
            const row = document.createElement("div");
            row.className = "removed-line-row";
            const name = document.createElement("span");
            name.textContent = f.label;
            row.append(name, lineButton("↺ Restore", `Restore ${f.label}`, () => onRestore(f.id)));
            box.appendChild(row);
        });

        section.appendChild(box);
    });
}