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