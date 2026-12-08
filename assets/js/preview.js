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
        rotateView(thumbFrame.firstElementChild, autoRotation(i));
    });

    // Display only the selected page in the large preview.
    const activeElement = editor.rendered.pages[editor.activePage].element.cloneNode(true);

    large.append(activeElement);
    centerAnchoredText(activeElement);
    applyMonogram(activeElement, editor.activePage);

    editor.activeRotation = (autoRotation(editor.activePage) + (editor.previewRotation || 0)) % 360;
    rotateLargeView(activeElement, editor.activeRotation);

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

// How far (0/90/180/270) a page's artwork is turned by transforms on
// <g> elements that wrap ALL of its text. Rotated decorations are ignored.
export function detectArtworkRotation(pageEl) {
    const svg = svgOf(pageEl);
    if (!svg) return 0;

    const totalText = svg.querySelectorAll("text").length;
    if (!totalText) return 0;

    let angle = 0;
    svg.querySelectorAll("g[transform]").forEach((g) => {
        if (g.querySelectorAll("text").length !== totalText) return;
        const list = g.transform.baseVal;
        for (let k = 0; k < list.numberOfItems; k++) {
            const m = list.getItem(k).matrix;
            angle += (Math.atan2(m.b, m.a) * 180) / Math.PI;
        }
    });

    const snapped = Math.round(angle / 90) * 90;
    if (Math.abs(angle - snapped) > 5) return 0;
    return ((snapped % 360) + 360) % 360;
}

// The view rotation that undoes the artwork's rotation, cached per page.
const autoRotationCache = new WeakMap();
function autoRotation(pageIndex) {
    const el = editor.rendered.pages[pageIndex]?.element;
    if (!el) return 0;
    if (!autoRotationCache.has(el)) {
        let r = 0;
        try {
            r = (360 - detectArtworkRotation(el)) % 360;
        } catch (err) {
            console.warn("[rotation] detection failed", err);
        }
        console.log(`[rotation] page ${pageIndex + 1}: view turned ${r}°`);
        autoRotationCache.set(el, r);
    }
    return autoRotationCache.get(el);
}
// Turn a page element in place, shrinking it to fit the same box.
function rotateView(el, r) {
    if (!el) return;
    el.style.transform = "";
    if (!r) return;

    let w = el.offsetWidth, h = el.offsetHeight;
    if (!w || !h) {
        // Not laid out (e.g. thumbnails collapsed): use the artwork's shape.
        const vb = svgOf(el)?.viewBox?.baseVal;
        w = vb?.width;
        h = vb?.height;
    }
    const s = r % 180 && w && h ? Math.min(w / h, h / w) : 1;

    el.style.transformOrigin = "50% 50%";
    el.style.transform = `rotate(${r}deg) scale(${s})`;
}

// Large preview: reshape the page box to the rotated shape and turn the
// artwork inside it, so it uses the space instead of shrinking.
const SIZE_PROPS = ["width", "height", "max-width", "max-height", "aspect-ratio"];
let largeObserver = null;

// Large preview: size the page box to the rotated shape, as big as the
// preview area allows, and turn the artwork inside it.
function rotateLargeView(page, r) {
    largeObserver?.disconnect();
    largeObserver = null;

    const svg = svgOf(page);
    const vb = svg?.viewBox?.baseVal;
    if (r % 180 === 0 || !svg || !vb?.width || !vb?.height) {
        rotateView(page, r);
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

