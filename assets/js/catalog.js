import { getStoreData, getActiveInvitations } from "./data.js";
import { renderInvitation } from "./template-renderer.js";
import { getPriceRange, money } from "./pricing.js";
import { viewRotationFor, rotateView } from "./rotation.js";
import { svgOf } from "./dom.js";

const $ = (s) => document.querySelector(s);

let data, items;

const params = new URLSearchParams(location.search);

try {
    data = await getStoreData();
    items = getActiveInvitations(data);

    populateFilters();

    $("#occasionFilter").value = params.get("occasion") || "";
    $("#styleFilter").value = params.get("style") || "";

    render();
} catch (e) {
    $("#catalogMessage").hidden = false;
    $("#catalogMessage").textContent = e.message;
}

// Refit rotated thumbnails when their card changes size.
const rotatedFitObserver = new ResizeObserver((entries) => {
    for (const entry of entries) requestAnimationFrame(() => entry.target._fitRotated?.());
});

const FIT_PROPS = ["width", "height", "max-width", "max-height", "aspect-ratio", "translate"];

// Turn each thumbnail page the same way the editor does, reshaping the
// page box to the turned shape so the paper matches the artwork.
function rotatePreviewPages(container, pages) {
    const stack = container.querySelector(".catalog-page-stack");
    const pageEls = stack ? [...stack.children] : pages.map((p) => p.element).filter(Boolean);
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

            const slotW = pageEl.offsetWidth;  // layout size, unaffected by the stack transform
            const slotH = pageEl.offsetHeight;
            if (!slotW || !slotH) return;

            // Same height as the other pages, wider to match the turned shape,
            // but never wider than the space to the right of the page's left edge.
            const area = pageEl.offsetParent || container;
            const maxW = Math.max(0, area.clientWidth - pageEl.offsetLeft);

            let h = slotH;
            let w = h * turned;
            if (maxW && w > maxW) {
                w = maxW;
                h = w / turned;
            }
            
            if (h > slotH) {
                h = slotH;
                w = h * turned;
            }

            if (getComputedStyle(pageEl).position === "static") pageEl.style.position = "relative";

            pageEl.style.setProperty("width", `${w}px`, "important");
            pageEl.style.setProperty("height", `${h}px`, "important");
            pageEl.style.setProperty("max-width", "none", "important");
            pageEl.style.setProperty("max-height", "none", "important");
            pageEl.style.setProperty("aspect-ratio", "auto", "important");
            pageEl.style.setProperty("translate", `0 ${(slotH - h) / 2}px`, "important");
            // Keep it centered in its old slot; `translate` stacks with the
            // stack's own `transform` instead of replacing it.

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

    container._fitRotated = () => fits.forEach((f) => f());
    container._fitRotated();
    rotatedFitObserver.observe(container);
}

function populateFilters() {
    const occ = [...new Set(items.flatMap((i) => i.occasions))].sort();
    const sty = [...new Set(items.flatMap((i) => i.styles))].sort();

    occ.forEach((x) => $("#occasionFilter").add(new Option(x, x)));
    sty.forEach((x) => $("#styleFilter").add(new Option(x, x)));

    $("#occasionFilter").addEventListener("change", update);
    $("#styleFilter").addEventListener("change", update);

    $("#clearFilters").addEventListener("click", () => {
        $("#occasionFilter").value = "";
        $("#styleFilter").value = "";
        update();
    });
}

function update() {
    const p = new URLSearchParams();

    if ($("#occasionFilter").value) p.set("occasion", $("#occasionFilter").value);

    if ($("#styleFilter").value) p.set("style", $("#styleFilter").value);

    history.replaceState({}, "", location.pathname + (p.size ? "?" + p : ""));

    render();
}

