//preview.js

import { editor, hooks } from "./editor-state.js";
import { $, svgOf, highlightField } from "./dom.js";
import { centerAnchoredText } from "./template-renderer.js";
import { renderMonogram } from "./monogram.js";
import { syncZoomPreview } from "./zoom-preview.js";
import { detectArtworkRotation, viewRotationFor, rotateView } from "./rotation.js";
import { addOnPreviewPages, addOnMonoLabel, syncAddOnFonts } from "./addons-panel.js";
export { detectArtworkRotation };

// Every page in the preview: the invitation's, then those of the add-ons set to "Yes".
// editor.activePage counts through this whole list; editor.rendered.pages is still the invitation alone.
// monoPage: the page number the monogram uses (see addOnMonoBase in addons-panel.js).
function previewPages() {
    const pages = editor.rendered.pages.map((p, i) => ({ element: p.element, label: p.page.label, monoPage: i }));
    return pages.concat(addOnPreviewPages());
}

// For the monogram panel: the monogram page number of the page shown large.
export function activeMonoPage() {
    if (!editor.rendered) return -1;
    return previewPages()[editor.activePage]?.monoPage ?? -1;
}

// For the monogram panel: a monogram page number's name.
export function monoPageLabel(n) {
    return n < 1000
        ? editor.rendered?.pages[n]?.page.label || `Page ${n + 1}`
        : addOnMonoLabel(n);
}



// Centers the data-center lines again in everything on screen. Needed after a font changes,
// since centering measures the letters where they actually land.
function recenterPreviews() {
    ["#largePreview", "#pageThumbs"].forEach((s) => {
        const el = document.querySelector(s);
        if (el) centerAnchoredText(el);
    });
}

// Any font finishing its download: center again.
document.fonts?.addEventListener?.("loadingdone", recenterPreviews);

export function activateField(fieldId) {
    editor.activeFieldId = fieldId;
    editor.activeAddOnField = null;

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

    const pages = previewPages();

    editor.activePage = Math.max(0, Math.min(editor.activePage, pages.length - 1));

    thumbs.replaceChildren();
    large.replaceChildren();

    pages.forEach((p, i) => {
        const b = document.createElement("button");
        b.className = "thumb" + (i === editor.activePage ? " active" : "");
        b.type = "button";
        b.dataset.monoPage = p.monoPage;

        const thumbFrame = document.createElement("div");
        thumbFrame.className = "thumb-frame";
        thumbFrame.append(p.element.cloneNode(true));

        b.append(thumbFrame);

        const label = document.createElement("span");
        label.className = "thumb-label";
        label.textContent = p.label;

        b.append(label);

        b.addEventListener("click", () => {
            editor.activePage = i;
            drawPages();
        });

        thumbs.append(b);
        // An add-on can be a different shape from the invitation: size its box to its own artwork.
        if (p.addOnId) fitThumbToArt(thumbFrame.firstElementChild, autoRotation(p.element));
        centerAnchoredText(thumbFrame);
        applyMonogram(thumbFrame, p.monoPage);
        rotateView(thumbFrame.firstElementChild, autoRotation(p.element));
    });

    // Display only the selected page in the large preview.
    const activePage = pages[editor.activePage];
    const activeElement = activePage.element.cloneNode(true);

    large.append(activeElement);
    centerAnchoredText(activeElement);
    applyMonogram(activeElement, activePage.monoPage);

    editor.activeRotation = (autoRotation(activePage.element) + (editor.previewRotation || 0)) % 360;
    rotateLargeView(activeElement, editor.activeRotation, !!activePage.addOnId);

    syncZoomPreview();

    // The line being edited: an invitation line on the invitation's pages, an add-on line on that add-on's.
    if (activePage.addOnId) {
        const f = editor.activeAddOnField;
        if (f?.addOnId === activePage.addOnId) highlightField(activeElement, f.fieldId);
    } else if (editor.activeFieldId) {
        highlightField(activeElement, editor.activeFieldId);
    }

    $("#pageLabel").textContent =
        `${activePage.label} · Page ${editor.activePage + 1} of ${pages.length}`;

    const k = Number(activeElement.querySelector("svg")?.dataset.flowScale || 1);
    if (k < 0.995) $("#pageLabel").textContent += ` · text scaled to ${Math.round(k * 100)}%`;

    $("#prevPage").disabled = editor.activePage === 0;
    $("#nextPage").disabled = editor.activePage === pages.length - 1;
    editor.monogramPanel?.attach();

    document.dispatchEvent(new Event("draft:changed"));

    // Text style fonts are applied after the preview is drawn: center again once they're on.
    // The invitation's, then each add-on's own (addons-panel.js).
    Promise.all([hooks.syncFonts?.(), syncAddOnFonts()]).then(recenterPreviews);
}




