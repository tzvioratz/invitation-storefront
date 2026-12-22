// rsvp-settings-ui.js
//
// The RSVP question controls, shared by the customer's editor (rsvp-editor.js) and the
// print page's panel (print-rsvp.js):
//   - the every-event questions (RsvpQuestions tab), a tick box each to leave one out
//   - this event's own questions, each an editable card (question, type, answers, ticks)

import { QUESTION_TYPES, cleanQuestion } from "./rsvp.js";

const newId = () => "q" + Math.random().toString(36).slice(2, 8);

function note(text) {
    return Object.assign(document.createElement("p"), { className: "rsvp-q-empty", textContent: text });
}

// boxes: { defaultsBox, extraBox, addButton }
// texts: { loading, noDefaults } for the every-event list; plain: true leaves out the
//   "(if attending)" / "(counts guests)" notes (customers don't need them)
// onChange(): called after any change (the editor saves its draft then)
export function questionEditor({ defaultsBox, extraBox, addButton }, texts = {}, onChange = () => {}) {
    let defaults = null;     // every-event questions, null until loaded
    let skip = new Set();    // ids of every-event questions this event leaves out
    let extra = [];          // this event's own questions, as edited (options as text, one per line)

    function drawDefaults() {
        defaultsBox.replaceChildren();
        if (!defaults) return defaultsBox.append(note(texts.loading || "Loading…"));
        if (!defaults.length) return defaultsBox.append(note(texts.noDefaults || "None."));
        defaults.forEach((q) => {
            const label = document.createElement("label");
            label.className = "check";
            const input = Object.assign(document.createElement("input"), { type: "checkbox", checked: !skip.has(q.id) });
            input.addEventListener("change", () => {
                input.checked ? skip.delete(q.id) : skip.add(q.id);
                onChange();
            });
            label.append(input, " " + q.label + (texts.plain ? "" : (q.onlyIfAttending ? " (if attending)" : "") + (q.countsGuests ? " (counts guests)" : "")));
            defaultsBox.append(label);
        });
    }

    function drawExtra() {
        extraBox.replaceChildren();
        if (!extra.length) extraBox.append(note("None."));
        extra.forEach((q, i) => {
            const card = document.createElement("div");
            card.className = "rsvp-q";

            const text = Object.assign(document.createElement("input"), {
                type: "text", value: q.label, placeholder: "Question, e.g. Will you join us for the Aufruf?", maxLength: 300
            });
            text.dir = "auto";
            text.setAttribute("aria-label", "Question");
            text.addEventListener("input", () => { q.label = text.value; onChange(); });

            const type = document.createElement("select");
            type.setAttribute("aria-label", "Kind of answer");
            QUESTION_TYPES.forEach(([v, name]) => type.add(new Option(name, v)));
            type.value = q.type;

            const options = Object.assign(document.createElement("textarea"), { rows: 3, value: q.options, placeholder: "One answer per line" });
            options.dir = "auto";
            options.setAttribute("aria-label", "Answers to choose from");
            options.hidden = !["choice", "multi"].includes(q.type);
            options.addEventListener("input", () => { q.options = options.value; onChange(); });

            const tick = (name, key) => {
                const l = document.createElement("label");
                l.className = "check";
                const c = Object.assign(document.createElement("input"), { type: "checkbox", checked: !!q[key] });
                c.addEventListener("change", () => { q[key] = c.checked; onChange(); });
                l.append(c, " " + name);
                return l;
            };
            // Number questions can add up to the guest count (e.g. males + females).
            const counts = tick("Counts toward guests", "countsGuests");
            counts.hidden = q.type !== "number";
            counts.title = "Answers to this add up to the reply's guest count";

            type.addEventListener("change", () => {
                q.type = type.value;
                options.hidden = !["choice", "multi"].includes(q.type);
                counts.hidden = q.type !== "number";
                onChange();
            });

            const tool = (sym, title, onClick, disabled, cls = "") => {
                const b = Object.assign(document.createElement("button"), { type: "button", textContent: sym, title, disabled, className: cls });
                b.setAttribute("aria-label", title);
                b.addEventListener("click", () => { onClick(); drawExtra(); onChange(); });
                return b;
            };
            const tools = document.createElement("span");
            tools.className = "rsvp-q-tools";
            tools.append(
                tool("\u2191", "Move up", () => { [extra[i - 1], extra[i]] = [extra[i], extra[i - 1]]; }, i === 0),
                tool("\u2193", "Move down", () => { [extra[i + 1], extra[i]] = [extra[i], extra[i + 1]]; }, i === extra.length - 1),
                tool("\u00d7", "Remove this question", () => { extra.splice(i, 1); }, false, "danger")
            );

            const row = document.createElement("div");
            row.className = "rsvp-q-row";
            row.append(type, tick("Required", "required"), tick("Only if attending", "onlyIfAttending"), counts, tools);

            card.append(text, row, options);
            extraBox.append(card);
        });
    }

    addButton.addEventListener("click", () => {
        extra.push({ id: newId(), label: "", type: "text", options: "", required: false, onlyIfAttending: false, countsGuests: false });
        drawExtra();
        extraBox.lastElementChild?.querySelector("input")?.focus();
        onChange();
    });

    drawDefaults();
    drawExtra();

    return {
        setDefaults(list) {
            defaults = Array.isArray(list) ? list.map(cleanQuestion).filter(Boolean) : null;
            drawDefaults();
        },
        // settings: cleaned event settings ({ questions, skipDefaults, … })
        set(settings) {
            skip = new Set(settings?.skipDefaults || []);
            extra = (settings?.questions || []).map((q) => ({ ...q, options: (q.options || []).join("\n") }));
            drawDefaults();
            drawExtra();
        },
        // { questions, skipDefaults } for saving (blank questions left out)
        get() {
            return { questions: extra.filter((q) => q.label.trim()), skipDefaults: [...skip] };
        },
        // Questions that can't be used yet (a pick-one or pick-any question with no answers to pick).
        unusable() {
            return extra.filter((q) => q.label.trim() && !cleanQuestion(q)).map((q) => q.label.trim());
        }
    };
}
