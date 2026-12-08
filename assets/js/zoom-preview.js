import { editor, hooks } from "./editor-state.js";
import { stripMonogramUi } from "./monogram.js";

let zoomPreview = null;
let zoomStage = null;
let zoomArtwork = null;
let zoomSlider = null;
let zoomLevel = 1;
let zoomFitScale = 1;
let zoomX = 0;
let zoomY = 0;
let zoomPointers = new Map();
let zoomDrag = null;
let zoomPinch = null;
let zoomRotation = 0;
// Page navigation + where the page comes from. Defaults are the editor's.
let nav = null;

/**
 * setupZoomPreview(options?)
 *   wrap      element the zoom button goes in (default .large-preview-wrap)
 *   source    selector for the page to show (default "#largePreview .invitation-page")
 *   getIndex  () => current page index
 *   getCount  () => number of pages
 *   goTo      (index) => show that page (must redraw the large preview,
 *             which then calls syncZoomPreview())
 * The editor calls it with no options; the print page passes its own.
 */
export function setupZoomPreview(options = {}) {
    if (zoomPreview) return;

    nav = {
        source: "#largePreview .invitation-page",
        getIndex: () => editor.activePage,
        getCount: () => editor.rendered?.pages.length || 0,
        goTo: (i) => { editor.activePage = i; hooks.redraw(); },
        getRotation: () => editor.activeRotation  || 0, 
        ...options
    };

    const previewWrap = options.wrap || document.querySelector(".large-preview-wrap");
    if (!previewWrap) return;

    // The button is absolutely positioned inside the wrap.
    if (getComputedStyle(previewWrap).position === "static") {
        previewWrap.style.position = "relative";
    }

    // Add the zoom button
    const zoomButton = document.createElement("button");
    zoomButton.type = "button";
    zoomButton.className = "preview-zoom-button";
    zoomButton.textContent = "⤢";
    zoomButton.title = "View invitation full screen";
    zoomButton.setAttribute("aria-label", "View invitation full screen");
    previewWrap.appendChild(zoomButton);

    // Build the full-screen overlay
    zoomPreview = document.createElement("div");
    zoomPreview.className = "zoom-preview-overlay";
    zoomPreview.hidden = true;

    zoomPreview.innerHTML = `
    <button type="button" class="zoom-close" aria-label="Close preview">×</button>

    <button type="button" class="zoom-page-arrow zoom-page-prev"
        aria-label="Previous page">‹</button>

    <div class="zoom-stage">
        <div class="zoom-artwork"></div>
    </div>

    <button type="button" class="zoom-page-arrow zoom-page-next"
        aria-label="Next page">›</button>

    <div class="zoom-toolbar">
        <button type="button" class="zoom-minus" aria-label="Zoom out">−</button>
        <input class="zoom-slider" type="range"
            min="100" max="400" value="100" step="5"
            aria-label="Zoom level">
        <button type="button" class="zoom-plus" aria-label="Zoom in">+</button>
        <span class="zoom-percentage">100%</span>
                <button type="button" class="zoom-rotate" aria-label="Rotate 90 degrees" title="Rotate">↻</button>
        <button type="button" class="zoom-reset">Reset</button>
    </div>
`;

    document.body.appendChild(zoomPreview);

    zoomStage = zoomPreview.querySelector(".zoom-stage");
    zoomArtwork = zoomPreview.querySelector(".zoom-artwork");
    zoomSlider = zoomPreview.querySelector(".zoom-slider");

    zoomButton.addEventListener("click", openZoomPreview);

    zoomPreview.querySelector(".zoom-close")
        .addEventListener("click", closeZoomPreview);

    zoomPreview.querySelector(".zoom-minus")
        .addEventListener("click", () => changeZoom(-0.25));

    zoomPreview.querySelector(".zoom-plus")
        .addEventListener("click", () => changeZoom(0.25));

    zoomPreview.querySelector(".zoom-reset")
        .addEventListener("click", resetZoom);
    
    zoomPreview.querySelector(".zoom-rotate")
        .addEventListener("click", () => {
            zoomRotation = (zoomRotation + 90) % 360;
            resetZoom();
        });

    zoomPreview.querySelector(".zoom-page-prev")
        .addEventListener("click", () => {
            const i = nav.getIndex();
            if (i > 0) {
                nav.goTo(i - 1);
                resetZoom();
            }
        });

    zoomPreview.querySelector(".zoom-page-next")
        .addEventListener("click", () => {
            const i = nav.getIndex();
            if (i < nav.getCount() - 1) {
                nav.goTo(i + 1);
                resetZoom();
            }
        });

    zoomSlider.addEventListener("input", () => {
        setZoom(Number(zoomSlider.value) / 100);
    });

    // Mouse wheel zoom
    zoomStage.addEventListener("wheel", event => {
        event.preventDefault();

        const rect = zoomStage.getBoundingClientRect();

        zoomAtPoint(
            event.clientX - rect.left,
            event.clientY - rect.top,
            event.deltaY < 0 ? 1.15 : 1 / 1.15
        );
    }, { passive: false });

    // Drag and touch gestures
    zoomStage.addEventListener("pointerdown", event => {
        if (!zoomPreview || zoomPreview.hidden) return;

        zoomStage.setPointerCapture(event.pointerId);

        zoomPointers.set(event.pointerId, {
            x: event.clientX,
            y: event.clientY
        });

        if (zoomPointers.size === 1) {
            zoomDrag = {
                pointerX: event.clientX,
                pointerY: event.clientY,
                startX: zoomX,
                startY: zoomY
            };
        } else if (zoomPointers.size === 2) {
            const points = [...zoomPointers.values()];

            zoomPinch = {
                distance: pointerDistance(points[0], points[1]),
                midpoint: pointerMidpoint(points[0], points[1]),
                scale: zoomLevel
            };

            zoomDrag = null;
        }
    });

    zoomStage.addEventListener("pointermove", event => {
        if (!zoomPointers.has(event.pointerId)) return;

        zoomPointers.set(event.pointerId, {
            x: event.clientX,
            y: event.clientY
        });

        if (zoomPointers.size === 1 && zoomDrag) {
            zoomX = zoomDrag.startX + event.clientX - zoomDrag.pointerX;
            zoomY = zoomDrag.startY + event.clientY - zoomDrag.pointerY;
            updateZoomTransform();
        }

        if (zoomPointers.size === 2 && zoomPinch) {
            const points = [...zoomPointers.values()];
            const distance = pointerDistance(points[0], points[1]);
            const midpoint = pointerMidpoint(points[0], points[1]);

            const factor = distance / zoomPinch.distance;

            const rect = zoomStage.getBoundingClientRect();

            zoomAtPoint(
                midpoint.x - rect.left,
                midpoint.y - rect.top,
                factor,
                zoomPinch.scale
            );
        }
    });

    function finishPointer(event) {
        zoomPointers.delete(event.pointerId);

        if (zoomPointers.size === 0) {
            zoomDrag = null;
            zoomPinch = null;
        } else if (zoomPointers.size === 1) {
            const remaining = [...zoomPointers.values()][0];

            zoomDrag = {
                pointerX: remaining.x,
                pointerY: remaining.y,
                startX: zoomX,
                startY: zoomY
            };

            zoomPinch = null;
        }
    }

    zoomStage.addEventListener("pointerup", finishPointer);
    zoomStage.addEventListener("pointercancel", finishPointer);

    // Escape closes the overlay
    document.addEventListener("keydown", event => {
        if (event.key === "Escape" && !zoomPreview.hidden) {
            closeZoomPreview();
        }
    });

    // Recalculate fit if the screen changes size
    window.addEventListener("resize", () => {
        if (!zoomPreview.hidden) {
            resetZoom();
        }
    });
}