function applyMonogram(pageEl, pageIndex) {
    const svg = svgOf(pageEl);
    if (svg) renderMonogram(svg, editor.mono, pageIndex);
}

export function syncMonogramThumbs() {
    document.querySelectorAll("#pageThumbs .thumb").forEach((b, i) =>
        applyMonogram(b.querySelector(".thumb-frame"), Number(b.dataset.monoPage ?? i)));
}




// The view rotation that undoes the artwork's rotation, cached per page element.
const autoRotationCache = new WeakMap();
function autoRotation(el) {
    if (!el) return 0;
    if (!autoRotationCache.has(el)) autoRotationCache.set(el, viewRotationFor(el));
    return autoRotationCache.get(el);
}

// Large preview: reshape the page box to the rotated shape and turn the
// artwork inside it, so it uses the space instead of shrinking.
const SIZE_PROPS = ["width", "height", "max-width", "max-height", "aspect-ratio"];
let largeObserver = null;

// Large preview: size the page box to the rotated shape, as big as the
// preview area allows, and turn the artwork inside it.
// fitArt: also size an unturned page's box to its own artwork (add-ons, whose shape can
// differ from the invitation's), instead of the invitation-shaped box the CSS gives it.
function rotateLargeView(page, r, fitArt = false) {
    largeObserver?.disconnect();
    largeObserver = null;

    const svg = svgOf(page);
    const vb = svg?.viewBox?.baseVal;
    if (r % 180 === 0 || !svg || !vb?.width || !vb?.height) {
        rotateView(page, r);
        if (fitArt && svg && vb?.width && vb?.height) fitLargeToArt(page, vb.width / vb.height);
        return;
    }

    // Remember the original so the full-screen view can undo this.
    page.dataset.origSvgStyle = svg.getAttribute("style") || "";
    page.style.transform = "";

    const area = page.parentElement; // #largePreview, the space between the arrows
    const turned = vb.height / vb.width; // width ÷ height once turned

    const fit = () => {
        // Let the CSS lay the page out normally to read --editor-page-height.
        svg.setAttribute("style", page.dataset.origSvgStyle);
        SIZE_PROPS.forEach((p) => page.style.removeProperty(p));

        const maxH = page.clientHeight;
        const maxW = area.clientWidth - 4;

        let w = maxW;
        let h = w / turned;
        if (h > maxH) {
            h = maxH;
            w = h * turned;
        }
        if (!w || !h) return;

        page.style.setProperty("width", `${w}px`, "important");
        page.style.setProperty("height", `${h}px`, "important");
        page.style.setProperty("max-width", "none", "important");
        page.style.setProperty("max-height", "none", "important");
        page.style.setProperty("aspect-ratio", "auto", "important");

        Object.assign(svg.style, {
            position: "absolute",
            left: "50%",
            top: "50%",
            width: `${h}px`,
            height: `${w}px`,
            maxWidth: "none",
            maxHeight: "none",
            transformOrigin: "50% 50%",
            transform: `translate(-50%, -50%) rotate(${r}deg)`
        });
    };

    fit();

    // Refit when the window resizes or the page selector is collapsed/expanded.
    largeObserver = new ResizeObserver(() => requestAnimationFrame(fit));
    largeObserver.observe(area);
}

// Sets a page box to w × h px (over the editor CSS, which sizes every page like the invitation).
function setBoxSize(page, w, h) {
    page.style.setProperty("width", `${w}px`, "important");
    page.style.setProperty("height", `${h}px`, "important");
    page.style.setProperty("max-width", "none", "important");
    page.style.setProperty("max-height", "none", "important");
    page.style.setProperty("aspect-ratio", "auto", "important");
}

