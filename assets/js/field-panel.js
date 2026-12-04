import { editor, hooks } from "./editor-state.js";
import { updateRenderedWording } from "./template-renderer.js";
import { createAdvancedControls } from "./field-advanced.js";
import { getLineHost } from "./line-manager.js";
import { createHebrewKeyboard } from "./hebrew-keyboard.js";
import { activateField, drawPages } from "./preview.js";
import { $, lineButton } from "./dom.js";
import { insertLine, removeLine, removeTemplateLine, restoreLine } from "./line-actions.js";
import { getHiddenFieldGroups } from "./field-discovery.js";



export function buildFields() {
    const container = $("#fieldControls");
    container.replaceChildren();
    
    const activeFields = editor.rendered.fields.filter((f) => !editor.removedFields.includes(f.id));

    if (!editor.rendered.fields.length) {
        container.textContent =
            "This design has no editable wording fields.";
        return;
    }

    const sections = editor.invitation.pages.map(page => {
        const section = document.createElement("div");
        section.className = "field-page-section";

        const heading = document.createElement("h3");
        heading.textContent = page.label;

        section.appendChild(heading);
        container.appendChild(section);

        return section;
    });

    // Identify separate groups of consecutive hidden fields.
    const hiddenGroups = getHiddenFieldGroups(activeFields);
    const hiddenGroupByField = new Map();

    hiddenGroups.forEach(group => {
        group.forEach(field => {
            hiddenGroupByField.set(field, group);
        });
    });

    const revealedContainers = new Map();
    // Render fields in their original order.
    activeFields.forEach(f => {

        if (
            f.hiddenFromEditor &&
            !editor.revealedHidden.has(f.id)
        ) {
            const group = hiddenGroupByField.get(f);

            if (group[0] === f) {
                const button = document.createElement("button");
                button.type = "button";
                button.className = "show-more-fields";
                button.textContent =
                    `+ Show ${group.length} hidden field${group.length === 1 ? "" : "s"}`;

                button.addEventListener("click", () => {
                    group.forEach(field => {
                        editor.revealedHidden.add(field.id);
                    });
                    buildFields();
                });

                const pageIndex =
                    f.occurrences[0]?.pageIndex ?? 0;

                sections[pageIndex].appendChild(button);
            }

            return;
        }

        const pageIndex = f.occurrences[0]?.pageIndex ?? 0;
        const section = sections[pageIndex];

        const fieldWrap = document.createElement("div");
        fieldWrap.className = "field-control-wrap";

        if (f.hiddenFromEditor) {
            fieldWrap.classList.add("field-revealed");
        }

        const label = document.createElement("label");
        label.className = "field-control";
        label.textContent = f.label + (f.required ? " *" : "");

        const input = f.multiline
            ? document.createElement("textarea")
            : document.createElement("input");

        input.dataset.field = f.id;
        input.placeholder = f.placeholder;
        input.maxLength = f.maxLength;

        if (f.required) input.required = true;

        input.value = editor.wording[f.id] ?? f.defaultValue ?? "";

        input.addEventListener("focus", () => activateField(f.id));

        const updateField = () => {
            editor.wording[f.id] = input.value;
            updateRenderedWording(editor.rendered, editor.wording, editor.fieldStyles, editor.extraLines);
            drawPages();
        };

        input.addEventListener("input", updateField);
        input.addEventListener("blur", updateField);

        label.appendChild(input);

        const inputRow = document.createElement("div");
        inputRow.className = "field-input-row";

        const keyboardButton = document.createElement("button");
        keyboardButton.type = "button";
        keyboardButton.className = "hebrew-keyboard-toggle";
        keyboardButton.textContent = "⌨";
        keyboardButton.setAttribute(
            "data-tooltip",
            "Open Hebrew keyboard"
        );
        keyboardButton.setAttribute(
            "aria-label",
            "Open Hebrew keyboard"
        );

        const labelRow = document.createElement("div");
        labelRow.className = "field-label-row";
        labelRow.appendChild(label);
        
const isExtra = editor.extraLines.some((e) => e.id === f.id);
const tools = document.createElement("span");
tools.className = "field-line-tools";

if (getLineHost(f.occurrences[0]?.node)) {
    tools.append(
        lineButton("↑ Add line", "Add a line above", () => insertLine(f.id, "above")),
        lineButton("↓ Add line", "Add a line below", () => insertLine(f.id, "below"))
    );
}
if (isExtra) {
    tools.append(lineButton("✕ Remove", "Remove this line", () => removeLine(f.id), "danger"));
} else if (!f.required) {
    tools.append(lineButton("✕ Remove", "Remove this line from the invitation", () => removeTemplateLine(f.id), "danger"));
}


        

        inputRow.append(input, keyboardButton);

        let advancedPanel = null;

        if (f.advanced) {
            const adv = createAdvancedControls(
                f,
                editor.fieldStyles,
                () => {
                    updateRenderedWording(
                        editor.rendered, editor.wording, editor.fieldStyles, editor.extraLines
                    );
                    drawPages();
                },
                editor.selection.design
            );

            labelRow.append(adv.toggle);
            advancedPanel = adv.panel;
            if (tools.children.length) advancedPanel.append(tools);         
        }
        if (!advancedPanel && tools.children.length) labelRow.append(tools);

        const keyboard = createHebrewKeyboard(input, updateField);

        keyboardButton.addEventListener("click", () => {
            const shouldOpen = keyboard.hidden;

            container.querySelectorAll(".hebrew-keyboard").forEach(kb => {
                kb.hidden = true;
            });

            container.querySelectorAll(".hebrew-keyboard-toggle").forEach(btn => {
                btn.classList.remove("active");
            });

            keyboard.hidden = !shouldOpen;

            if (shouldOpen) {
                keyboardButton.classList.add("active");
                input.focus();
            }
        });

        fieldWrap.append(labelRow, inputRow, keyboard);

        if (advancedPanel) {
            fieldWrap.append(advancedPanel);
        }

        section.appendChild(fieldWrap);
    });

// One "Hide optional fields" button after each revealed group.
hiddenGroups.forEach((group) => {
    const revealed = group.filter((f) => editor.revealedHidden.has(f.id));
    if (!revealed.length) return;

    const lastField = revealed[revealed.length - 1];

    const lastWrapper = container
        .querySelector(`[data-field="${CSS.escape(lastField.id)}"]`)
        ?.closest(".field-control-wrap");

    if (!lastWrapper) return;

    const hideButton = document.createElement("button");
    hideButton.type = "button";
    hideButton.className = "hide-revealed-fields";
    hideButton.textContent = "Hide optional fields";

    hideButton.addEventListener("click", () => {
        // Only this group is hidden again; other open groups stay open.
        group.forEach((f) => editor.revealedHidden.delete(f.id));
        buildFields();
    });

    lastWrapper.after(hideButton);
});
sections.forEach((section, pageIndex) => {
    const gone = editor.rendered.fields.filter(
        (f) => editor.removedFields.includes(f.id) && (f.occurrences[0]?.pageIndex ?? 0) === pageIndex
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

        row.append(name, lineButton("↺ Restore", `Restore ${f.label}`, () => restoreLine(f.id)));
        box.appendChild(row);
    });

    section.appendChild(box);
});    
}
