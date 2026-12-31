// line-fit.js
// Editor: tells the customer when a line is too long to print (past the ¼" margin, see
// safe-area.js) and offers two fixes. Nothing changes until they pick one; what they pick is
// saved with the order like any other change, so the print page shows the same.
//   Make it smaller (to 86%: 22 → 19 pt)   that line's size, like Text style → Size
//   Split onto two lines                   the end of the line moves onto an added line below
//                                          (line-manager.js makes room, as for any added line)
//
// Use (after drawPages() has drawn the preview):
//   const lineFit = createLineFit({ editor, hooks });   // its box goes under the preview
//   watchSafeArea({ …, needsGuide: (svg) => monogramWarningIn(svg) || lineFit.overflows(svg),
//                      guideMessage: (svg) => monogramWarningIn(svg) ? "…" : "" });
//   An empty guideMessage shows only the dashed margin, with no text over the preview.
//   The box refreshes on "safearea:fit", which safe-area.js sends after every redraw.

import { textOverflowIn, unitsPerInchOf, topSvgs } from "./safe-area.js";
import { shrinkFields, lineSize } from "./fit-design.js";
import { createExtraLine, copyLineStyle } from "./line-manager.js";

// The box goes under the page label, outside .large-preview-wrap: inside that row it sat
// squeezed between the preview and the › button, where it couldn't be seen.
export function createLineFit({ editor, hooks, previews = ["#largePreview", "#pageThumbs"], after = "#pageLabel" }) {
    const box = document.createElement("div");
    box.className = "line-fit-box";
    box.setAttribute("role", "status");
    box.hidden = true;
    box.style.cssText = "margin:10px auto;max-width:520px;padding:10px 12px;border:1px solid #e3b3b3;border-radius:8px;" +
        "background:#fff6f6;color:#8a2323;font-size:14px;line-height:1.4";
    document.querySelector(after)?.after(box);

    const model = () => ({
        rendered: editor.rendered, wording: editor.wording,
        styles: editor.fieldStyles, extraLines: editor.extraLines
    });
    const valueOf = (id) => {
        const f = editor.rendered?.fields?.find((x) => x.id === id);
        return String(editor.wording[id] ?? f?.defaultValue ?? "");
    };

    // Every too-long line on every page in the previews, once per page (the large preview first).
    function scan() {
        const seen = new Set(), out = [];
        previews.forEach((sel) => {
            const host = document.querySelector(sel);
            if (!host) return;
            topSvgs(host).forEach((svg) => {
                const file = svg.getAttribute("data-page-file") || "";
                textOverflowIn(svg).forEach((o) => {
                    const key = file + "|" + o.fieldIds.join(",");
                    if (seen.has(key)) return;
                    seen.add(key);
                    const page = (editor.rendered?.pages || []).findIndex((p) => p.page?.file === file);
                    out.push({ ...o, svg, page, pageLabel: svg.closest("[data-page-label]")?.dataset.pageLabel || "" });
                });
            });
        });
        return out;
    }

    // Split: the last part of the line with words in it gives its second half to a new line.
    // Only the last part, so the words stay in order. null if it can't be split.
    function splitPlan(ids) {
        const filled = ids.filter((id) => valueOf(id).trim());
        const last = filled[filled.length - 1];
        if (!last) return null;
        const words = valueOf(last).trim().split(/\s+/);
        if (words.length < 2) return null;
        const before = filled.slice(0, -1).reduce((n, id) => n + valueOf(id).trim().length + 1, 0);
        const total = before + valueOf(last).trim().length;
        let best = 1, bestGap = Infinity;
        for (let k = 1; k < words.length; k++) {
            const gap = Math.abs(before + words.slice(0, k).join(" ").length - total / 2);
            if (gap < bestGap) { best = k; bestGap = gap; }
        }
        return { fieldId: last, first: words.slice(0, best).join(" "), second: words.slice(best).join(" ") };
    }

    const changed = () => document.dispatchEvent(new Event("draft:changed"));

    function shrink(o) {
        if (!shrinkFields(model(), o.page, o.fieldIds, o.shrink)) return;
        hooks.redraw?.();
        hooks.rebuildFields?.();   // so the line's Advanced size box shows its new size
        hooks.syncFonts?.();
        changed();
    }

    async function split(plan) {
        const entry = createExtraLine(editor.extraLines, plan.fieldId, "below");
        editor.extraLines = [...editor.extraLines, entry];
        const copied = copyLineStyle(editor.fieldStyles[plan.fieldId]);
        if (copied) editor.fieldStyles[entry.id] = copied;
        editor.wording[plan.fieldId] = plan.first;
        editor.wording[entry.id] = plan.second;
        await hooks.refresh?.();
        hooks.rebuildFields?.();
        hooks.syncFonts?.(true);
        changed();
    }

    const pt = (units, svg) => {
        const upi = unitsPerInchOf(svg);
        const n = upi ? (units * 72) / upi : units;
        return Math.round(n * 10) / 10;
    };

    function update() {
        const issues = scan();
        box.replaceChildren();
        box.hidden = !issues.length;
        if (!issues.length) return;

        const head = document.createElement("strong");
        head.textContent = issues.length > 1 ? "Some lines are too long to print" : "A line is too long to print";
        box.append(head);

        issues.forEach((o) => {
            const row = document.createElement("div");
            row.style.cssText = "display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin-top:8px";
            const words = o.text.textContent.replace(/\s+/g, " ").trim();
            const label = document.createElement("span");
            label.textContent = `${o.pageLabel ? o.pageLabel + ": " : ""}\u201C${words.length > 40 ? words.slice(0, 40) + "\u2026" : words}\u201D`;
            label.style.cssText = "flex-basis:100%;color:#3d4a57";
            row.append(label);

            const button = (text, title, onClick) => {
                const b = document.createElement("button");
                b.type = "button";
                b.textContent = text;
                b.title = title;
                b.addEventListener("click", onClick);
                return b;
            };

            if (o.page < 0) {   // an add-on page: no line settings in the editor yet
                const note = document.createElement("span");
                note.textContent = "Shorten this line in its add-on's wording.";
                row.append(note);
            } else {
                if (o.shrink) {
                    const now = lineSize(model(), o.page, o.fieldIds);
                    const pct = Math.round(o.shrink * 100);
                    const text = now
                        ? `Make it smaller (to ${pct}%: ${pt(now, o.svg)} \u2192 ${pt(now * o.shrink, o.svg)} pt)`
                        : `Make it smaller (to ${pct}%)`;
                    row.append(button(text, "Only this line gets smaller; everything else stays as it is", () => shrink(o)));
                }
                const plan = splitPlan(o.fieldIds);
                if (plan) {
                    row.append(button("Split onto two lines",
                        `Moves \u201C${plan.second}\u201D onto a new line below, same size`, () => split(plan)));
                }
                if (!o.shrink && !plan) {
                    const note = document.createElement("span");
                    note.textContent = "Shorten this line, or move it with Space above / below.";
                    row.append(note);
                }
            }
            box.append(row);
        });
    }

    // The previews were redrawn and fitted (safe-area.js): check again.
    document.addEventListener("safearea:fit", update);

    return {
        update,
        overflows: (svg) => textOverflowIn(svg).length > 0
    };
}