// The largest w × h with this width ÷ height that fits in maxW × maxH.
function fitRatio(ratio, maxW, maxH) {
    let w = maxW;
    let h = w / ratio;
    if (h > maxH) {
        h = maxH;
        w = h * ratio;
    }
    return { w, h };
}

// Large preview, unturned page: the box takes the artwork's own shape, as big as the
// preview area allows (the same room an invitation page gets).
function fitLargeToArt(page, ratio) {
    const area = page.parentElement; // #largePreview

    const fit = () => {
        SIZE_PROPS.forEach((p) => page.style.removeProperty(p));   // read the CSS's room first
        const { w, h } = fitRatio(ratio, area.clientWidth - 4, page.clientHeight);
        if (w && h) setBoxSize(page, w, h);
    };

    fit();

    largeObserver = new ResizeObserver(() => requestAnimationFrame(fit));
    largeObserver.observe(area);
}

// Thumbnail: fit the artwork's shape inside the invitation-shaped box it was given.
// turn: the view rotation it will get (a quarter turn swaps the shape on screen).
function fitThumbToArt(page, turn) {
    const vb = svgOf(page)?.viewBox?.baseVal;
    const maxW = page?.clientWidth;
    const maxH = page?.clientHeight;
    if (!vb?.width || !vb?.height || !maxW || !maxH || turn % 180 !== 0) return;

    const { w, h } = fitRatio(vb.width / vb.height, maxW, maxH);
    setBoxSize(page, w, h);
    page.style.setProperty("margin", "auto", "important");   // centered in its frame
}

export function setupRotateButton() {
    const wrap = document.querySelector(".large-preview-wrap");
    if (!wrap || wrap.querySelector(".preview-rotate-button")) return;

    const zoomBtn = wrap.querySelector(".preview-zoom-button");
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = (zoomBtn ? zoomBtn.className + " " : "") + "preview-rotate-button";
    btn.textContent = "↻";
    btn.title = "Rotate preview";
    btn.setAttribute("aria-label", "Rotate preview 90 degrees");

    btn.addEventListener("click", (e) => {
        e.stopPropagation();
        editor.previewRotation = ((editor.previewRotation || 0) + 90) % 360;
        drawPages();
    });

    wrap.appendChild(btn);

    const place = (tries = 0) => {
        if (!zoomBtn) return;
        const z = zoomBtn.getBoundingClientRect();
        if (!z.width) {
            if (tries < 20) setTimeout(() => place(tries + 1), 100);
            return;
        }
        // Buttons on the same row as zoom (e.g. Reset), excluding this one.
        const row = [...wrap.querySelectorAll("button")]
            .filter((b) => b !== btn && b.offsetParent)
            .map((b) => b.getBoundingClientRect())
            .filter((r) => r.width && Math.abs(r.top - z.top) < 6);
        const leftmost = row.reduce((a, r) => (r.left < a.left ? r : a), z);

        const w = wrap.getBoundingClientRect();
        const top = leftmost.top - w.top - wrap.clientTop;
        const left = leftmost.left - w.left - wrap.clientLeft - btn.offsetWidth - 8;

        for (const [prop, val] of [["top", `${top}px`], ["left", `${left}px`], ["right", "auto"], ["bottom", "auto"]]) {
            btn.style.setProperty(prop, val, "important");
        }
    };

    place();
    window.addEventListener("resize", () => place());
}

export function initPreviewControls() {
    $("#prevPage").addEventListener("click", () => {
    editor.activePage = Math.max(0, editor.activePage - 1);
    drawPages();
});
$("#nextPage").addEventListener("click", () => {
    editor.activePage = Math.min(previewPages().length - 1, editor.activePage + 1);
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
    if (event.target.closest(
        "#fieldControls input, #fieldControls textarea, #addOnControls input, #addOnControls textarea, .hebrew-keyboard"
    )) {
        return;
    }

    if (editor.activeFieldId != null || editor.activeAddOnField) {
        editor.activeFieldId = null;
        editor.activeAddOnField = null;
        drawPages();
    }
});
  // paste inside: the #prevPage and #nextPage listeners,
  // the togglePageSelector block (with its two consts),
  // and the document "click" listener that clears activeFieldId
}

