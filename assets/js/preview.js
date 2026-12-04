import { editor, hooks } from "./editor-state.js";
import { $, svgOf, highlightField } from "./dom.js";
import { centerAnchoredText } from "./template-renderer.js";
import { renderMonogram } from "./monogram.js";
import { syncZoomPreview } from "./zoom-preview.js";
export function activateField(fieldId) {
    editor.activeFieldId = fieldId;

    const field = editor.rendered.fields.find((f) => f.id === fieldId);
    if (!field || !field.occurrences.length) return;

    // Switch to the first page containing this field.
    editor.activePage = field.occurrences[0].pageIndex;

    // Rebuild the preview with the selected field highlighted.
    drawPages();
}
import { createFontPanel } from "./font-picker.js";


export function drawPages() {
    const thumbs = $("#pageThumbs");
    const large = $("#largePreview");

    if (!editor.rendered || !editor.rendered.pages.length) return;

    editor.activePage = Math.max(0, Math.min(editor.activePage, editor.rendered.pages.length - 1));

    thumbs.replaceChildren();
    large.replaceChildren();

    editor.rendered.pages.forEach((p, i) => {
        const b = document.createElement("button");
        b.className = "thumb" + (i === editor.activePage ? " active" : "");
        b.type = "button";

        const thumbFrame = document.createElement("div");
        thumbFrame.className = "thumb-frame";
        thumbFrame.append(p.element.cloneNode(true));

        b.append(thumbFrame);

        const label = document.createElement("span");
        label.className = "thumb-label";
        label.textContent = p.page.label;

        b.append(label);

        b.addEventListener("click", () => {
            editor.activePage = i;
            drawPages();
        });

        thumbs.append(b);
        centerAnchoredText(thumbFrame);  
        applyMonogram(thumbFrame, i);
    });

    // Display only the selected page in the large preview.
    const activeElement = editor.rendered.pages[editor.activePage].element.cloneNode(true);

    large.append(activeElement);
    centerAnchoredText(activeElement);
    applyMonogram(activeElement, editor.activePage);
    syncZoomPreview();

    if (editor.activeFieldId) {
        highlightField(activeElement, editor.activeFieldId);
    }

    $("#pageLabel").textContent =
        `${editor.rendered.pages[editor.activePage].page.label} · Page ${editor.activePage + 1} of ${editor.rendered.pages.length}`;
    
    const k = Number(activeElement.querySelector("svg")?.dataset.flowScale || 1);
if (k < 0.995) $("#pageLabel").textContent += ` · text scaled to ${Math.round(k * 100)}%`;

    $("#prevPage").disabled = editor.activePage === 0;
    $("#nextPage").disabled = editor.activePage === editor.rendered.pages.length - 1;
    editor.monogramPanel?.attach();
    
    document.dispatchEvent(new Event("draft:changed"));
    
hooks.syncFonts?.();
}




function applyMonogram(pageEl, pageIndex) {
    const svg = svgOf(pageEl);
    if (svg) renderMonogram(svg, editor.mono, pageIndex);
}

export function syncMonogramThumbs() {
    document.querySelectorAll("#pageThumbs .thumb").forEach((b, i) => applyMonogram(b.querySelector(".thumb-frame"), i));
}



export function initPreviewControls() {
    $("#prevPage").addEventListener("click", () => {
    editor.activePage = Math.max(0, editor.activePage - 1);
    drawPages();
});
$("#nextPage").addEventListener("click", () => {
    editor.activePage = Math.min(editor.rendered.pages.length - 1, editor.activePage + 1);
    drawPages();
});
    
    const togglePageSelector = $("#togglePageSelector");
const previewPanel = document.querySelector(".preview-panel");

togglePageSelector?.addEventListener("click", () => {
    const isCollapsed = previewPanel.classList.toggle("page-selector-collapsed");

    togglePageSelector.setAttribute("aria-expanded", String(!isCollapsed));

    togglePageSelector.setAttribute("aria-label", isCollapsed ? "Show page selector" : "Hide page selector");

    togglePageSelector.title = isCollapsed ? "Show page selector" : "Hide page selector";
});

    document.addEventListener("click", (event) => {
    // Keep the highlight while interacting with the wording controls.
    if (event.target.closest("#fieldControls input, #fieldControls textarea, .hebrew-keyboard")) {
        return;
    }

    if (editor.activeFieldId !== null) {
        editor.activeFieldId = null;
        drawPages();
    }
});
  // paste inside: the #prevPage and #nextPage listeners,
  // the togglePageSelector block (with its two consts),
  // and the document "click" listener that clears activeFieldId
}

