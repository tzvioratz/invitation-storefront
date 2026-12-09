export const $ = (s) => document.querySelector(s);
export function esc(s) {
    return String(s ?? "").replace(/[&<>"']/g,
        (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
}
export const svgOf = (el) => (el?.matches?.("svg") ? el : el?.querySelector?.("svg"));

export function lineButton(label, title, onClick, extra = "") {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "field-line-button " + extra;
    b.textContent = label;
    b.title = title;
    b.setAttribute("aria-label", title);
    b.addEventListener("click", onClick);
    return b;
}

export function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
}

export function debounce(fn, ms) {
    let t;
    return () => { clearTimeout(t); t = setTimeout(fn, ms); };
}

export function highlightField(root, fieldId) {
    [...root.querySelectorAll("[data-field]")]
        .filter((n) => n.getAttribute("data-field") === fieldId)
        .forEach((node) => {
            node.classList.add("field-highlight");
            if (node.namespaceURI !== "http://www.w3.org/2000/svg") return;
            const svg = node.ownerSVGElement;
            if (!svg) return;
            try {
                const b = node.getBBox();
                const rect = document.createElementNS("http://www.w3.org/2000/svg", "rect");
                rect.setAttribute("x", b.x - 8);
                rect.setAttribute("y", b.y - 8);
                rect.setAttribute("width", b.width + 16);
                rect.setAttribute("height", b.height + 16);
                rect.setAttribute("rx", "5");
                rect.setAttribute("class", "field-highlight-box");
                // Put the box next to its <text>, so it gets the same <g> rotation.
                const text = node.closest("text") || node;
                const t = text.getAttribute("transform");
                if (t) rect.setAttribute("transform", t);
                (text.parentNode || svg).appendChild(rect);
            } catch (e) {
                console.warn("Could not highlight SVG field:", e);
            }
        });
}