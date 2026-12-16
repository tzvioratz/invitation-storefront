import { getStoreData, getInvitation } from "./data.js";
import { renderInvitation } from "./template-renderer.js";
import { getPriceRange, money } from "./pricing.js";
import { rotatePagesToFit } from "./rotation.js";
import { onCatalogUpdate } from "./csv-loader.js";

const $ = (s) => document.querySelector(s);

const p = new URLSearchParams(location.search);
const id = p.get("id");

// Carry the catalog filters over to another page's URL.
function withFilters(path) {
    const url = new URL(path, location.href);
    if (id && path.includes("customize")) url.searchParams.set("id", id);
    for (const key of ["occasion", "style"]) {
        if (p.get(key)) url.searchParams.set(key, p.get(key));
    }
    return url;
}
    // Set up the Customize link first, so it works before the preview renders.
    const link = withFilters("../customize/");
    $("#customizeLink").href = link.href;

    
async function show() {
try {
    const data = await getStoreData();
    const inv = getInvitation(data, id);

    if (!inv) {
        throw new Error("This invitation is not available.");
    }



    // Back to catalog link
    const back = withFilters("../catalog/");
    const backLink = $("#backLink");
    if (backLink) backLink.href = back.href;

    document.title = inv.title;
    $("#detailTitle").textContent = inv.title;
    $("#detailDescription").textContent = inv.description;

    // Pricing
    const range = getPriceRange(inv);

    $("#detailPrice").textContent = range
        ? `${money(range.min)}–${money(range.max)} per invitation`
        : "Contact us for pricing";

    // Invitation details
    $("#detailMeta").innerHTML = [
        ["Occasions", inv.occasions],
        ["Styles", inv.styles],
        ["Formats", inv.formats]
    ]
        .map(([k, v]) => `<p><b>${k}:</b> ${v.map(esc).join(", ")}</p>`)
        .join("");

    // Render invitation preview and discover its fields.
    const target = $("#detailPages");

    const rendered = await renderInvitation({
        invitation: inv,
        target
    });

    target.classList.add("detail-pages");

    // Turn sideways pages the same way the editor does.
    rotatePagesToFit(
    rendered.pages.map((pg) => pg.element).filter(Boolean),
    { area: target, observe: target, centered: true }
);
  
  // Preload the customize page.
    const prefetch = document.createElement("link");
    prefetch.rel = "prefetch";
    prefetch.as = "document";
    prefetch.href = link.href;
    document.head.appendChild(prefetch);
    console.log("Invitation fields prepared:", rendered.fields);
} catch (e) {
    console.error("Invitation detail page error:", e);

    $("#detailTitle").textContent = "Invitation unavailable";
    $("#detailDescription").textContent = e.message;
}
}

show();
onCatalogUpdate(show);


function esc(s) {
    return String(s).replace(/[&<>"']/g, (c) => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    }[c]));
}