async function render() {
    const occasion = $("#occasionFilter").value;
    const style = $("#styleFilter").value;

    const matches = items.filter(
        (i) => (!occasion || i.occasions.includes(occasion)) && (!style || i.styles.includes(style))
    );

    $("#resultCount").textContent = `${matches.length} design${matches.length === 1 ? "" : "s"} found`;

    $("#catalogGrid").replaceChildren();

    $("#catalogMessage").hidden = matches.length > 0;

    if (!matches.length) {
        $("#catalogMessage").textContent = "No matching designs. Try clearing one or both filters.";
    }

    await Promise.all(matches.map(async (i) => {
        const catalogStart = performance.now();
        console.log(
    `ALL CATALOG PREVIEWS: ${(performance.now() - catalogStart).toFixed(0)}ms`
);
        const card = document.createElement("article");
        card.className = "catalog-card";

        const art = document.createElement("div");
        art.className = "catalog-art";

        const info = document.createElement("div");
        info.className = "catalog-info";

        const range = getPriceRange(i);

        info.innerHTML = `
            <span class="format-label">
                ${esc(i.pages.length)} page${i.pages.length === 1 ? "" : "s"}
                · ${esc(i.formats.join(", "))}
            </span>

            <h2>${esc(i.title)}</h2>

            <p>
                ${range ? `${money(range.min)}–${money(range.max)} per invitation` : "Contact us for pricing"}
            </p>

            <small class="muted">
                Invitation price varies by quantity and options.
            </small>

            <a class="button"
               href="../invitation/?id=${encodeURIComponent(i.id)}&${params.toString()}">
                View design
            </a>
        `;

        card.append(art, info);
        // Make the entire information section clickable
        const invitationUrl = `../invitation/?id=${encodeURIComponent(i.id)}&${params.toString()}`;

        info.style.cursor = "pointer";
        info.setAttribute("role", "link");
        info.setAttribute("tabindex", "0");
        info.setAttribute("aria-label", `View ${i.title}`);

        info.addEventListener("click", (e) => {
            // Let the actual button/link handle its own click
            if (e.target.closest("a, button")) return;

            location.href = invitationUrl;
        });

        info.addEventListener("keydown", (e) => {
            if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                location.href = invitationUrl;
            }
        });
        $("#catalogGrid").append(card);

        try {
            const start = performance.now();



console.log(
    `Invitation ${i.title}: ${(performance.now() - start).toFixed(0)}ms`
);

            const result = await renderInvitation({ invitation: i, target: art, size: "thumb" });

            rotatePreviewPages(art, result.pages);
            
            addPreviewControls(art, result.pages);
        } catch (e) {
            art.textContent = "Preview unavailable";
        }
    }));
}

// Add arrows and page dots to an invitation preview

function addPreviewControls(container, pages) {
    if (pages.length <= 1) return;

    const stack = container.querySelector(".catalog-page-stack");
    if (!stack) return;

    let currentPage = 0;

    // Keep the original page order
    const pageElements = [...stack.children];

    const prev = document.createElement("button");
    prev.className = "preview-arrow preview-prev";
    prev.type = "button";
    prev.innerHTML = "&#8249;";
    prev.setAttribute("aria-label", "Previous page");

    const next = document.createElement("button");
    next.className = "preview-arrow preview-next";
    next.type = "button";
    next.innerHTML = "&#8250;";
    next.setAttribute("aria-label", "Next page");

    const dots = document.createElement("div");
    dots.className = "preview-dots";

    pages.forEach((page, index) => {
        const dot = document.createElement("button");

        dot.type = "button";
        dot.className = "preview-dot";
        dot.setAttribute("aria-label", `Show page ${index + 1}`);

        dot.addEventListener("click", () => {
            showPage(index);
        });

        dots.appendChild(dot);
    });

    function showPage(index) {
        currentPage = (index + pages.length) % pages.length;

        // Rotate the stack so the selected page is first
        const rotated = [...pageElements.slice(currentPage), ...pageElements.slice(0, currentPage)];

        rotated.forEach((page, position) => {
            // Move each page into its new stack position
            page.style.setProperty("--page-index", position);
            page.style.setProperty("--page-offset", `${position * 150}px`);

            page.style.zIndex = 100 - position;

            stack.appendChild(page);
        });

        // Update dots
        [...dots.children].forEach((dot, i) => {
            dot.classList.toggle("is-active", i === currentPage);
        });
    }

    prev.addEventListener("click", () => {
        showPage(currentPage - 1);
    });

    next.addEventListener("click", () => {
        showPage(currentPage + 1);
    });

    container.append(prev, next, dots);

    showPage(0);
}

function esc(s) {
    return String(s).replace(
        /[&<>"']/g,
        (c) =>
            ({
                "&": "&amp;",
                "<": "&lt;",
                ">": "&gt;",
                '"': "&quot;",
                "'": "&#39;"
            })[c]
    );
}