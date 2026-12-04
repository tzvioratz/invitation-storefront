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