function pointerDistance(a, b) {
    return Math.hypot(a.x - b.x, a.y - b.y);
}

function pointerMidpoint(a, b) {
    return {
        x: (a.x + b.x) / 2,
        y: (a.y + b.y) / 2
    };
}

// Call after every redraw of the large preview.
export function syncZoomPreview() {
    if (!zoomArtwork || !nav) return;

    const currentPage = document.querySelector(nav.source);

    if (!currentPage) {
        zoomArtwork.replaceChildren();
        return;
    }

    const clone = currentPage.cloneNode(true);
    stripMonogramUi(clone);
        // Undo the editor's view-only rotation; the overlay rotates on its own.
    clone.style.removeProperty("transform");
    clone.style.removeProperty("aspect-ratio");
        ["width", "height", "max-width", "max-height"].forEach((p) => clone.style.removeProperty(p));
    if ("origRatio" in clone.dataset) {
        clone.style.setProperty("--page-ratio", clone.dataset.origRatio);
    }
    const cloneSvg = clone.querySelector("svg");
    if (cloneSvg && "origSvgStyle" in clone.dataset) {
        cloneSvg.setAttribute("style", clone.dataset.origSvgStyle);
    }

    // Remove editor-only selection highlights
    clone.querySelectorAll(".field-highlight, .field-highlight-box")
        .forEach(element => {
            if (element.classList.contains("field-highlight-box")) {
                element.remove();
            } else {
                element.classList.remove("field-highlight");
            }
        });

    zoomArtwork.replaceChildren(clone);
    zoomRotation = nav.getRotation?.() || 0; 
    sizeZoomArtwork();

    if (!zoomPreview.hidden) {
        resetZoom();
    }

    const index = nav.getIndex();
    zoomPreview.querySelector(".zoom-page-prev").disabled = index <= 0;
    zoomPreview.querySelector(".zoom-page-next").disabled = index >= nav.getCount() - 1;
}

