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

// The Customize link starts disabled in the HTML. Work out where it will go,
// but only give it an href once the invitation has fully loaded.
const link = withFilters("../customize/");

function setCustomizeEnabled(enabled) {
    const btn = $("#customizeLink");
    if (enabled) {
        btn.href = link.href;
        btn.classList.remove("is-disabled");
        btn.removeAttribute("aria-disabled");
        btn.removeAttribute("tabindex");
    } else {
        btn.removeAttribute("href");
        btn.classList.add("is-disabled");
        btn.setAttribute("aria-disabled", "true");
        btn.setAttribute("tabindex", "-1");
    }
}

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

    // Everything is ready: turn the Customize button on.
    setCustomizeEnabled(true);

    // Download the editor's files in the background so Customize opens fast.
    prefetchEditor();
    console.log("Invitation fields prepared:", rendered.fields);
} catch (e) {
    console.error("Invitation detail page error:", e);

    // Nothing to customize, so keep the button grayed out.
    setCustomizeEnabled(false);
    $("#detailTitle").textContent = "Invitation unavailable";
    $("#detailDescription").textContent = e.message;
}
}

show();
onCatalogUpdate(show);


// ---------------------------------------------------------------------------
// Editor prefetch
// ---------------------------------------------------------------------------
// The files the customize page needs, so the browser already has them when the
// customer clicks Customize. Files this page already loads (site.css, data.js,
// template-renderer.js, pricing.js, csv-loader.js) are cached and not listed.
// If you add, rename or remove an import in editor.js, update this list too.
const EDITOR_FILES = [
    "../assets/css/editor.css",
    "../assets/css/font-picker.css",
    "../assets/css/rsvp.css",
    "../assets/js/editor.js",
    ...[
        "safe-area", "config", "addons-data", "field-advanced", "line-manager",
        "event-autofill", "tour", "tour-steps", "monogram-panel", "monogram",
        "editor-state", "draft-store", "dom", "hebrew-keyboard", "zoom-preview",
        "review-flow", "order-model", "options-panel", "addons-panel", "field-panel",
        "event-actions", "preview", "invoice", "editor-draft", "font-picker",
        "ipad-notice", "font-size-scale", "mix", "share-link", "live-share",
        "rsvp-editor", "line-fit"
    ].map((name) => `../assets/js/${name}.js`)
];

let editorPrefetched = false;

function prefetchEditor() {
    if (editorPrefetched) return;   // show() runs again on catalog updates
    editorPrefetched = true;

    const urls = [link.href, ...EDITOR_FILES.map((f) => new URL(f, location.href).href)];

    // Chrome, Edge and Firefox support <link rel="prefetch">. Safari doesn't, so
    // there a low-priority fetch() puts the files in the browser cache instead.
    const canPrefetch = document.createElement("link").relList?.supports?.("prefetch");

    const start = () => {
        for (const url of urls) {
            if (canPrefetch) {
                const l = document.createElement("link");
                l.rel = "prefetch";
                l.href = url;
                document.head.appendChild(l);
            } else {
                fetch(url, { priority: "low", credentials: "same-origin" }).catch(() => {});
            }
        }
    };

    // Wait until the browser is idle so it doesn't slow down this page.
    if ("requestIdleCallback" in window) requestIdleCallback(start, { timeout: 2000 });
    else setTimeout(start, 300);
}


function esc(s) {
    return String(s).replace(/[&<>"']/g, (c) => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    }[c]));
}
