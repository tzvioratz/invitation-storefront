import { getStoreData, getActiveInvitations } from "./data.js";
import { onCatalogUpdate } from "./csv-loader.js";

const $ = (s) => document.querySelector(s);

const grid = $("#occasionGrid");
const message = $("#occasionsMessage");

async function show() {
grid.replaceChildren();
message.hidden = true;
try {
    const data = await getStoreData();
    const items = getActiveInvitations(data);

    // Count how many active designs each occasion has
    const counts = new Map();
    items.forEach((item) => {
        (item.occasions || []).forEach((occ) => {
            counts.set(occ, (counts.get(occ) || 0) + 1);
        });
    });

    const occasions = [...counts.keys()].sort((a, b) => a.localeCompare(b));

    if (!occasions.length) {
        message.hidden = false;
        message.innerHTML = `No occasions yet. <a href="../catalog/">Browse all designs</a>.`;
    }

    occasions.forEach((occ, index) => {
        const count = counts.get(occ);

        const card = document.createElement("a");
        card.className = "occasion-card";
        card.href = `../catalog/?occasion=${encodeURIComponent(occ)}`;
        card.style.setProperty("--delay", `${index * 60}ms`);

        const num = document.createElement("span");
        num.className = "occasion-number";
        num.textContent = String(index + 1).padStart(2, "0");

        const name = document.createElement("h2");
        name.textContent = occ;

        const meta = document.createElement("span");
        meta.className = "occasion-count";
        meta.textContent = `${count} design${count === 1 ? "" : "s"}`;

        const arrow = document.createElement("span");
        arrow.className = "occasion-arrow";
        arrow.setAttribute("aria-hidden", "true");
        arrow.textContent = "→";

        card.append("", name, meta, arrow);
        grid.append(card);

        addIcon(card, occ, name);
    });
} catch (e) {
    message.hidden = false;
    message.textContent = e.message;
}
}

show();
onCatalogUpdate(show);

// "Bar Mitzvah" -> "bar-mitzvah"
function slug(s) {
    return s
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "");
}

// Load assets/occasions/{slug}.svg. If it exists, show it above the
// occasion name; if not, the card simply stays text-only.
function addIcon(card, occ, before) {
    // Absolute URL, so the CSS mask doesn't resolve it relative to the stylesheet
    const url = new URL(`../assets/occasions/${slug(occ)}.svg`, location.href).href;
    const probe = new Image();

    probe.onload = () => {
        const icon = document.createElement("span");
        icon.className = "occasion-icon";
        icon.setAttribute("aria-hidden", "true");
        icon.style.setProperty("--icon", `url("${url}")`);
        card.insertBefore(icon, before);
        card.classList.add("has-icon");
    };

    probe.src = url;
}
