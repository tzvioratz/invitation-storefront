// mix-page.js - the Mix & Match page: pick an English side and a Hebrew side, see them
// together, then open the pairing in the editor.

import { getStoreData, getActiveInvitations } from "./data.js";
import { onCatalogUpdate } from "./csv-loader.js";
import { renderInvitation } from "./template-renderer.js";
import { getPriceRange, money } from "./pricing.js";
import { rotatePagesToFit } from "./rotation.js";
import { isMixable, sidePage, findMix, pricier, referencePrice, customizeUrl } from "./mix.js";

const $ = (s) => document.querySelector(s);
const params = new URLSearchParams(location.search);
const SIDES = ["english", "hebrew"];

let all = [];          // every design that can be mixed
let designs = [];      // the ones for the chosen occasion
let occasion = params.get("occasion") || "";
const picked = { english: params.get("en") || "", hebrew: params.get("he") || "" };

async function load() {
    try {
        const data = await getStoreData();
        all = getActiveInvitations(data).filter(isMixable);

        // Occasions with at least two designs to mix.
        const count = (o) => all.filter((i) => i.occasions.includes(o)).length;
        const occasions = [...new Set(all.flatMap((i) => i.occasions))].filter((o) => count(o) >= 2).sort();
        if (!occasions.length) return showMessage("There are no designs to mix and match yet.");

        if (!occasions.includes(occasion)) {
            const from = all.find((i) => i.id === picked.english || i.id === picked.hebrew);
            occasion = from?.occasions.find((o) => occasions.includes(o)) || occasions[0];
        }

        const select = $("#mixOccasion");
        select.replaceChildren(...occasions.map((o) => new Option(o, o)));
        select.value = occasion;
        select.closest("label").hidden = occasions.length < 2;

        showOccasion();
    } catch (e) {
        showMessage(e.message);
    }
}

function showMessage(text) {
    $("#mixMessage").hidden = false;
    $("#mixMessage").textContent = text;
    ["#mixStage", "#mixSummary", "#mixPickers"].forEach((s) => { $(s).hidden = true; });
}

function showOccasion() {
    designs = all.filter((i) => i.occasions.includes(occasion));

    // Keep the picks that fit this occasion; otherwise start with two different designs.
    if (!designs.some((d) => d.id === picked.hebrew)) picked.hebrew = designs[0].id;
    if (!designs.some((d) => d.id === picked.english)) {
        picked.english = (designs.find((d) => d.id !== picked.hebrew) || designs[0]).id;
    }

    $("#mixMessage").hidden = true;
    ["#mixStage", "#mixSummary", "#mixPickers"].forEach((s) => { $(s).hidden = false; });

    SIDES.forEach(buildPicker);
    SIDES.forEach(showSide);
    showSummary();
}

// Draws one side of a design into target. Each call draws into a fresh box, so a slow
// earlier drawing can't land on top of a newer one.
async function drawSide(design, side, target) {
    const box = document.createElement("div");
    box.className = "mix-page-box";
    target.replaceChildren(box);
    try {
        const result = await renderInvitation({
            invitation: { title: design.title, pages: [sidePage(design, side)] },
            target: box
        });
        rotatePagesToFit(result.pages.map((p) => p.element).filter(Boolean), { observe: box });
    } catch (e) {
        console.warn(`Could not draw ${design.title} (${side}):`, e);
        box.textContent = "Preview unavailable";
    }
}

function buildPicker(side) {
    const list = $(`#picker-${side}`);
    list.replaceChildren();

    designs.forEach((design) => {
        const option = document.createElement("button");
        option.type = "button";
        option.className = "mix-option";
        option.dataset.id = design.id;
        option.setAttribute("aria-pressed", String(design.id === picked[side]));
        option.setAttribute("aria-label", `${design.title}, ${side} side`);

        const thumb = document.createElement("div");
        thumb.className = "mix-thumb";
        const name = document.createElement("span");
        name.className = "mix-option-name";
        name.textContent = design.title;

        option.append(thumb, name);
        option.addEventListener("click", () => pick(side, design.id));
        list.append(option);

        drawSide(design, side, thumb);
    });
}

function pick(side, id) {
    if (picked[side] === id) return;
    picked[side] = id;
    $(`#picker-${side}`).querySelectorAll(".mix-option").forEach((o) => {
        o.setAttribute("aria-pressed", String(o.dataset.id === id));
    });
    showSide(side);
    showSummary();
}

function showSide(side) {
    const design = designs.find((d) => d.id === picked[side]);
    $(`#name-${side}`).textContent = design.title;
    drawSide(design, side, $(`#preview-${side}`));
}

function showSummary() {
    const english = designs.find((d) => d.id === picked.english);
    const hebrew = designs.find((d) => d.id === picked.hebrew);
    const mixed = findMix(all, picked.english, picked.hebrew);
    const range = mixed && getPriceRange(mixed);

    $("#mixPrice").textContent = range
        ? `${money(range.min)}–${money(range.max)} per invitation`
        : "Contact us for pricing";

    if (english === hebrew) {
        $("#mixNote").textContent = `Both sides from ${english.title}, as designed.`;
    } else if (referencePrice(english) === referencePrice(hebrew)) {
        $("#mixNote").textContent = "Both designs are the same price.";
    } else {
        $("#mixNote").textContent = `Priced as ${pricier(english, hebrew).title}, the higher of the two.`;
    }

    $("#mixCustomize").href = customizeUrl(picked.english, picked.hebrew);

    // Keep the choices in the address, so Back and sharing a link return to them.
    const p = new URLSearchParams({ occasion, en: picked.english, he: picked.hebrew });
    history.replaceState({}, "", `${location.pathname}?${p}`);
}

$("#mixOccasion").addEventListener("change", (e) => {
    occasion = e.target.value;
    showOccasion();
});

load();
onCatalogUpdate(load);