function openZoomPreview() {
    if (!zoomPreview || !zoomArtwork) return;

    syncZoomPreview();

    if (!zoomArtwork.firstElementChild) return;

    zoomPreview.hidden = false;
    document.body.classList.add("zoom-preview-open");

    zoomPointers.clear();
    zoomDrag = null;
    zoomPinch = null;
    
zoomRotation = nav.getRotation?.() || 0;
    requestAnimationFrame(resetZoom);
}

function closeZoomPreview() {
    if (!zoomPreview) return;

    zoomPreview.hidden = true;
    document.body.classList.remove("zoom-preview-open");

    zoomPointers.clear();
    zoomDrag = null;
    zoomPinch = null;
}

function resetZoom() {
    if (!zoomStage || !zoomArtwork) return;

    const rect = zoomStage.getBoundingClientRect();
    if (!rect.width || !rect.height) return;

    const { w, h } = getRotatedArtSize();
    
    zoomFitScale = Math.min(
        rect.width * 0.84 / w,
        rect.height * 0.84 / h
    );

    zoomLevel = 1;

    zoomX = (rect.width - w * zoomFitScale) / 2;
    zoomY = (rect.height - h * zoomFitScale) / 2;

    updateZoomTransform();
}

function getZoomArtSize() {
    const svg = zoomArtwork?.querySelector("svg");
    const vb = svg?.viewBox?.baseVal;
    return vb && vb.width && vb.height
        ? { w: vb.width, h: vb.height }
        : { w: 400, h: 600 }; // fallback for non-SVG pages
}
function getRotatedArtSize() {
    const { w, h } = getZoomArtSize();
    return zoomRotation % 180 ? { w: h, h: w } : { w, h };
}

function sizeZoomArtwork() {
    const { w, h } = getZoomArtSize();
    zoomArtwork.style.width = `${w}px`;
    zoomArtwork.style.height = `${h}px`;

    // Make sure the page fills the artwork box exactly.
    const page = zoomArtwork.querySelector(".invitation-page");
    const svg = zoomArtwork.querySelector("svg");
    if (page) { page.style.width = "100%"; page.style.height = "100%"; }
    if (svg) { svg.style.width = "100%"; svg.style.height = "100%"; }
}

function updateZoomTransform() {
    const scale = zoomFitScale * zoomLevel;
    const { w, h } = getZoomArtSize();

    // After rotating about the top-left corner, shift back so the
    // rotated page's top-left sits at (0,0). That keeps all the existing
    // pan/zoom math unchanged.
    const shift = {
        0: [0, 0],
        90: [h, 0],
        180: [w, h],
        270: [0, w]
    }[zoomRotation];

    zoomArtwork.style.transformOrigin = "0 0";
    zoomArtwork.style.transform =
        `translate(${zoomX}px, ${zoomY}px) scale(${scale}) ` +
        `translate(${shift[0]}px, ${shift[1]}px) rotate(${zoomRotation}deg)`;

    zoomSlider.value = Math.round(zoomLevel * 100);

    zoomPreview.querySelector(".zoom-percentage").textContent =
        `${Math.round(zoomLevel * 100)}%`;
}

function setZoom(newLevel) {
    const rect = zoomStage.getBoundingClientRect();

    zoomAtPoint(
        rect.width / 2,
        rect.height / 2,
        newLevel / zoomLevel
    );
}

function changeZoom(amount) {
    setZoom(Math.max(1, Math.min(4, zoomLevel + amount)));
}

function zoomAtPoint(x, y, factor, startingLevel = zoomLevel) {
    const newLevel = Math.max(
        1,
        Math.min(4, startingLevel * factor)
    );

    const oldScale = zoomFitScale * startingLevel;
    const newScale = zoomFitScale * newLevel;

    // Keep the point under the cursor/fingers stationary
    zoomX = x - (x - zoomX) * (newScale / oldScale);
    zoomY = y - (y - zoomY) * (newScale / oldScale);

    zoomLevel = newLevel;

    updateZoomTransform();
}