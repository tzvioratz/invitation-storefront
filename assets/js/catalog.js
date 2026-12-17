import { getStoreData, getActiveInvitations } from "./data.js";
import { onCatalogUpdate } from "./csv-loader.js";
import { renderInvitation } from "./template-renderer.js";
import { getPriceRange, money } from "./pricing.js";
import { viewRotationFor, rotateView, rotatePagesToFit  } from "./rotation.js";
import { isMixable } from "./mix.js";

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

// The sheet changed after the page was drawn: show the new designs and prices.
onCatalogUpdate(async () => {
    try {
        data = await getStoreData();
        items = getActiveInvitations(data);
        fillFilterOptions();
        render();
    } catch (e) {
        console.warn("Catalog update failed:", e);
    }
});



function rotatePreviewPages(container, pages) {
    const stack = container.querySelector(".catalog-page-stack");
    const pageEls = stack ? [...stack.children] : pages.map((p) => p.element).filter(Boolean);
    rotatePagesToFit(pageEls, { observe: container });
}


// Fills the Occasion and Style dropdowns, keeping what's picked if it still exists.
function fillFilterOptions() {
    [
        ["#occasionFilter", "All occasions", [...new Set(items.flatMap((i) => i.occasions))].sort()],
        ["#styleFilter", "All styles", [...new Set(items.flatMap((i) => i.styles))].sort()]
    ].forEach(([selector, allLabel, values]) => {
        const select = $(selector);
        const current = select.value;
        select.replaceChildren(new Option(allLabel, ""), ...values.map((x) => new Option(x, x)));
        select.value = values.includes(current) ? current : "";
    });
}

function populateFilters() {
    fillFilterOptions();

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

    const jobs = matches.map(async (i) => {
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
    });
    addMixCard(matches);   // after the designs (the cards above are already in the grid)
    await Promise.all(jobs);
}

// The Mix & Match card, after the designs. Shown when at least two of the designs listed
// have both an English and a Hebrew side and share an occasion.
function addMixCard(matches) {
    const counts = new Map();
    matches.filter(isMixable).forEach((i) =>
        i.occasions.forEach((o) => counts.set(o, (counts.get(o) || 0) + 1)));

    const chosen = $("#occasionFilter").value;
    const occasion = chosen
        ? (counts.get(chosen) >= 2 ? chosen : null)
        : [...counts].filter(([, n]) => n >= 2).sort((a, b) => b[1] - a[1])[0]?.[0];
    if (!occasion) return;

    const href = `../mix/?occasion=${encodeURIComponent(occasion)}`;
    const card = document.createElement("article");
    card.className = "catalog-card mix-card";
    card.innerHTML = `
        <a class="catalog-art" href="${href}" tabindex="-1" aria-hidden="true">
            <div class="mix-art"><span>English</span><span>עברית</span><i>\u21C4</i></div>
        </a>
        <div class="catalog-info">
            <span class="format-label">Mix &amp; match</span>
            <h2>Create your own pairing</h2>
            <p>Choose the English side from one design and the Hebrew side from another.</p>
            <small class="muted">Priced as the higher of the two designs.</small>
            <a class="button" href="${href}">Mix &amp; match</a>
        </div>`;
    $("#catalogGrid").append(card);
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