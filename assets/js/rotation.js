// rotation.js
import { svgOf } from "./dom.js";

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

// The view rotation that undoes the artwork's rotation.
export function viewRotationFor(pageEl) {
    try {
        return (360 - detectArtworkRotation(pageEl)) % 360;
    } catch (err) {
        console.warn("[rotation] detection failed", err);
        return 0;
    }
}

// Turn an element in place, shrinking it to fit the same box.
export function rotateView(el, r) {
    if (!el) return;
    el.style.transform = "";
    if (!r) return;

    let w = el.offsetWidth, h = el.offsetHeight;
    if (!w || !h) {
        // Not laid out (or an <svg>, which has no offsetWidth): use the artwork's shape.
        const vb = svgOf(el)?.viewBox?.baseVal;
        w = vb?.width;
        h = vb?.height;
    }
    const s = r % 180 && w && h ? Math.min(w / h, h / w) : 1;

    el.style.transformOrigin = "50% 50%";
    el.style.transform = `rotate(${r}deg) scale(${s})`;
}

const FIT_PROPS = [
    "width", "height", "max-width", "max-height", "aspect-ratio", "translate",
    "min-width", "min-height", "transition"
];

// Refit rotated pages when their container changes size.
const fitObserver = new ResizeObserver((entries) => {
    for (const entry of entries) requestAnimationFrame(() => entry.target._fitRotated?.());
});

// Turn each page the way the editor does. Sideways pages keep their normal
// height and get wider, shrinking only if they'd overflow `area`.
//   area:    the box pages must fit in (default: each page's offsetParent)
//   observe: the element to watch for resizes (default: area or the first page's parent)
export function rotatePagesToFit(pageEls, { area, observe, centered = false } = {}) {
    const fits = [];

    pageEls.forEach((pageEl) => {
        const r = viewRotationFor(pageEl);
        if (!r) return;

        const svg = svgOf(pageEl);
        if (!svg || svg === pageEl) return;

        const vb = svg.viewBox?.baseVal;

        // Upside-down (180°) keeps the same shape, so just turn the artwork.
        if (r % 180 === 0 || !vb?.width || !vb?.height) {
            rotateView(svg, r);
            return;
        }

        const origSvgStyle = svg.getAttribute("style") || "";
        const turned = vb.height / vb.width; // width ÷ height once turned

        const fit = () => {
            // Let the CSS lay the page out normally to read its slot size.
            FIT_PROPS.forEach((p) => pageEl.style.removeProperty(p));
            svg.setAttribute("style", origSvgStyle);
            pageEl.style.setProperty("transition", "none", "important");

            const slotH = pageEl.offsetHeight;
            if (!slotH) return;

            const box = area || pageEl.offsetParent;
                       const left = centered
                ? 0
                : !area
                    ? pageEl.offsetLeft
                    : pageEl.getBoundingClientRect().left - box.getBoundingClientRect().left - box.clientLeft;    const maxW = box ? Math.max(0, box.clientWidth - left) : 0;

            let h = slotH;
            let w = h * turned;
            if (maxW && w > maxW) {
                w = maxW;
                h = w / turned;
            }

            if (getComputedStyle(pageEl).position === "static") pageEl.style.position = "relative";

            pageEl.style.setProperty("width", `${w}px`, "important");
            pageEl.style.setProperty("height", `${h}px`, "important");
            pageEl.style.setProperty("max-width", "none", "important");
            pageEl.style.setProperty("max-height", "none", "important");
            pageEl.style.setProperty("aspect-ratio", "auto", "important");
            pageEl.style.setProperty("translate", `0 ${(slotH - h) / 2}px`, "important");
                        pageEl.style.setProperty("min-width", `${w}px`, "important");
            pageEl.style.setProperty("min-height", `${h}px`, "important");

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

        fits.push(fit);
    });

    if (!fits.length) return;

    const host = observe || area || pageEls[0]?.parentElement;
    if (!host) return;

    host._fitRotated = () => fits.forEach((f) => f());
    host._fitRotated();
    fitObserver.observe(host);
}