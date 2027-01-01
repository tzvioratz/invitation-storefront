import { getStoreData } from "./data.js";
import { loadAddOnData, isAddOnAvailableForInvitation } from "./addons-data.js";
import { renderInvitation, updateRenderedWording, ensureGoogleFont, centerAnchoredText, loadSvgFonts } from "./template-renderer.js";
import { sanitizeFieldStyles, setFieldStyle, getHiddenFieldGroups } from "./field-discovery.js";
import { sanitizeExtraLines, sanitizeRemovedFields,  addLineTo, removeLineFrom, hideTemplateLine, restoreTemplateLine } from "./line-manager.js";
import { $, el, esc, debounce, svgOf, lineButton, highlightField } from "./dom.js";
import { createAdvancedControls } from "./field-advanced.js";
import { getLineHost, createExtraLine, removeExtraLine, copyLineStyle, splitAtWords } from "./line-manager.js";
import { CONFIG } from "./config.js";
import { mountMonogramPanel } from "./monogram-panel.js";
import { createFieldControl, createPageSections, renderFieldsWithHiddenGroups, renderRemovedLines } from "./field-control.js";
import { applyFontMap , createFontPanel, ensureFontLoaded, chosenFont, collectFontGroups, fontKey } from "./font-picker.js";
import { setupZoomPreview, syncZoomPreview } from "./zoom-preview.js";
import { calculateEstimate, calculateAddOnTotal, getQuantityOptions, money, papersFor, paperAfterFormatChange, addOnColorOptions, addOnColorOption, addOnColorFees } from "./pricing.js";
import { fontSizeControl, fontSpacingControl, fontRoomControl } from "./font-size-scale.js";
import { parseMonogram, loadMonogramSrc, getReadKey, renderMonogram, serializeMonogram, monogramOverflowIn, fitMonogram } from "./monogram.js";
import { watchSafeArea } from "./safe-area.js";
import { makeRoomForMonogram, shrinkAllToFit, monogramSizes, matchMonogramSizes } from "./fit-design.js";
import { rotateView, viewRotationFor } from "./rotation.js";
import { resolvedPalette, activePalette, syncPalette, paletteFromStyles, buildPaletteControls, buildFreeColorControls, isNameField } from "./color-palette.js";
import { ART_KEY, TEXT_KEY, MONO_KEY } from "./artwork-color.js";
import { mountEventPicker } from "./event-autofill.js";
import { restoreControls } from "./draft-store.js";
import { mixInvitation } from "./mix.js";
import { mountRsvpPanel } from "./print-rsvp.js";
import { SLUG_FIELD } from "./rsvp.js";


// Shown at the top of every invoice. Fill these in.
const BUSINESS = {
    name: "Simchatations",
    email: "help@simchatations.com",       // e.g. "orders@yourdomain.com"
    phone: "224-212-0860",       // e.g. "(555) 555-5555"
    address: ""      // e.g. "123 Main Street\nLakewood, NJ 08701"
};

// Template pages are always drawn 400 x 600 CSS px (see editor.css).
const ART_W = 400, ART_H = 600, PX_PER_IN = 96, MAX_SHEETS = 120;

const ORDER_COLUMNS = [
    "Reference", "Created", "Invitation ID", "Invitation", "Customer", "Email", "Phone",
    "Quantity", "Format", "Paper", "Font", "Color", "Design", "Wording JSON", "Notes",
    "Estimated Order Total", "Base Charge", "Unit Price", "Format Adjustment",
    "Paper Adjustment", "Customization Fee", "Intermediate Premium", "Adjusted Unit Price",
    "Effective Price Per Invitation", "Add-ons JSON", "Add-on Total", "customFields",
    "Add-ons JSON",	"Add-on Total",	"customFields", "Field Styles JSON", "DesignBaseFees", 
    "Extra Lines JSON", "Removed Fields JSON", "Monogram JSON","Font Map JSON", "Mix JSON", "RSVP JSON"
];

const SHEET_SIZES = {
    Letter: [8.5, 11], Legal: [8.5, 14], Tabloid: [11, 17],
    A4: [8.27, 11.69], A3: [11.69, 16.54]
};

const OPTION_GROUPS = [
    ["format", "Card format", "formats"],
    ["paper", "Paper", "papers"],
    ["design", "Design option", "designOptions"]
];

const SETTINGS_KEY = "invitationStudio.printSettings.v1";
const SAVED_INPUTS = ["sheetSize", "sheetOrientation", "sheetW", "sheetH", "sheetMargin",
    "cardGap", "cardFit", "printMode", "extraCopies", "upMode"];
const SAVED_CHECKS = ["cropMarks", "sheetLabels"];

let store = null;          // invitation catalog
let addOnCatalog = null;   // { addOns, designs } or null
let orders = [];
let order = null;
let monogram = null;
let monogramPanel = null;
let fontPanel = null;
let fontSlot = null;
let invitation = null;
let selection = {};
let sources = [];          // invitation first, then each add-on
let pieces = [];           // every page of every source
let activePiece = 0;
let activeSourceId = null;
let activeFieldId = null;
let fitUndo = null;           // the monogram fixes' Undo: { src?, styles?, after?, placements: [{ mono, page, placement }], text }
const printState = new Map(); // piece key -> { include, copies }
let printOrder = [];          // piece keys in the order they print
const overrides = new Map();  // piece key -> { element, name } for imported SVGs
// The color panel (color-palette.js) expects the editor's shape. This points it at the loaded order.
const colorState = {
    get selection() { return selection; },
    get rendered() { return sources[0]?.rendered; },
    get fieldStyles() { return sources[0]?.styles || {}; },
    get removedFields() { return sources[0]?.removedFields || []; },
    palette: [],
    setAsideColors: {}
};

// The same color state for an add-on, so its Colors panel, line swatches and Text style work
// exactly like the invitation's. Its own color option (AddOns tab: colorOptions) plays the part of
// the invitation's design option ("Black + One Color" etc.).
function makeColorState(src) {
    return {
        get selection() { return { design: src.colorOption || "" }; },
        get rendered() { return src.rendered; },
        get fieldStyles() { return src.styles || (src.styles = {}); },
        get removedFields() { return src.removedFields || []; },
        palette: [],
        setAsideColors: {}
    };
}

function colorsOf(src) {
    if (!src || src.type === "invitation") return colorState;
    return (src.colors ||= makeColorState(src));
}



// ------------------------------------------------------------
// Helpers
// ------------------------------------------------------------



function num(selector, fallback, min = 0) {
    const v = parseFloat($(selector).value);
    return Number.isFinite(v) && v >= min ? v : fallback;
}

function safeJSON(value, fallback) {
    if (!value) return { value: fallback, error: null };
    try { return { value: JSON.parse(value), error: null }; }
    catch (e) { return { value: fallback, error: e.message }; }
}
function sanitizeFontMap(v) {
    if (!v || typeof v !== "object" || Array.isArray(v)) return {};
    return Object.fromEntries(
        Object.entries(v)
            .filter(([k, f]) => k && typeof f === "string" && f.trim())
            .map(([k, f]) => [k, f.trim()])
    );
}
function parseTSV(text) {
    const rows = [];
    let row = [], cell = "", quoted = false;
    text = text.replace(/^\uFEFF/, "");

    for (let i = 0; i < text.length; i++) {
        const c = text[i], n = text[i + 1];
        if (quoted) {
            if (c === '"' && n === '"') { cell += '"'; i++; }
            else if (c === '"') quoted = false;
            else cell += c;
        } else if (c === '"' && cell === "") quoted = true;
        else if (c === "\t") { row.push(cell); cell = ""; }
        else if (c === "\n") { row.push(cell.replace(/\r$/, "")); rows.push(row); row = []; cell = ""; }
        else cell += c;
    }
    if (cell.length || row.length) { row.push(cell.replace(/\r$/, "")); rows.push(row); }

    return rows.filter(r => r.some(v => v.trim() !== ""));
}

function parseOrders(text) {
    const rows = parseTSV(text);
    if (!rows.length) throw new Error("Nothing to load. Paste a row from the Orders sheet.");

    let headers = ORDER_COLUMNS;
    if (/^reference$/i.test(rows[0][0].trim())) {
        headers = rows.shift().map(h => h.trim());
        if (!rows.length) throw new Error("Only the header row was pasted. Include an order row too.");
    }

    return rowsToOrders(headers, rows);
}

// headers: the sheet's header row; rows: arrays of cells in the same order.
function rowsToOrders(headers, rows) {
    headers = headers.map(h => String(h).trim());
    return rows.map(r => {
        const cells = headers.map((h, i) => String(r[i] ?? "").trim());
        const raw = Object.fromEntries(headers.map((h, i) => [h, cells[i]]));
        const o = normalizeOrder(raw);
        o.header = headers;   // to rebuild the full row in the sheet's own column order
        o.cells = cells;
        return o;
    });
}

function normalizeOrder(raw) {
    const warnings = [];
    const unreadable = new Set();   // columns that must never be overwritten from this page
    const read = (column, fallback) => {
        const r = safeJSON(raw[column], fallback);
        if (r.error) {
            warnings.push(column + " could not be read (" + r.error + ").");
            unreadable.add(column);
        }
        return r;
    };

    const wording = read("Wording JSON", {});
    const addOns = read("Add-ons JSON", []);
    const styles = read("Field Styles JSON", {});
    const extra = read("Extra Lines JSON", []);
    const removed = read("Removed Fields JSON", []);
    const mono = read("Monogram JSON", null);
    const fontMap = read("Font Map JSON", {});
    const mix = read("Mix JSON", null);

    return {
        raw,
        warnings,
        unreadable,
        reference: raw["Reference"],
        invitationId: raw["Invitation ID"],
        quantity: Math.round(Number(String(raw["Quantity"]).replace(/[^\d.]/g, ""))) || 0,
        selection: {
            format: raw["Format"], paper: raw["Paper"], font: raw["Font"],
            color: raw["Color"], design: raw["Design"]
        },
        wording: wording.value && typeof wording.value === "object" && !Array.isArray(wording.value)
            ? wording.value : {},
        fieldStyles: sanitizeFieldStyles(styles.value),
        extraLines: sanitizeExtraLines(extra.value),
        removedFields: sanitizeRemovedFields(removed.value),
        monogram: parseMonogram(mono.value),
        fontMap: sanitizeFontMap(fontMap.value),
        mix: mix.value && typeof mix.value === "object" && mix.value.english && mix.value.hebrew
        ? { english: String(mix.value.english), hebrew: String(mix.value.hebrew) } : null,
        addOns: Array.isArray(addOns.value) ? addOns.value : []
        
    };
}

// ------------------------------------------------------------
// Loading an order
// ------------------------------------------------------------
// Applies the customer's font choices to a source's rendered pages.
// Pages are detached, so borrow an offscreen host so computed fonts can be read.
async function applyOrderFonts(src) {
    const map = src.fontMap || {};
    if (!src.rendered ) return;
    // Nothing chosen and nothing applied yet: leave the template fonts alone.
    if (!Object.keys(map).length && !src.fontsApplied) return;
    src.fontsApplied = true;

    const pages = src.rendered.pages.map(p => p.element);
    const host = document.createElement("div");
    host.style.cssText = "position:absolute;left:-99999px;top:0;width:400px;height:600px;visibility:hidden";
    document.body.append(host);
    pages.forEach(e => host.append(e));

    try {
        await applyFontMap(
            pages.map(e => svgOf(e)).filter(Boolean),
            map,
            (node) => {
                const id = node.closest("[data-field]")?.dataset.field;
                return !!(id && src.styles?.[id]?.fontFamily);   // line keeps its own font
            }
        );
    } finally {
        pages.forEach(e => e.remove());
        host.remove();
    }
}

async function renderSource(src) {
    if (src.type === "addon") {
        src.design = src.designs.find(d => d.id === src.designId) || null;
    }

    const pages = src.type === "invitation" ? invitation.pages : (src.design?.pages || []);

    // Load any fonts the customer picked (local files or Google), or they'll print in a fallback font.
    const families = new Set(
        Object.values(src.styles || {}).map(s => s.fontFamily).filter(Boolean)
    );
    await Promise.all([...families].map(f =>
        ensureFontLoaded(f).catch(e => console.warn("Could not load font:", f, e))
    ));

    src.rendered = await renderInvitation({
        invitation: { pages },
        target: document.createElement("div"),
        wording: src.wording,
        styles: src.styles || {},
        extraLines: src.extraLines || [], 
        removedFields: src.removedFields || [], 
        options: src.type === "invitation" ? selection : {}
    });
        await applyOrderFonts(src);
}

async function loadOrder(o) {
    const status = $("#loadStatus");
    status.textContent = "Loading…";

    invitation = store.invitations.find(i => i.id === o.invitationId);
    if (!invitation) {
        status.textContent = `Invitation "${o.invitationId}" was not found in the catalog.`;
        return;
    }

        // Mix & Match: the saved design with its English and Hebrew pages swapped in.
    if (o.mix) {
        const byId = (x) => store.invitations.find((i) => i.id === x);
        const mixed = mixInvitation(byId(o.mix.english), byId(o.mix.hebrew), invitation);
        if (!mixed) {
            status.textContent = `This Mix & Match uses "${o.mix.english}" and "${o.mix.hebrew}", ` +
                "but one of them, or its English/Hebrew page, is no longer in the catalog.";
            return;
        }
        invitation = mixed;
    }
    
    order = o;
    selection = { ...o.selection };
    OPTION_GROUPS.forEach(([key, , listKey]) => {
        if (!selection[key]) selection[key] = invitation[listKey]?.[0] || "";
    });

    sources = [{
        id: "inv", type: "invitation", title: invitation.title,
        quantity: o.quantity, wording: { ...o.wording },     
        styles: { ...o.fieldStyles },extraLines: [...o.extraLines],
        removedFields: [...o.removedFields], rendered: null, fontMap: { ...o.fontMap }, rendered: null
    }];

    o.addOns.forEach((a, index) => {
        const definition = addOnCatalog?.addOns.find(x => x.id === a.addOnId);
        const designs = addOnCatalog?.designs.filter(d => d.addOnId === a.addOnId) || [];
        const wording = { ...(a.wording || {}) };

        sources.push({
            id: "addon:" + index, type: "addon",
            original: a,
            title: a.title || definition?.title || a.addOnId,
            designs, designId: a.designId,
            quantity: Number(a.quantity) || 0,
            quantityTouched: true,   // the order's quantity: never changed automatically
            order: index,            // its place in Add-ons JSON, kept if it's set to No and back
            wordingByDesign: { [a.designId]: wording },
            wording,
            customInfo: { ...(a.customInfo || {}) },
            customFields: Array.isArray(definition?.customFields) ? definition.customFields : [],
            styles: sanitizeFieldStyles(a.fieldStyles),
            extraLines: sanitizeExtraLines(a.extraLines),
            removedFields: sanitizeRemovedFields(a.removedFields),
            fontMap: sanitizeFontMap(a.fontMap),
            // Its color option as ordered (kept even if the catalog no longer offers it), else the default.
            colorOption: typeof a.colorOption === "string" && a.colorOption ? a.colorOption : addOnColorOption(definition, ""),
            monogram: null,          // this add-on's own monogram (pages numbered from its first page)
            monogramFailed: false,   // couldn't load it: keep the saved one untouched
            rendered: null
        });
    });

    printState.clear();
    printOrder = [];
    fitUndo = null;   // the monogram fixes' Undo belongs to the order it was made on
    overrides.clear();
    activePiece = 0;
    activeSourceId = null;
    activeFieldId = null;

    await Promise.all(sources.map(renderSource));
        // The customer's palette, read back from the order's saved colors.
    colorState.palette = paletteFromStyles(colorState);
    colorState.setAsideColors = {};
    delete colorState.pickedColor;
    sources.slice(1).forEach(initAddOnColors);
    
        monogram = o.monogram ? { ...o.monogram } : null;
    if (monogram) {
        try {
            monogram.src = await loadMonogramSrc(monogram, { scriptUrl: CONFIG.backendUrl, key: getReadKey() });
        } catch (e) {
            if (/authoris/i.test(e.message)) { try { localStorage.removeItem("monogramKey"); } catch { /* ignore */ } }
            o.warnings = [...o.warnings, "Monogram could not be loaded (" + e.message + ")."];
            o.unreadable.add("Monogram JSON");   // keep the sheet's monogram when saving
            monogram = null;
        }
    }

    // Add-ons can carry their own monogram (same file, their own placements).
    for (const src of sources.slice(1)) {
        const m = parseMonogram(src.original.monogram);
        if (!m) continue;
        try {
            m.src = await loadMonogramSrc(m, { scriptUrl: CONFIG.backendUrl, key: getReadKey() });
            src.monogram = m;
        } catch (e) {
            if (/authoris/i.test(e.message)) { try { localStorage.removeItem("monogramKey"); } catch { /* ignore */ } }
            o.warnings = [...o.warnings, `${src.title}: monogram could not be loaded (${e.message}).`];
            src.monogramFailed = true;   // saving keeps the sheet's value for it
        }
    }
    $("#monogramSection").hidden = !monogram && !sources.some(s => s.monogram);

    $("#orderBody").hidden = false;
    setSaveStatus(o.reference ? "" : "This row has no Reference, so it can be copied but not saved to the sheet.");
    $("#saveRow").disabled = !o.reference;
    buildSummary();
    setupInvoice();
    buildOptionControls();
    buildFieldControls();
    applyCardSizeFromFormat();
    refreshPieces();
    fontPanel?.sync(true);
        // A new order: clear the date & times picker and show the lines this order can fill.
    restoreControls(pickerSlot, {}, { clear: true });
    eventPicker.refresh();

    status.textContent = o.warnings.length
        ? "Loaded " + o.reference + ". " + o.warnings.join(" ")
        : "Loaded " + o.reference + ".";
    rsvpPanel.onOrderLoaded();
    markSaved();   // the order as loaded is the starting point for "unsaved changes"
}

// ------------------------------------------------------------
// Left column: summary, options, wording
// ------------------------------------------------------------

function buildSummary() {
    const r = order.raw;
    const rows = [
        ["Reference", r["Reference"]], ["Created", r["Created"]],
        ["Customer", r["Customer"]], ["Email", r["Email"]], ["Phone", r["Phone"]],
        ["Invitation", r["Invitation"]], ["Quantity", r["Quantity"]],
        ["Estimate", r["Estimated Order Total"]], ["Add-on total", r["Add-on Total"]],
        ["Notes", r["Notes"]]
    ];

    const dl = $("#orderSummary");
    dl.replaceChildren();
    rows.filter(([, v]) => v).forEach(([k, v]) => {
        dl.append(el("dt", "", k), el("dd", "", v));
    });

    const qty = $("#orderQuantity");
    qty.value = sources[0].quantity;
    qty.oninput = () => {
        sources[0].quantity = Math.max(0, Math.round(Number(qty.value)) || 0);
        updateCurrentPrice();
        buildPrintList();
        renderSheets();
    };
    updateCurrentPrice();
}

// One place that prices the order as it is right now.
function computeCurrentPricing() {
    const items = [];
    const qty = sources[0].quantity;
    const invTotal = calculateEstimate(invitation, selection, qty);
    const designFee = qty > 0 ? Number(invitation.designBaseFees?.[selection.design] || 0) : 0;
    const cards = invTotal - designFee;
    const options = [selection.format, selection.paper, selection.design].filter(Boolean).join(" · ");

    items.push({ title: invitation.title, detail: options, qty, unit: qty ? cards / qty : 0, amount: cards });
    if (designFee > 0) {
        items.push({ title: "Design fee", detail: selection.design, qty: 1, unit: designFee, amount: designFee });
    }

    let total = invTotal;
    sources.slice(1).forEach(src => {
        const definition = addOnCatalog?.addOns.find(a => a.id === src.original.addOnId);
        if (!definition) {
            items.push({ title: src.title, detail: "not in catalog", qty: src.quantity, unit: null, amount: null, missing: true });
            return;
        }
        const t = calculateAddOnTotal(definition, src.design, src.quantity, src.colorOption);
        total += t;
        items.push({
            title: src.title, detail: [src.design?.title, src.colorOption].filter(Boolean).join(" · "),
            qty: src.quantity, unit: src.quantity ? t / src.quantity : 0, amount: t
        });
    });

    return { items, total, missing: items.some(i => i.missing) };
}

// Recalculates the order with the current options and quantities.
function updateCurrentPrice() {
    if (!invitation || !sources.length) return;

    let box = $("#currentPrice");
    if (!box) {
        box = el("div", "current-price");
        box.id = "currentPrice";
        $("#orderSummary").after(box);
    }
    box.replaceChildren();
    box.append(el("h3", "current-price-title", "Current price"));

    const { items, total } = computeCurrentPricing();
    const dl = el("dl", "order-summary");
    const row = (label, amount) => dl.append(el("dt", "", label), el("dd", "", amount == null ? "—" : money(amount)));

    items.forEach(i => row(
        i.title === "Design fee" ? `Design fee (${i.detail})`
            : `${i.title} × ${i.qty}` + (i.detail && i !== items[0] ? ` · ${i.detail}` : "") + (i.missing ? " (not in catalog)" : ""),
        i.amount
    ));

    row("Total", total);
    dl.lastElementChild.classList.add("current-price-total");
    dl.lastElementChild.previousElementSibling.classList.add("current-price-total");

    const savedRaw = order?.raw?.["Estimated Order Total"];
    const saved = Number(String(savedRaw ?? "").replace(/[^\d.-]/g, ""));
    if (savedRaw && Number.isFinite(saved)) {
        const diff = total - saved;
        const same = Math.abs(diff) < 0.005;
        dl.append(el("dt", "", "Change"), el("dd", same ? "" : "current-price-changed",
            same ? "Same as the saved estimate"
                 : `${diff > 0 ? "+" : "−"}${money(Math.abs(diff))} vs. saved estimate (${money(saved)})`));
    }

    box.append(dl);

    const qty = sources[0].quantity;
    if (qty > 0 && !getQuantityOptions(invitation).includes(qty)) {
        box.append(el("p", "current-price-note",
            `${qty} is not one of the catalog quantities, so the price uses the regular per-card rate.`));
    }
}

// ------------------------------------------------------------
// Invoice (PDF via the browser's "Save as PDF")
// ------------------------------------------------------------

let invoiceBound = false;

function todayISO() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function invoiceNumber() {
    return $("#invNumber").value.trim() || order?.reference || "Invoice";
}

function invoiceTotals() {
    const pricing = computeCurrentPricing();
    const shipping = Math.max(0, Number($("#invShipping").value) || 0);
    const discount = Math.max(0, Number($("#invDiscount").value) || 0);
    return { ...pricing, shipping, discount, due: Math.max(0, pricing.total + shipping - discount) };
}

// Call after an order loads: fills in defaults and wires up the buttons once.
function setupInvoice() {
    $("#invNumber").value = order.reference || "";
    $("#invDate").value = todayISO();
    $("#invShipping").value = "0";
    $("#invDiscount").value = "0";
    $("#invNote").value = "Thank you for your order!";
    $("#invStatus").textContent = "";

    if (invoiceBound) return;
    invoiceBound = true;
    $("#invPdf").addEventListener("click", downloadInvoicePdf);
    $("#invEmail").addEventListener("click", emailCustomer);
}

function buildInvoiceHtml() {
    const r = order.raw;
    const t = invoiceTotals();
    const number = invoiceNumber();
    const dateValue = $("#invDate").value || todayISO();
    const date = new Date(dateValue + "T00:00").toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" });
    const note = $("#invNote").value.trim();
    const lines = (s) => esc(s).replace(/\n/g, "<br>");

    const rows = t.items.map(i => `
        <tr>
          <td><strong>${esc(i.title)}</strong>${i.detail ? `<div class="detail">${esc(i.detail)}</div>` : ""}</td>
          <td class="num">${esc(i.qty)}</td>
          <td class="num">${i.unit == null ? "—" : money(i.unit)}</td>
          <td class="num">${i.amount == null ? "—" : money(i.amount)}</td>
        </tr>`).join("");

    const extra = [
        t.shipping ? `<tr><td>Shipping / delivery</td><td class="num">${money(t.shipping)}</td></tr>` : "",
        t.discount ? `<tr><td>Discount</td><td class="num">−${money(t.discount)}</td></tr>` : ""
    ].join("");

    return `<!doctype html>
<html><head><meta charset="utf-8">
<title>Invoice ${esc(number)}</title>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@500&family=DM+Sans:wght@400;600;700&display=swap">
<style>
  @page { size: letter; margin: 0.6in; }
  * { box-sizing: border-box; }
  body { margin: 0; color: #243142; font: 11pt/1.5 "DM Sans", Arial, sans-serif; }
  .head { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #b49a68; padding-bottom: 16px; margin-bottom: 24px; }
  .brand { font: 500 26pt/1.1 "Cormorant Garamond", Georgia, serif; color: #182638; }
  .contact { font-size: 9pt; color: #66707a; margin-top: 6px; }
  .title { text-align: right; }
  .title h1 { margin: 0; font: 700 11pt "DM Sans", sans-serif; letter-spacing: .2em; color: #b49a68; }
  .title div { font-size: 10pt; margin-top: 4px; }
  .billto { margin-bottom: 24px; }
  .label { font-size: 8pt; font-weight: 700; letter-spacing: .15em; color: #8a795f; text-transform: uppercase; margin-bottom: 4px; }
  table { width: 100%; border-collapse: collapse; }
  th { text-align: left; font-size: 8pt; letter-spacing: .12em; text-transform: uppercase; color: #8a795f; border-bottom: 1px solid #e5dfd4; padding: 8px 6px; }
  td { padding: 10px 6px; border-bottom: 1px solid #efeae0; vertical-align: top; }
  .num { text-align: right; white-space: nowrap; }
  .detail { font-size: 9pt; color: #66707a; }
  .totals { width: 280px; margin: 18px 0 0 auto; }
  .totals td { border: 0; padding: 4px 6px; }
  .totals .due td { border-top: 2px solid #182638; font-weight: 700; font-size: 13pt; color: #182638; padding-top: 10px; }
  .note { margin-top: 32px; padding: 14px 16px; background: #f7f4ee; border-radius: 6px; font-size: 10pt; }
  .foot { margin-top: 28px; font-size: 8.5pt; color: #8a8f94; text-align: center; }
</style></head>
<body>
  <div class="head">
    <div>
      <div class="brand">${esc(BUSINESS.name)}</div>
      <div class="contact">${[BUSINESS.address && lines(BUSINESS.address), esc(BUSINESS.phone), esc(BUSINESS.email)].filter(Boolean).join("<br>")}</div>
    </div>
    <div class="title">
      <h1>INVOICE</h1>
      <div><strong>No.</strong> ${esc(number)}</div>
      <div><strong>Date</strong> ${esc(date)}</div>
    </div>
  </div>

  <div class="billto">
    <div class="label">Bill to</div>
    <div><strong>${esc(r["Customer"] || "")}</strong></div>
    ${r["Email"] ? `<div>${esc(r["Email"])}</div>` : ""}
    ${r["Phone"] ? `<div>${esc(r["Phone"])}</div>` : ""}
  </div>

  <table>
    <thead><tr><th>Item</th><th class="num">Qty</th><th class="num">Unit price</th><th class="num">Amount</th></tr></thead>
    <tbody>${rows}</tbody>
  </table>

  <table class="totals">
    <tr><td>Subtotal</td><td class="num">${money(t.total)}</td></tr>
    ${extra}
    <tr class="due"><td>Total due</td><td class="num">${money(t.due)}</td></tr>
  </table>

  ${note ? `<div class="note">${lines(note)}</div>` : ""}
  <div class="foot">${esc(BUSINESS.name)}${order.reference ? " · Order " + esc(order.reference) : ""}</div>
</body></html>`;
}

function downloadInvoicePdf() {
    if (!order || !invitation) return;
    const t = invoiceTotals();

    if (!sources[0].quantity) {
        alert("Set the invitation quantity before making an invoice.");
        return;
    }
    if (t.missing && !confirm("Some add-ons were not found in the catalog and have no price. Make the invoice anyway?")) {
        return;
    }

    // Render the invoice in a hidden frame and open the print dialog on it.
    const frame = document.createElement("iframe");
    frame.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden";
    frame.srcdoc = buildInvoiceHtml();

    // Chrome names the PDF after the page title.
    const oldTitle = document.title;
    const cleanup = () => { document.title = oldTitle; frame.remove(); };

    frame.onload = () => {
        const win = frame.contentWindow;
        win.document.fonts.ready.then(() => {
            document.title = "Invoice " + invoiceNumber();
            win.onafterprint = () => setTimeout(cleanup, 500);
            win.focus();
            win.print();
            setTimeout(cleanup, 120000); // fallback if afterprint never fires
        });
    };
    document.body.append(frame);

    $("#invStatus").textContent = 'In the print window, choose "Save as PDF" as the destination.';
}

function emailCustomer() {
    if (!order) return;
    const r = order.raw;
    const email = (r["Email"] || "").trim();
    if (!email) {
        alert("This order has no customer email.");
        return;
    }

    const t = invoiceTotals();
    const firstName = (r["Customer"] || "").trim().split(/\s+/)[0] || "";
    const subject = `Invoice ${invoiceNumber()} — ${invitation.title}`;
    const body =
`Hi ${firstName},

Attached is the invoice for your ${invitation.title} order (${invoiceNumber()}).
Total due: ${money(t.due)}

Please let us know if you have any questions.

Thank you,
${BUSINESS.name}`;

    location.href = `mailto:${encodeURIComponent(email)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    $("#invStatus").textContent = "Remember to attach the invoice PDF you saved.";
}

function buildOptionControls() {
    const container = $("#optionControls");
    container.replaceChildren();

    OPTION_GROUPS.forEach(([key, label, listKey]) => {
                // Papers depend on the chosen format (formatPapers column).
        const values = key === "paper"
            ? [...papersFor(invitation, selection.format)]
            : [...(invitation[listKey] || [])];
        
        const missing = selection[key] && !values.includes(selection[key]);
        if (missing) values.unshift(selection[key]);
        if (!values.length) return;

        const wrap = el("label", "");
        wrap.append(label);

        const select = document.createElement("select");
        values.forEach(v => {
            const text = missing && v === selection[key] ? `${v} (not in catalog)` : v;
            select.add(new Option(text, v));
        });
        select.value = selection[key];

        select.addEventListener("change", async () => {
            selection[key] = select.value;
            if (key === "format") {
                // Switch to a paper this format offers, and show only its papers.
                selection.paper = paperAfterFormatChange(invitation, selection.format, selection.paper);
                applyCardSizeFromFormat();
            }
            if (key === "design") syncPalette(colorState);   // fit the colors to the new option
            if (key === "format" || key === "design") buildOptionControls();
            updateCurrentPrice();
            await renderSource(sources[0]);
            if (key === "design") fillSourceBlock(sources[0]);   // line swatches for the new option
            refreshPieces();
        });        wrap.append(select);
        container.append(wrap);
    });
    
        // Colors: the same panel customers use.
    if (sources[0]?.rendered) {
        const onColorChange = (final) => redrawFromFonts(final);
        const palette = resolvedPalette(colorState);
        if (palette?.length) container.append(buildPaletteControls(colorState, onColorChange));
        else if (palette === null) container.append(buildFreeColorControls(colorState, onColorChange));
    }
    if (fontSlot) container.append(fontSlot);
}

function buildFieldControls() {
    // The invitation's wording. Add-ons have their own section (buildAddOnControls).
    const root = $("#fieldControls");
    root.replaceChildren();

    const inv = sources[0];
    inv.block = el("div", "source-block");
    inv.block.classList.add("is-open");
    root.append(inv.block);
    fillSourceBlock(inv);

    buildAddOnControls();
}

// ------------------------------------------------------------
// Add-ons: one card per add-on, the same as the editor (addons-panel.js).
// Yes puts it on the order, No takes it off (both saved with "Save changes to sheet").
// Only add-ons set to Yes are in `sources`, so pricing, pages, printing and saving
// (Add-ons JSON) work on them exactly as before.
// ------------------------------------------------------------

const VISIBLE_DESIGNS = 3;    // designs shown before the "+N more" tile, as in the editor
let addOnCards = [];          // { src, definition, enabled, note, ... } in the order shown
let newAddOnCount = 0;
let newAddOnOrder = 0;

// The quantities the catalog offers for an add-on.
function addOnQuantities(a) {
    const min = Number(a?.quantityMinimum), max = Number(a?.quantityMaximum);
    const step = Math.max(1, Number(a?.quantityStep) || 1);
    if (!(min > 0) || !(max >= min)) return [];
    const out = [];
    for (let q = min; q <= max; q += step) out.push(q);
    return out;
}

// The add-on's quantity closest to the invitation's, within what it offers.
function addOnQuantity(a, qty) {
    const options = addOnQuantities(a);
    if (!options.length) return qty || 0;
    return options.includes(qty) ? qty : options.reduce((b, q) => (Math.abs(q - qty) < Math.abs(b - qty) ? q : b));
}

// Add-ons the catalog offers for this invitation.
function offeredAddOns() {
    if (!addOnCatalog || !invitation) return [];
    return (addOnCatalog.addOns || []).filter(a => {
        if (a.active === false) return false;
        if (!(addOnCatalog.designs || []).some(d => d.addOnId === a.id)) return false;
        try { return isAddOnAvailableForInvitation(a, invitation) !== false; } catch { return true; }
    });
}

// An add-on that isn't on the order yet, in the same shape as one from the order's Add-ons JSON.
function newAddOnSource(definition) {
    const designs = (addOnCatalog?.designs || []).filter(d => d.addOnId === definition.id);
    const design = designs.find(d => d.active !== false) || designs[0];
    const designId = design?.id || "";
    const wording = {};
    return {
        id: "addon:new" + (++newAddOnCount), type: "addon",
        original: { addOnId: definition.id, title: definition.title, designId, quantity: 0, wording, customInfo: {} },
        title: definition.title || definition.id,
        designs, designId,
        design: design || null,
        quantity: addOnQuantity(definition, sources[0]?.quantity || 0),
        quantityTouched: false,   // until set by hand, follows the invitation's quantity when turned on
        wordingByDesign: { [designId]: wording },
        wording,
        customInfo: {},
        customFields: Array.isArray(definition.customFields) ? definition.customFields : [],
        styles: {},
        extraLines: [],
        removedFields: [],
        fontMap: {},
        colorOption: addOnColorOption(definition, ""),
        monogram: null,
        monogramFailed: false,
        rendered: null,
        order: Infinity           // where it goes in Add-ons JSON (set when turned on)
    };
}

function buildAddOnControls() {
    const box = $("#addOnControls");
    box.replaceChildren();
    addOnCards = [];
    if (!order) return;

    const onOrder = sources.filter(s => s.type === "addon");
    const offered = offeredAddOns();
    const used = new Set();

    // Every add-on offered for this invitation, in catalog order. The ones on the order are Yes.
    offered.forEach(definition => {
        const src = onOrder.find(s => !used.has(s) && s.original.addOnId === definition.id);
        if (src) used.add(src);
        addOnCards.push({ src: src || newAddOnSource(definition), definition, enabled: !!src });
    });

    // Add-ons on the order that the catalog doesn't offer here (or that appear twice): still shown.
    onOrder.filter(s => !used.has(s)).forEach(src => {
        const definition = addOnCatalog?.addOns.find(a => a.id === src.original.addOnId) || null;
        const note = !definition
            ? (addOnCatalog ? "Not in the add-on catalog. It stays on the order as saved unless you set it to No." : "")
            : offered.includes(definition)
                ? "This add-on is on the order more than once."
                : "Not offered for this invitation in the catalog, but it's on this order.";
        addOnCards.push({ src, definition, enabled: true, note });
    });

    if (!addOnCatalog) {
        box.append(el("p", "muted", "The add-on catalog couldn't be loaded, so only the add-ons already on this order are shown, without designs or prices."));
    } else if (!addOnCards.length) {
        box.append(el("p", "muted", "No add-ons are offered for this invitation."));
    }

    addOnCards.forEach(card => {
        box.append(buildAddOnCard(card));
        if (card.enabled) {
            fillSourceBlock(card.src);
            buildAddOnColors(card.src);
            card.showDesigns();
        }
    });
}

function buildAddOnCard(card) {
    const { src, definition } = card;
    const wrapper = el("div", "addon-card");

    // Heading
    const heading = el("div", "addon-heading");
    heading.append(el("strong", "", definition?.title || src.title));
    if (definition?.description) heading.append(el("p", "muted", definition.description));
    if (card.note) heading.append(el("p", "field-help", card.note));

    // Yes / No
    const toggle = el("div", "addon-yes-no");
    toggle.setAttribute("role", "group");
    toggle.setAttribute("aria-label", `Include ${definition?.title || src.title}?`);
    const choice = (text, on) => {
        const b = el("button", "addon-choice-button", text);
        b.type = "button";
        b.addEventListener("click", () => setAddOnEnabled(card, on));
        return b;
    };
    const yes = choice("Yes", true);
    const no = choice("No", false);
    toggle.append(yes, no);

    const configuration = el("div", "addon-configuration");
    card.configuration = configuration;
    card.showState = () => {
        yes.classList.toggle("active", card.enabled);
        no.classList.toggle("active", !card.enabled);
        yes.setAttribute("aria-pressed", String(card.enabled));
        no.setAttribute("aria-pressed", String(!card.enabled));
        configuration.hidden = !card.enabled;
    };

    // ---- Quantity: the catalog quantities with prices, plus "Other amount…" for any number.
    const quantities = definition ? addOnQuantities(definition) : [];
    const currentDesign = () => src.designs.find(d => d.id === src.designId) || null;
    const totalFor = (design, q) => {
        if (!definition || !design) return null;
        try { return calculateAddOnTotal(definition, design, q, src.colorOption); } catch { return null; }
    };
    const priceText = (q) => {
        const t = totalFor(currentDesign(), q);
        return t == null || !q ? "" : `(${money(t)} · ${money(t / q)}/each)`;
    };

    const quantityLabel = el("label", "addon-quantity-label");
    quantityLabel.append("Quantity");

    const dropdown = el("div", "custom-price-dropdown");
    const trigger = el("button", "custom-price-trigger");
    trigger.type = "button";
    trigger.setAttribute("aria-expanded", "false");
    const menu = el("div", "custom-price-menu");
    menu.hidden = true;
    dropdown.append(trigger, menu);
    dropdown.hidden = !quantities.length;

    const other = document.createElement("input");
    other.type = "number";
    other.min = "0";
    other.step = "1";
    other.className = "addon-other-quantity";
    other.setAttribute("aria-label", `${definition?.title || src.title} quantity`);
    other.style.cssText = "display:block;width:8em;margin-top:6px";

    const drawTrigger = () => {
        trigger.replaceChildren(el("span", "", String(src.quantity)), el("span", "dropdown-price", priceText(src.quantity)));
    };
    const closeMenu = () => {
        menu.hidden = true;
        trigger.setAttribute("aria-expanded", "false");
    };
    const showOther = (show) => {
        other.hidden = !show;
        other.style.display = show ? "block" : "none";
        if (show) other.value = src.quantity;
    };
    const setQuantity = (q) => {
        src.quantity = q;
        src.quantityTouched = true;
        card.updatePrices();
        if (card.enabled) {
            updateCurrentPrice();
            buildPrintList();
            renderSheets();
        }
        updateSaveButton();
    };
    const drawMenu = () => {
        menu.replaceChildren();
        quantities.forEach(q => {
            const b = el("button", "custom-price-option");
            b.type = "button";
            b.append(el("span", "", String(q)), el("span", "dropdown-price", priceText(q)));
            b.addEventListener("click", () => { showOther(false); closeMenu(); setQuantity(q); });
            menu.append(b);
        });
        const o = el("button", "custom-price-option", "Other amount…");
        o.type = "button";
        o.addEventListener("click", () => { closeMenu(); showOther(true); other.focus(); other.select(); });
        menu.append(o);
    };
    trigger.addEventListener("click", () => {
        const opening = menu.hidden;
        if (opening) drawMenu();
        menu.hidden = !opening;
        trigger.setAttribute("aria-expanded", String(opening));
    });
    other.addEventListener("input", () => {
        src.quantity = Math.max(0, Math.round(Number(other.value)) || 0);
        drawTrigger();
        setQuantity(src.quantity);
    });

    // Shows the right box for the current quantity (a catalog amount, or a typed one).
    card.syncQuantity = () => {
        showOther(!quantities.length || !quantities.includes(src.quantity));
        drawTrigger();
    };
    quantityLabel.append(dropdown, other);

    // ---- Designs: tiles with a thumbnail and price, "+N more" after the first few.
    const designHeading = el("h4", "", "Choose a design");
    const designsBox = el("div", "addon-design-options");
    const entries = [];
    const radioName = "addon-design-" + src.id.replace(/\W/g, "_");

    src.designs.forEach(design => {
        const label = el("label", "addon-design-option");
        const radio = document.createElement("input");
        radio.type = "radio";
        radio.name = radioName;
        radio.value = design.id;
        radio.checked = design.id === src.designId;
        const price = el("span", "addon-design-price dropdown-price");
        const preview = el("div", "addon-design-preview");
        label.append(radio, el("span", "", design.title + (design.active === false ? " (inactive)" : "")), price, preview);

        const entry = {
            label, radio, design, price, drawn: false,
            async draw() {
                if (entry.drawn) return;
                entry.drawn = true;
                try {
                    await renderInvitation({
                        invitation: { pages: design.pages || [] },
                        target: preview,
                        wording: {},
                        options: {},
                        size: "thumb"
                    });
                } catch (e) {
                    preview.textContent = "Preview unavailable";
                    console.warn(e);
                }
            }
        };
        radio.addEventListener("change", () => { if (radio.checked) chooseAddOnDesign(card, design.id); });
        entries.push(entry);
        designsBox.append(label);
    });

    let expanded = false;
    const more = entries.length > VISIBLE_DESIGNS + 1
        ? makeMoreDesignsTile(() => { expanded = !expanded; card.showDesigns(); })
        : null;

    // Closed: the first few, with the chosen design in the last of those spots if it's further down.
    card.showDesigns = async () => {
        let shown = entries;
        if (more && !expanded) {
            shown = entries.slice(0, VISIBLE_DESIGNS);
            const chosen = entries.find(d => d.radio.checked);
            if (chosen && !shown.includes(chosen)) shown[VISIBLE_DESIGNS - 1] = chosen;
        }
        entries.forEach(d => {
            const show = shown.includes(d);
            d.label.hidden = !show;
            d.label.style.display = show ? "" : "none";
        });
        if (more) {
            more.update(expanded, entries.length - shown.length);
            designsBox.append(more);
        }
        for (const d of shown.filter(x => !x.drawn)) {
            await d.draw();
            centerAnchoredText(d.label);
        }
    };
    if (more) designsBox.addEventListener("change", () => { if (!expanded) card.showDesigns(); });

    card.updatePrices = () => {
        drawTrigger();
        entries.forEach(e => {
            const t = totalFor(e.design, src.quantity);
            e.price.textContent = t == null ? "" : money(t);
        });
    };

    const missingDesign = src.designId && !src.designs.some(d => d.id === src.designId)
        ? el("p", "field-help", `The saved design "${src.designId}" isn't in the add-on catalog. Pick a design to replace it, or leave it as is.`)
        : null;

    // ---- Colors and Text style: the same panels as the invitation's options, for this add-on only.
    const styleHeading = el("h4", "", "Colors & text style");
    const styleBox = el("div", "addon-style");
    const colorOptionControl = buildColorOptionSelect(card);
    if (colorOptionControl) styleBox.append(colorOptionControl);
    styleBox.append(buildMatchControls(src));
    src.colorsBox = el("div", "addon-colors");
    const fontSlotEl = document.createElement("div");
    styleBox.append(src.colorsBox, fontSlotEl);
    src.fontPanel = createAddOnFontPanel(src, fontSlotEl);

    // ---- Wording (the same controls as the invitation's lines, with Advanced) and order information.
    const fieldsHeading = el("h4", "", "Personalize this add-on");
    src.block = el("div", "addon-field-controls");
    const custom = el("div", "addon-custom-fields");
    buildCustomInfo(src, custom);

    configuration.append(quantityLabel);
    if (src.designs.length) configuration.append(designHeading);
    if (missingDesign) configuration.append(missingDesign);
    if (src.designs.length) configuration.append(designsBox);
    configuration.append(styleHeading, styleBox, fieldsHeading, src.block, custom);

    wrapper.append(heading, toggle, configuration);
    card.showState();
    card.syncQuantity();
    card.updatePrices();
    return wrapper;
}

// The "+N more" / "Show fewer" tile at the end of a design list (as in the editor).
function makeMoreDesignsTile(onToggle) {
    const tile = el("button", "addon-design-option addon-design-more");
    tile.type = "button";
    const title = el("span", "");
    const price = el("span", "dropdown-price");
    const box = el("div", "addon-design-preview addon-design-more-box");
    const count = el("span", "addon-design-more-count");
    box.append(count);
    tile.append(title, price, box);
    tile.addEventListener("click", onToggle);
    tile.update = (isExpanded, hiddenCount) => {
        title.textContent = isExpanded ? "Show fewer" : "More designs";
        count.textContent = isExpanded ? "\u2212" : `+${hiddenCount}`;
        tile.setAttribute("aria-expanded", String(isExpanded));
        tile.setAttribute("aria-label", isExpanded
            ? "Show fewer designs"
            : `Show ${hiddenCount} more design${hiddenCount === 1 ? "" : "s"}`);
    };
    return tile;
}

// ------------------------------------------------------------
// Add-on colors and Text style: the invitation's panels, pointed at one add-on.
// ------------------------------------------------------------

// The add-on's palette picks, read back from its saved colors (as the invitation's are).
function initAddOnColors(src) {
    const state = colorsOf(src);
    state.palette = paletteFromStyles(state);
    state.setAsideColors = {};
}

// "Color option" for an add-on: the AddOns tab's colorOptions, each with its price
// (colorFees per card, colorBaseFees per order). Changing it reprices the add-on.
function buildColorOptionSelect(card) {
    const { src, definition } = card;
    const options = addOnColorOptions(definition);
    if (src.colorOption && !options.includes(src.colorOption)) options.unshift(src.colorOption);
    if (!options.length) return null;

    const label = el("label", "");
    label.append("Color option");
    const select = document.createElement("select");
    options.forEach(o => {
        const fees = addOnColorFees(definition, o);
        const price = [
            fees.perUnit ? `+${money(fees.perUnit)} / card` : "",
            fees.flat ? `+${money(fees.flat)} / order` : ""
        ].filter(Boolean).join(", ");
        const missing = definition && !addOnColorOptions(definition).includes(o) ? " (not in catalog)" : "";
        select.add(new Option(o + missing + (price ? ` (${price})` : ""), o));
    });
    select.value = src.colorOption;
    select.addEventListener("change", async () => {
        src.colorOption = select.value;
        syncPalette(colorsOf(src));   // fit the colors to the new option, as the invitation's design option does
        card.updatePrices();
        if (card.enabled) {
            updateCurrentPrice();
            buildPrintList();
            if (src.rendered) {
                await redrawSource(src, true);
                buildAddOnColors(src);
            }
        }
        updateSaveButton();
    });
    label.append(select);
    return label;
}

// The add-on's Colors panel (limited palette, or a free picker), the same as the invitation's.
function buildAddOnColors(src) {
    const box = src.colorsBox;
    if (!box) return;
    box.replaceChildren();
    if (!src.rendered) return;
    const state = colorsOf(src);
    const onChange = (final) => redrawSource(src, final);
    const palette = resolvedPalette(state);
    if (palette?.length) box.append(buildPaletteControls(state, onChange));
    else if (palette === null) box.append(buildFreeColorControls(state, onChange));
}

// The preview copies of a source's pages (thumbnails, and the large preview when it shows one).
function previewSvgsOf(src) {
    const out = [];
    const thumbs = document.querySelectorAll("#pageThumbs .thumb-frame");
    pieces.forEach((p, i) => {
        if (p.src !== src || p.imported) return;
        const svg = svgOf(thumbs[i]);
        if (svg) out.push(svg);
    });
    const active = pieces[activePiece];
    if (active && active.src === src && !active.imported) {
        const svg = $("#largePreview svg");
        if (svg) out.push(svg);
    }
    return out;
}

// The add-on's own Text style menu: fonts per page, size, weight and spacing.
function createAddOnFontPanel(src, host) {
    const state = colorsOf(src);
    return createFontPanel({
        host,
        layout: "dropdown",
        label: "Text style",
        getSvgs: () => previewSvgsOf(src),
        state: {
            get fontMap() { return src.fontMap; },
            set fontMap(v) { src.fontMap = v; }
        },
        isLocked: (node) => {
            const id = node.closest("[data-field]")?.dataset.field;
            return !!(id && src.styles?.[id]?.fontFamily);
        },
        onPageUse: (file) => {
            const i = pieces.findIndex((p) => p.src === src && p.page.file === file);
            if (i >= 0 && i !== activePiece) {
                activePiece = i;
                drawPageView();
            }
        },
        onChange: async () => {
            await applyOrderFonts(src);   // the pages that get printed
            drawPageView();
            scheduleSheets();
            updateSaveButton();
        },
        sizeControl: fontSizeControl(state, () => redrawSource(src, true)),
        spacingControl: fontSpacingControl(state, (final) => redrawSource(src, final)),
        roomControl: fontRoomControl(state, (final) => redrawSource(src, final)),
    });
}

// ------------------------------------------------------------
// "Match main design": copies the invitation's colors and fonts onto an add-on, once.
// Nothing stays linked: the add-on can be changed on its own afterwards.
// ------------------------------------------------------------

function buildMatchControls(src) {
    const wrap = el("div", "addon-match");
    wrap.style.cssText = "margin:4px 0 10px";

    const holder = el("div", "palette-apply");
    const button = el("button", "button button-light", "Match main design");
    button.type = "button";
    button.title = "Copy the invitation's colors and fonts onto this add-on";
    button.setAttribute("aria-haspopup", "menu");
    button.setAttribute("aria-expanded", "false");

    const menu = el("div", "palette-apply-menu");
    menu.setAttribute("role", "menu");
    menu.hidden = true;

    const outside = (e) => { if (!holder.contains(e.target)) close(); };
    const onKey = (e) => { if (e.key === "Escape") { close(); button.focus(); } };
    function close() {
        menu.hidden = true;
        button.setAttribute("aria-expanded", "false");
        document.removeEventListener("pointerdown", outside, true);
        document.removeEventListener("keydown", onKey);
    }

    button.addEventListener("click", () => {
        const pages = sources[0]?.rendered?.pages || [];
        if (!pages.length || !src.rendered) return;
        if (pages.length === 1) { matchMainDesign(src, 0); return; }
        if (!menu.hidden) { close(); return; }

        // Pages can use different fonts and colors: ask which one to copy.
        menu.replaceChildren();
        pages.forEach((p, i) => {
            const option = el("button", "palette-apply-option");
            option.type = "button";
            option.setAttribute("role", "menuitem");
            option.append(el("span", "", p.page.label || `Page ${i + 1}`),
                el("small", "", "Copy this page's colors and fonts"));
            option.addEventListener("click", () => { close(); matchMainDesign(src, i); });
            menu.append(option);
        });
        menu.hidden = false;
        button.setAttribute("aria-expanded", "true");
        document.addEventListener("pointerdown", outside, true);
        document.addEventListener("keydown", onKey);
        menu.querySelector("button")?.focus();
    });

    holder.append(button, menu);
    src.matchStatus = el("p", "field-help");
    src.matchStatus.style.margin = "6px 0 0";
    wrap.append(holder, src.matchStatus);
    showMatchStatus(src);
    return wrap;
}

function showMatchStatus(src) {
    const box = src.matchStatus;
    if (!box) return;
    box.replaceChildren();
    if (!src.matchUndo) {
        box.textContent = "Copies the invitation's colors and fonts onto this add-on. Sizes and spacing stay as they are.";
        return;
    }
    const undo = el("button", "text-button", "Undo");
    undo.type = "button";
    undo.addEventListener("click", () => undoMatch(src));
    box.append(src.matchUndo.text + " ", undo);
}

const styleSnapshot = (src) => JSON.stringify({ styles: src.styles || {}, fontMap: src.fontMap || {} });

async function matchMainDesign(src, pageIndex) {
    const inv = sources[0];
    const page = inv?.rendered?.pages?.[pageIndex];
    if (!page || !src.rendered) return;

    const state = colorsOf(src);
    const before = {
        styles: JSON.parse(JSON.stringify(src.styles || {})),
        fontMap: { ...(src.fontMap || {}) },
        palette: [...(state.palette || [])],
        setAsideColors: { ...(state.setAsideColors || {}) }
    };

    copyMainColors(src, pageIndex);
    await copyMainFonts(src, pageIndex);

    const many = inv.rendered.pages.length > 1;
    src.matchUndo = {
        ...before,
        after: styleSnapshot(src),
        text: many ? `Matched to the invitation's ${page.page.label || `page ${pageIndex + 1}`}.` : "Matched to the invitation."
    };
    await afterStyleSwap(src);
}

async function undoMatch(src) {
    const u = src.matchUndo;
    if (!u) return;
    if (styleSnapshot(src) !== u.after &&
        !confirm("This add-on's colors, fonts or sizes were changed after matching. Undo will put those back too. Continue?")) return;
    src.styles = u.styles;
    src.fontMap = u.fontMap;
    const state = colorsOf(src);
    state.palette = u.palette;
    state.setAsideColors = u.setAsideColors;
    src.matchUndo = null;
    await afterStyleSwap(src);
}

async function afterStyleSwap(src) {
    src.fontsApplied = true;   // so fonts are reset even when the font map is now empty
    showSourcePage(src);
    await redrawSource(src, true);
    buildAddOnColors(src);
    src.fontPanel?.sync(true);
    showMatchStatus(src);
}

// Colors: the invitation's palette (its own template colors follow it, as on the invitation),
// the artwork / all-text colors, and the line colors of the chosen page. Name lines and the
// other lines each take the page's color only when every such line there has the same one.
function copyMainColors(src, pageIndex) {
    const inv = sources[0];
    const invStyles = inv.styles || {};
    const state = colorsOf(src);
    const styles = state.fieldStyles;

    const palette = resolvedPalette(colorState);
    if (palette) state.palette = [...palette];

    [ART_KEY, TEXT_KEY, MONO_KEY].forEach((key) => {
        if (invStyles[key]) styles[key] = { ...invStyles[key] };
        else delete styles[key];
    });

    const invRemoved = inv.removedFields || [];
    const onPage = (inv.rendered.fields || []).filter((f) =>
        f.advanced && !invRemoved.includes(f.id) && (f.occurrences[0]?.pageIndex ?? 0) === pageIndex);
    const shared = (list) => {
        const colors = new Set(list.map((f) => String(invStyles[f.id]?.color || "").toLowerCase()));
        return list.length && colors.size === 1 ? [...colors][0] : null;   // "" = the template's own color
    };
    const names = shared(onPage.filter((f) => isNameField(f)));
    const others = shared(onPage.filter((f) => !isNameField(f)));

    const removed = src.removedFields || [];
    (src.rendered.fields || []).forEach((f) => {
        if (!f.advanced || removed.includes(f.id)) return;
        const color = isNameField(f) ? names : others;
        if (color === null) return;
        const style = { ...(styles[f.id] || {}) };
        if (color) style.color = color;
        else delete style.color;
        if (Object.keys(style).length) styles[f.id] = style;
        else delete styles[f.id];
    });

    if (palette) syncPalette(state);
}

// Fonts: each of the add-on's fonts ("English font 1", "Hebrew font 1"…) takes the font the
// same font of the chosen invitation page prints in now (or the first of the same language).
async function copyMainFonts(src, pageIndex) {
    const inv = sources[0];
    const invElement = inv.rendered.pages[pageIndex].element;
    const elements = src.rendered.pages.map((p) => p.element);

    // The pages are detached: borrow an offscreen host so their fonts can be read.
    const host = document.createElement("div");
    host.style.cssText = "position:absolute;left:-99999px;top:0;width:400px;height:600px;visibility:hidden";
    document.body.append(host);
    host.append(invElement, ...elements);

    const lockedBy = (s) => (node) => {
        const id = node.closest("[data-field]")?.dataset.field;
        return !!(id && s.styles?.[id]?.fontFamily);
    };

    try {
        const invSvg = svgOf(invElement);
        if (!invSvg) return;
        const from = collectFontGroups([invSvg], lockedBy(inv)).fonts;
        const to = collectFontGroups(elements.map((e) => svgOf(e)).filter(Boolean), lockedBy(src)).fonts;
        if (!from.length || !to.length) return;

        const invMap = inv.fontMap || {};
        const map = { ...(src.fontMap || {}) };
        to.forEach((t) => {
            const match = from.find((f) => f.label === t.label) || from.find((f) => f.script === t.script);
            if (!match) return;
            const font = chosenFont(invMap, match.orig, match.file) || match.orig;
            const key = fontKey(t.orig, t.file);
            if (font && font !== t.orig) map[key] = font;
            else if (t.file && map[t.orig]) map[key] = "";
            else delete map[key];
        });
        src.fontMap = map;
    } finally {
        invElement.remove();
        elements.forEach((e) => e.remove());
        host.remove();
    }
}

// Forget a source's print settings and imported SVGs (its pages changed or went away).
function clearPrintStateFor(src) {
    [...printState.keys()].filter(k => k.startsWith(src.id + "#")).forEach(k => printState.delete(k));
    [...overrides.keys()].filter(k => k.startsWith(src.id + "#")).forEach(k => overrides.delete(k));
    printOrder = printOrder.filter(k => !k.startsWith(src.id + "#"));
}

// Shows a source's first page large.
function showSourcePage(src) {
    const i = pieces.findIndex(p => p.src === src);
    if (i >= 0 && i !== activePiece) {
        activePiece = i;
        drawPageView();
    }
}

async function setAddOnEnabled(card, on) {
    if (card.enabled === on || card.busy) return;
    card.busy = true;
    const src = card.src;
    try {
        if (on) {
            if (!src.quantityTouched && card.definition) {
                src.quantity = addOnQuantity(card.definition, sources[0].quantity);
            }
            if (!Number.isFinite(src.order)) src.order = 1e6 + (++newAddOnOrder);
            card.enabled = true;
            card.showState();
            card.syncQuantity();
            card.updatePrices();
            if (!src.rendered) {
                await renderSource(src);
                initAddOnColors(src);
            }
            // Keep the order's add-ons in their saved order; new ones go after them.
            sources = [sources[0], ...[...sources.slice(1), src].sort((a, b) => a.order - b.order)];
            fillSourceBlock(src);
            buildAddOnColors(src);
            centerAnchoredText(card.configuration);
            card.showDesigns();
        } else {
            card.enabled = false;
            card.showState();
            sources = sources.filter(s => s !== src);
            clearPrintStateFor(src);
            if (fitUndo && (fitUndo.src === src || fitUndo.placements?.some(x => x.mono === src.monogram))) fitUndo = null;
        }

        refreshPieces();
        if (on) showSourcePage(src);
        updateCurrentPrice();
        eventPicker.refresh?.();
        if (on) eventPicker.apply?.();   // fill its date lines (only if a date is picked)
        $("#monogramSection").hidden = !monogram && !sources.some(s => s.monogram);
        updateSaveButton();
    } finally {
        card.busy = false;
    }
}

async function chooseAddOnDesign(card, designId) {
    const src = card.src;
    // Added and removed lines belong to a design's own lines: each design keeps its own.
    src.linesByDesign ??= {};
    src.linesByDesign[src.designId] = { extraLines: src.extraLines || [], removedFields: src.removedFields || [] };
    const lines = src.linesByDesign[designId] || { extraLines: [], removedFields: [] };
    src.extraLines = lines.extraLines;
    src.removedFields = lines.removedFields;
    src.matchUndo = null;   // the Undo was for the other design
    showMatchStatus(src);
    src.designId = designId;
    src.wordingByDesign[designId] ??= {};
    src.wording = src.wordingByDesign[designId];
    src.design = src.designs.find(d => d.id === designId) || null;
    clearPrintStateFor(src);
    card.updatePrices();

    if (!card.enabled) {
        src.rendered = null;   // drawn when it's set to Yes
        updateSaveButton();
        return;
    }

    await renderSource(src);
    // The palette colors carry over: the new design's own colors follow them.
    if ((colorsOf(src).palette || []).some(Boolean)) syncPalette(colorsOf(src));
    updateRenderedWording(src.rendered, src.wording, src.styles, src.extraLines || []);
    fillSourceBlock(src);
    buildAddOnColors(src);
    updateCurrentPrice();
    refreshPieces();
    eventPicker.apply?.();     // fill the new design's date lines (only if a date is picked)
    showSourcePage(src);
    updateSaveButton();
}

// Close an open add-on quantity menu when clicking elsewhere.
document.addEventListener("click", e => {
    document.querySelectorAll("#addOnControls .custom-price-dropdown").forEach(d => {
        if (d.contains(e.target)) return;
        const menu = d.querySelector(".custom-price-menu");
        if (menu && !menu.hidden) {
            menu.hidden = true;
            d.querySelector(".custom-price-trigger")?.setAttribute("aria-expanded", "false");
        }
    });
});

function getRevealedIds(src) {
    if (src.type === "invitation") {
        if (!src.revealedHiddenFieldIds) {
            src.revealedHiddenFieldIds = new Set();
        }

        return src.revealedHiddenFieldIds;
    }

    // Each add-on design has its own revealed-field state.
    if (!src.revealedHiddenFieldIdsByDesign) {
        src.revealedHiddenFieldIdsByDesign = {};
    }

    if (!src.revealedHiddenFieldIdsByDesign[src.designId]) {
        src.revealedHiddenFieldIdsByDesign[src.designId] = new Set();
    }

    return src.revealedHiddenFieldIdsByDesign[src.designId];
}

// Page groups inside the wording are rebuilt on every redraw: these keys say which were open.
const openPageSections = new Set();   // "sourceId|page title"
const seenPageSections = new Set();

function pageSectionKey(section) {
    if (!section.classList.contains("field-page-section")) return null;
    const block = section.closest("[data-src]");
    const title = section.querySelector(":scope > h3")?.textContent.trim();
    return block?.dataset.src && title ? `${block.dataset.src}|${title}` : null;
}

// Page groups start closed (click the page name to open), unless opened before.
// An add-on with a single page starts open, so its lines show straight away (as in the editor).
function setupPageSections(block) {
    const sections = block.querySelectorAll(".field-page-section");
    sections.forEach(section => {
        const title = section.querySelector(":scope > h3");
        if (!title) return;
        const key = pageSectionKey(section);
        if (key && !seenPageSections.has(key)) {
            seenPageSections.add(key);
            if (sections.length === 1 && block.dataset.src !== "inv") openPageSections.add(key);
        }
        const open = openPageSections.has(key);
        section.classList.toggle("is-open", open);
        title.tabIndex = 0;
        title.setAttribute("role", "button");
        title.setAttribute("aria-expanded", String(open));
    });
}

function fillSourceBlock(src) {
    const block = src.block;
    if (!block) return;
    block.dataset.src = src.id;
    block.replaceChildren();

    if (src.type === "invitation") {
        const title = el("h3", "source-title", "Invitation: " + src.title);
        title.tabIndex = 0;
        title.setAttribute("role", "button");
        title.setAttribute("aria-expanded", String(block.classList.contains("is-open")));
        block.append(title);
    }

    const pages = src.rendered?.pages || [];

    if (!pages.length) {
        block.append(el("p", "source-message",
            src.type === "addon"
                ? (src.designId ? `Design "${src.designId}" was not found in the add-on catalog.` : "This add-on has no design to show.")
                : "This invitation has no pages."));
    } else {
        const removed = src.removedFields || [];
        const sections = createPageSections(block, pages.map((p) => p.page.label));

        renderFieldsWithHiddenGroups({
            fields: src.rendered.fields.filter((f) => !removed.includes(f.id)),
            sectionFor: (f) => sections[f.occurrences[0]?.pageIndex ?? 0],
            revealed: getRevealedIds(src),
            rebuild: () => fillSourceBlock(src),
            buildField: (f) => buildFieldControl(src, f)
        });

        renderRemovedLines({
            sections,
            fields: src.rendered.fields,
            removed,
            onRestore: (id) => restoreLine(src, id)
        });

        if (!src.rendered.fields.length) {
            block.append(el("p", "source-message", "This design has no editable wording fields."));
        }
    }

    setupPageSections(block);
}

// Order information for an add-on (not printed on the card).
function buildCustomInfo(src, container) {
    container.replaceChildren();
    const keys = [...new Set([
        ...src.customFields.map(f => f.id),
        ...Object.keys(src.customInfo)
    ])];
    if (!keys.length) return;

    container.append(el("p", "source-sub", "Order information (not printed on the card)"));

    keys.forEach(key => {
        const definition = src.customFields.find(f => f.id === key);
        const value = src.customInfo[key] ?? "";
        const multiline = definition?.type === "textarea" || String(value).includes("\n");

        const label = el("label", "");
        label.append((definition?.label || key) + (definition?.required ? " *" : ""));

        const input = document.createElement(multiline ? "textarea" : "input");
        input.value = value;
        if (definition?.placeholder) input.placeholder = definition.placeholder;
        input.addEventListener("input", () => { src.customInfo[key] = input.value; });

        label.append(input);
        container.append(label);
    });
}

function buildFieldControl(src, f) {
    const redraw = async () => {
        updateRenderedWording(src.rendered, src.wording, src.styles, src.extraLines || []);
        applyImportedWording(src);
        await applyOrderFonts(src);
        drawPageView();
        scheduleSheets();
    };

    return createFieldControl(f, {
        value: src.wording[f.id] ?? f.defaultValue ?? "",
        onFocus: () => activateField(src, f.id),
        onInput: (v) => { src.wording[f.id] = v; redraw(); },
        styles: src.styles,
        // The invitation and every add-on: the same Advanced options (font, color, size, lines).
        cardFont: (field, orig) => {
            const file = src.rendered.pages[field.occurrences[0]?.pageIndex ?? 0]?.page.file;
            return chosenFont(src.fontMap || {}, orig, file) || orig;
        },
        designOption: selection.design,
        palette: activePalette(colorsOf(src)),
        onStyleChange: async () => {
            updateRenderedWording(src.rendered, src.wording, src.styles, src.extraLines || []);
            applyImportedStyle(src, f.id);
            await applyOrderFonts(src);
            drawPageView();
            scheduleSheets();
        },
        lines: {
            isExtra: (src.extraLines || []).some((e) => e.id === f.id),
            add: (position) => insertLine(src, f.id, position),
            remove: () => removeLine(src, f.id),
            removeTemplate: () => removeTemplateLine(src, f.id)
        }
    });
}


// An imported SVG is a frozen copy, so line changes can't update it.
function discardImports(src) {
    const keys = [...overrides.keys()].filter(k => k.startsWith(src.id + "#"));
    if (!keys.length) return true;

    if (!confirm("This page uses an imported SVG. Adding or removing lines switches it back to the original template. Continue?")) {
        return false;
    }
    keys.forEach(k => overrides.delete(k));
    return true;
}

async function rerenderSource(src, focusId = null) {
    await renderSource(src);
    fillSourceBlock(src);
    if (src.type === "addon") buildAddOnColors(src);   // its colors come from the new pages
    refreshPieces();

    if (focusId) {
        const input = src.block.querySelector(`[data-field="${CSS.escape(focusId)}"]`);
        input?.focus();
        input?.select();
    }
        src.fontsApplied = false;   // fresh pages, nothing applied yet
    await applyOrderFonts(src);
}

async function insertLine(src, refId, position) {
    if (!discardImports(src)) return;

    const entry = createExtraLine(src.extraLines, refId, position);
    src.extraLines = [...src.extraLines, entry];
    const copied = copyLineStyle(src.styles[refId]);
    if (copied) src.styles[entry.id] = copied;
    activeSourceId = src.id;
    activeFieldId = entry.id;
    await rerenderSource(src, entry.id);
}

async function removeLine(src, id) {
    if (!discardImports(src)) return;

    src.extraLines = removeExtraLine(src.extraLines, id);
    delete src.wording[id];
    delete src.styles[id];
    getRevealedIds(src).delete(id);
    if (activeFieldId === id) activeFieldId = null;

    await rerenderSource(src);
}

async function removeTemplateLine(src, id) {
    if (!discardImports(src)) return;

    if (!src.removedFields.includes(id)) src.removedFields = [...src.removedFields, id];
    getRevealedIds(src).delete(id);
    if (activeFieldId === id) activeFieldId = null;

    await rerenderSource(src);
}

async function restoreLine(src, id) {
    if (!discardImports(src)) return;

    src.removedFields = src.removedFields.filter(x => x !== id);
    await rerenderSource(src);
}
function activateField(src, fieldId) {
    activeSourceId = src.id;
    activeFieldId = fieldId;

    const f = src.rendered.fields.find(x => x.id === fieldId);
    if (!f) return;

    const pageIndex = f.occurrences[0]?.pageIndex ?? 0;
    const idx = pieces.findIndex(p => p.src === src && p.pageIndex === pageIndex);
    if (idx >= 0) activePiece = idx;

    drawPageView();
}

// ------------------------------------------------------------
// Pieces (every page that can be previewed or printed)
// ------------------------------------------------------------

function refreshPieces() {
    pieces = [];

    sources.forEach(src => {
        (src.rendered?.pages || []).forEach((p, pageIndex) => {
            const addOnName = src.type === "addon"
                ? `${src.title} (${src.design?.title || src.designId})`
                : src.title;

            pieces.push({
                key: `${src.id}#${pageIndex}`,
                src, pageIndex,
                page: p.page,
                element: overrides.get(`${src.id}#${pageIndex}`)?.element ?? p.element,
                imported: overrides.get(`${src.id}#${pageIndex}`)?.name || "",
                importedMissing: overrides.get(`${src.id}#${pageIndex}`)?.missing || [],
                label: `${addOnName} · ${p.page.label}`,
                shortLabel: src.type === "addon" ? `${src.title}: ${p.page.label}` : p.page.label
            });
        });
    });

    activePiece = Math.max(0, Math.min(activePiece, pieces.length - 1));

    // Keep the user's order for pages that still exist; add new pages at the end.
    const keys = pieces.map(p => p.key);
    printOrder = [
        ...printOrder.filter(k => keys.includes(k)),
        ...keys.filter(k => !printOrder.includes(k))
    ];

    buildPrintList();
    drawPageView();
    renderSheets();
}

// ------------------------------------------------------------
// Page preview (same idea as the editor)
// ------------------------------------------------------------



function drawPageView() {
    applyMonogramEverywhere();
    const thumbs = $("#pageThumbs");
    const large = $("#largePreview");
    thumbs.replaceChildren();
    large.replaceChildren();

    if (!pieces.length) {
        $("#pageLabel").textContent = "No pages to preview.";
        $("#prevPage").disabled = true;
        $("#nextPage").disabled = true;
        return;
    }

    pieces.forEach((p, i) => {
        const b = el("button", "thumb" + (i === activePiece ? " active" : ""));
        b.type = "button";

        const frame = el("div", "thumb-frame");
        frame.append(uniqueIds(p.element.cloneNode(true)));
        b.append(frame, el("span", "thumb-label", p.shortLabel));

        b.addEventListener("click", () => { activePiece = i; drawPageView(); });
        thumbs.append(b);
        centerAnchoredText(frame);
        rotateView(frame.firstElementChild, viewRotationFor(p.element));
    });

    const piece = pieces[activePiece];
    const clone = uniqueIds(piece.element.cloneNode(true));
    large.append(clone);
    centerAnchoredText(clone);
    rotateView(clone, viewRotationFor(piece.element));

    if (activeFieldId && activeSourceId === piece.src.id) {
        highlightField(clone, activeFieldId);
    }

    $("#pageLabel").textContent = `${piece.label} · Page ${activePiece + 1} of ${pieces.length}`;
    $("#prevPage").disabled = activePiece === 0;
    $("#nextPage").disabled = activePiece === pieces.length - 1;
    // Keep the full-screen preview synchronized with the selected page.
    syncZoomPreview();
    
    monogramPanel?.attach();
    updateMonoFitList();
    // Fonts are applied after the preview is drawn: center again once they're on.
    // Each add-on has its own Text style panel, showing its own pages.
    Promise.all([fontPanel?.sync(), ...sources.slice(1).map(s => s.fontPanel?.sync())]).then(() => {
        ["#largePreview", "#pageThumbs"].forEach((s) => {
            const el = document.querySelector(s);
            if (el) centerAnchoredText(el);
        });
    });}



// ------------------------------------------------------------
// Print settings
// ------------------------------------------------------------

// Response cards on a Letter sheet, placed against the sheet edges so a stack needs the
// fewest straight cuts. Each cell is in inches from the sheet's top-left corner.
const LETTER = [8.5, 11];

// Upright cards down a left strip, sideways cards down the strip to their right.
// Used when two upright cards don't fit across the sheet.
function stripCells(w, h, upright, sideways) {
    return [
        ...Array.from({ length: upright }, (_, i) => ({ x: 0, y: i * h, w, h })),
        ...Array.from({ length: sideways }, (_, i) => ({ x: w, y: i * w, w: h, h: w }))
    ];
}

// A plain grid of upright cards from the top-left corner.
function gridCells(w, h, cols, rows) {
    return Array.from({ length: cols * rows }, (_, i) =>
        ({ x: (i % cols) * w, y: Math.floor(i / cols) * h, w, h }));
}

// Keyed by the "Cards per sheet" value (print/index.html).
const RESPONSE_LAYOUTS = {
    // Standard A1 response card. 5 per sheet, 7 cuts.
    "resp-4875": {
        cw: 4.875, ch: 3.5, size: "4⅞ × 3½",
        cells: stripCells(4.875, 3.5, 3, 2),
        cutGuide:
            "Cut order: 1) trim ⅛\" off the right (sheet is now 8⅜\" wide). " +
            "2) cut 4⅞\" from the left edge. " +
            "3–5) left strip: cut 3½\" from the top three times, ½\" scrap left over. " +
            "6–7) right strip: cut 4⅞\" from the top twice, 1¼\" scrap left over. " +
            "Every measurement is from the edge you just cut."
    },
    // 2 across × 3 down fills the width exactly: 6 per sheet, no side trim.
    "resp-425": {
        cw: 4.25, ch: 3.5, size: "4¼ × 3½",
        cells: gridCells(4.25, 3.5, 2, 3),
        cutGuide:
            "Cut order: 1–3) cut 3½\" from the top three times, ½\" scrap left over. " +
            "4) cut each strip in half at 4¼\" (stack the three strips to do it in one cut). " +
            "Every measurement is from the edge you just cut."
    }
};
const responseLayout = () => RESPONSE_LAYOUTS[$("#upMode").value] || null;

function getSettings() {
    // Response-card layouts have a fixed sheet, card size and placement: no margin, no gap.
    const fixed = responseLayout();
    if (fixed) {
        const [sw, sh] = LETTER;
        return {
            sw, sh, cw: fixed.cw, ch: fixed.ch,
            layout: { cols: 2, rows: Math.ceil(fixed.cells.length / 2), cells: fixed.cells, response: fixed },
            fit: $("#cardFit").value,
            margin: 0,
            gap: 0,
            mode: $("#printMode").value,
            extra: Math.round(num("#extraCopies", 0)),
            marks: $("#cropMarks").checked,
            labels: $("#sheetLabels").checked
        };
    }

    const sizeKey = $("#sheetSize").value;
    let [w, h] = sizeKey === "Custom"
        ? [num("#sheetW", 8.5, 1), num("#sheetH", 11, 1)]
        : SHEET_SIZES[sizeKey];

    const short = Math.min(w, h), long = Math.max(w, h);
    const landscape = $("#sheetOrientation").value === "landscape";

    const sw = landscape ? long : short;
    const sh = landscape ? short : long;
    const margin = num("#sheetMargin", 0.25);
    const gap = num("#cardGap", 0.25);

    let cw = num("#cardW", 5, 0.5);
    let ch = num("#cardH", 7, 0.5);
    let layout = null;

    // N-up: split the sheet into equal cells and size each card to its cell.
    const up = Number($("#upMode").value);
    if (up) {
        const options = up === 4 ? [[2, 2]] : up === 2 ? [[2, 1], [1, 2]] : [[1, 1]];

        const sized = options.map(([cols, rows]) => {
            const cellW = Math.max(0.1, (sw - 2 * margin - (cols - 1) * gap) / cols);
            const cellH = Math.max(0.1, (sh - 2 * margin - (rows - 1) * gap) / rows);
            
            const ratio = printArtRatio();
            // How large the artwork can print in this cell (artwork height = 1).
            const fitScale = Math.min(cellW / ratio, cellH);
            return { cols, rows, cellW, cellH, fitScale };
        });

        // For 2-up, choose side by side or stacked, whichever prints the artwork larger.
        const best = sized.reduce((a, b) => (b.fitScale > a.fitScale ? b : a));

        cw = best.cellW;
        ch = best.cellH;
        layout = { cols: best.cols, rows: best.rows };

        $("#cardW").value = cw.toFixed(2);
        $("#cardH").value = ch.toFixed(2);
    }

    return {
        sw, sh, cw, ch, layout,
        fit: $("#cardFit").value,
        margin,
        gap,
        mode: $("#printMode").value,
        extra: Math.round(num("#extraCopies", 0)),
        marks: $("#cropMarks").checked,
        labels: $("#sheetLabels").checked
    };
}

function computeGrid(s) {
    if (s.layout?.cells) {
        return { ...s.layout, perSheet: s.layout.cells.length };
    }
    if (s.layout) {
        return { ...s.layout, perSheet: s.layout.cols * s.layout.rows };
    }

    const usableW = s.sw - 2 * s.margin;
    const usableH = s.sh - 2 * s.margin;
    const cols = Math.max(0, Math.floor((usableW + s.gap) / (s.cw + s.gap) + 1e-9));
    const rows = Math.max(0, Math.floor((usableH + s.gap) / (s.ch + s.gap) + 1e-9));
    return { cols, rows, perSheet: cols * rows };
}

function applyCardSizeFromFormat() {
    const m = String(selection.format || "").match(/(\d+(?:\.\d+)?)\s*[x×]\s*(\d+(?:\.\d+)?)/i);
    if (!m) return;
    const a = parseFloat(m[1]), b = parseFloat(m[2]);
    $("#cardW").value = Math.min(a, b);
    $("#cardH").value = Math.max(a, b);
}

function loadSavedSettings() {
    try {
        const saved = JSON.parse(localStorage.getItem(SETTINGS_KEY) || "{}");
        SAVED_INPUTS.forEach(id => {
            if (saved[id] === undefined) return;
            const input = $("#" + id);
            const before = input.value;
            input.value = saved[id];
            // A choice that no longer exists (e.g. the old Legal 7-up) keeps the default.
            if (input.tagName === "SELECT" && input.selectedIndex < 0) input.value = before;
        });
        SAVED_CHECKS.forEach(id => { if (saved[id] !== undefined) $("#" + id).checked = saved[id]; });
    } catch (e) { /* storage unavailable */ }
}

function saveSettings() {
    try {
        const data = {};
        SAVED_INPUTS.forEach(id => { data[id] = $("#" + id).value; });
        SAVED_CHECKS.forEach(id => { data[id] = $("#" + id).checked; });
        localStorage.setItem(SETTINGS_KEY, JSON.stringify(data));
    } catch (e) { /* storage unavailable */ }
}

// ------------------------------------------------------------
// Pages-to-print list
// ------------------------------------------------------------

function getPrintItems() {
    return printOrder
        .map(key => pieces.find(p => p.key === key))
        .filter(Boolean)
        .map(p => {
            const st = printState.get(p.key) || {};
            return { ...p, include: st.include ?? true, copies: st.copies ?? p.src.quantity };
        });
}

function movePrintItem(key, delta) {
    const from = printOrder.indexOf(key);
    const to = from + delta;
    if (from < 0 || to < 0 || to >= printOrder.length) return;
    printOrder.splice(to, 0, printOrder.splice(from, 1)[0]);
    buildPrintList();
    renderSheets();
}

function movePrintItemTo(key, targetKey) {
    const from = printOrder.indexOf(key);
    const to = printOrder.indexOf(targetKey);
    if (from < 0 || to < 0 || from === to) return;
    printOrder.splice(to, 0, printOrder.splice(from, 1)[0]);
    buildPrintList();
    renderSheets();
}

// ------------------------------------------------------------
// SVG export / import (edit a page in another program, then print the edited file)
// ------------------------------------------------------------

function exportPieceSVG(piece) {
    const svg = piece.element.querySelector("svg");
    if (!svg) return;

    const clone = svg.cloneNode(true);
    
    
    // Center before serializing. Needs a rendered (not display:none) host.
    const host = document.createElement("div");
    host.style.cssText = "position:absolute;left:-99999px;top:0;width:400px;height:600px;visibility:hidden";
    host.append(clone);
    document.body.append(host);
    centerAnchoredText(host);
    host.remove();
    
    clone.querySelectorAll(".field-highlight-box").forEach(n => n.remove());
    clone.querySelectorAll(".field-highlight").forEach(n => n.classList.remove("field-highlight"));

    // Some programs drop data-* attributes but keep ids, so give every field node an id as well.
    const seen = new Map();
    clone.querySelectorAll("[data-field]").forEach(n => {
        const fieldId = n.getAttribute("data-field");
        const count = (seen.get(fieldId) || 0) + 1;
        seen.set(fieldId, count);
        if (!n.getAttribute("id")) {
            n.setAttribute("id", count === 1 ? `field-${fieldId}` : `field-${fieldId}-${count}`);
        }
    });

    // Pieces split off inside a line (line-manager.js applySplits) have no line id of their own:
    // give them one too, so importing the edited file can find them.
    clone.querySelectorAll("[data-piece]").forEach(n => {
        if (!n.getAttribute("id")) n.setAttribute("id", `piece-${n.getAttribute("data-piece")}`);
    });

    let text = new XMLSerializer().serializeToString(clone);

    // Other programs don't know our CSS variables, so write the chosen values in directly.
    const color = piece.element.style.getPropertyValue("--invite-color").trim();
    const font = piece.element.style.getPropertyValue("--invite-font").trim().replace(/"/g, "'");
    if (color) text = text.replace(/var\(\s*--invite-color\s*(?:,[^)]*)?\)/g, color);
    if (font) text = text.replace(/var\(\s*--invite-font\s*(?:,[^)]*)?\)/g, font);

    const blob = new Blob(['<?xml version="1.0" encoding="UTF-8"?>\n' + text], { type: "image/svg+xml" });
    const url = URL.createObjectURL(blob);

    const name = `${order.reference}_${piece.label}`.replace(/[^\p{L}\p{N}.-]+/gu, "-").replace(/-+/g, "-");
    const link = document.createElement("a");
    link.href = url;
    link.download = name + ".svg";
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function importPieceSVG(piece, file) {
    const doc = new DOMParser().parseFromString(await file.text(), "image/svg+xml");
    if (doc.querySelector("parsererror")) throw new Error("That file isn't valid SVG.");

    const svg = doc.documentElement;
    if (svg.tagName.toLowerCase() !== "svg") throw new Error("That file isn't an SVG.");

    // Remove anything that could run code.
    svg.querySelectorAll("script").forEach(n => n.remove());
    [svg, ...svg.querySelectorAll("*")].forEach(n => {
        [...n.attributes].forEach(a => {
            if (/^on/i.test(a.name) ||
                (/^(xlink:)?href$/i.test(a.name) && /^\s*javascript:/i.test(a.value))) {
                n.removeAttribute(a.name);
            }
        });
    });

    // Without a viewBox the artwork can't scale to the card, so build one from width and height.
    if (!svg.getAttribute("viewBox")) {
        const w = parseFloat(svg.getAttribute("width"));
        const h = parseFloat(svg.getAttribute("height"));
        if (w > 0 && h > 0) svg.setAttribute("viewBox", `0 0 ${w} ${h}`);
    }

    // Load any fonts the file declares (works when the renderer exports loadSvgFonts).
    try {
        await loadSvgFonts(svg, location.href);
    } catch (e) {
        console.warn("Could not load fonts for the imported SVG:", e);
    }

    const wrapper = el("div", "invitation-page svg-page");
    wrapper.dataset.pageIndex = piece.pageIndex;
    wrapper.dataset.pageLabel = piece.page.label;
    wrapper.appendChild(document.importNode(svg, true));
    
        const vb = wrapper.firstElementChild.viewBox?.baseVal;
    if (vb && vb.width > 0 && vb.height > 0) {
        wrapper.style.setProperty("--page-ratio", `${vb.width} / ${vb.height}`);
    }

    // Link the file's text to the wording fields and refill it with the current wording.
    const { map, missing, pieces: splitPieces } = bindImportedFields(piece, wrapper);

    overrides.set(piece.key, { element: wrapper, name: file.name, map, missing, pieces: splitPieces });
    refreshPieces();
}

function fieldValue(src, f) {
    return src.wording[f.id] ?? f.defaultValue ?? "";
}

// Finds a field's text in an imported SVG: by data-field first, then by the id written on export.
function findImportedFieldNodes(root, fieldId) {
    const direct = [...root.querySelectorAll("[data-field]")]
        .filter(n => n.getAttribute("data-field") === fieldId);
    if (direct.length) return direct;

    const base = ("field-" + fieldId).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const pattern = new RegExp("^" + base + "(?:-\\d+|_\\d+_?)?$");

    return [...root.querySelectorAll("[id]")]
        .filter(n => pattern.test(n.id.replace(/_x5F_/gi, "_")));
}

function bindImportedFields(piece, wrapper) {
    const src = piece.src;
    const map = new Map();
    const pieces = new Map();   // fieldId -> its split-off pieces in the file
    const missing = [];

    src.rendered.fields
        .filter(f => f.occurrences.some(o => o.pageIndex === piece.pageIndex) &&
             !(src.removedFields || []).includes(f.id))
        .forEach(f => {
            const nodes = findImportedFieldNodes(wrapper, f.id)
                .map(n => {
                    const tag = n.tagName.toLowerCase();
                    return tag === "text" || tag === "tspan" ? n : n.querySelector("text");
                })
                .filter(Boolean);

            if (!nodes.length) {
                missing.push(f.label);
                return;
            }

            nodes.forEach(n => n.setAttribute("data-field", f.id));
            map.set(f.id, nodes);
            const found = findImportedPieces(wrapper, f.id);
            if (found.length) pieces.set(f.id, found);
            fillImportedField(nodes, found, fieldValue(src, f));
        });

    return { map, missing, pieces };
}

// Pieces split off inside a line, in an imported file: by data-piece first, then by the id
// written on export ("piece-<field>__w<word>"). -> [{ node, w }] in word order.
function findImportedPieces(root, fieldId) {
    const esc = fieldId.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const byData = new RegExp("^" + esc + "__w(\\d+)$");
    const byId = new RegExp("^piece-" + esc + "__w(\\d+)");
    const out = [];
    root.querySelectorAll("[data-piece], [id]").forEach(n => {
        const m = byData.exec(n.getAttribute("data-piece") || "") || byId.exec((n.id || "").replace(/_x5F_/gi, "_"));
        if (!m) return;
        const tag = n.tagName.toLowerCase();
        const node = tag === "text" || tag === "tspan" ? n : n.querySelector("text");
        if (node && !out.some(x => x.node === node)) out.push({ node, w: Number(m[1]) });
    });
    return out.sort((a, b) => a.w - b.w);
}

// Puts a line's wording into an imported file: split over its pieces the same way the card
// splits it (by word), or whole when it has none.
function fillImportedField(nodes, pieces, value) {
    if (!pieces?.length) {
        nodes.forEach(n => setImportedFieldValue(n, value));
        return;
    }
    const { at, parts } = splitAtWords(value, pieces.map(p => p.w), true);
    nodes.forEach(n => setImportedFieldValue(n, parts[0].replace(/\s+$/, "")));
    pieces.forEach(p => {
        const i = at.indexOf(p.w);
        setImportedFieldValue(p.node, i >= 0 ? parts[i + 1].replace(/\s+$/, "") : "");   // fewer words now: empty
    });
}

// Called after every wording edit so imported pages stay in step.
function applyImportedWording(src) {
    overrides.forEach((ov, key) => {
        if (!key.startsWith(src.id + "#")) return;

        ov.map.forEach((nodes, fieldId) => {
            const f = src.rendered.fields.find(x => x.id === fieldId);
            if (!f) return;
            fillImportedField(nodes, ov.pieces?.get(fieldId), fieldValue(src, f));
        });
    });
}

// Applies one field's style overrides to any imported pages for this source.
function applyImportedStyle(src, fieldId) {
    const style = src.styles[fieldId] || {};

    overrides.forEach((ov, key) => {
        if (!key.startsWith(src.id + "#")) return;

        [...(ov.map.get(fieldId) || []), ...(ov.pieces?.get(fieldId) || []).map(p => p.node)].forEach(node => {
            setFieldStyle(node, style);
            // Programs like Illustrator and Inkscape often put fill and font-size
            // on each tspan, which would beat a style set only on the <text>.
            node.querySelectorAll?.("tspan").forEach(t => setFieldStyle(t, style));
        });
    });
}

// Replaces a text element's lines while keeping its position and styling,
// so layout changes made in another program survive.
function setImportedFieldValue(node, value) {
    const text = String(value ?? "");

    if (node.tagName.toLowerCase() !== "text") {
        node.textContent = text.replace(/\n/g, " ");
        return;
    }

    const ns = "http://www.w3.org/2000/svg";
    const tspans = [...node.querySelectorAll("tspan")];
    const first = tspans[0] || null;

    // Keep the first line's styling, but not its position or program-specific attributes.
    const styleAttrs = first
        ? [...first.attributes].filter(a => !/^(x|y|dx|dy|id)$/i.test(a.name) && !a.name.includes(":"))
        : [];

    const x = first?.getAttribute("x") ?? node.getAttribute("x");
    const y = first?.getAttribute("y");

    // Line spacing: copy it from the file if it has two or more lines.
    let step = "1.2em";
    if (tspans.length > 1) {
        const dy = tspans[1].getAttribute("dy");
        const y2 = parseFloat(tspans[1].getAttribute("y"));
        const y1 = parseFloat(y);
        if (dy) step = dy;
        else if (Number.isFinite(y1) && Number.isFinite(y2) && y2 !== y1) step = String(y2 - y1);
    }

    while (node.firstChild) node.removeChild(node.firstChild);

    text.split("\n").forEach((line, i) => {
        const t = document.createElementNS(ns, "tspan");
        styleAttrs.forEach(a => t.setAttribute(a.name, a.value));
        if (x != null) t.setAttribute("x", x);
        if (i === 0) {
            if (y != null) t.setAttribute("y", y);
        } else {
            t.setAttribute("dy", step);
        }
        t.textContent = line;
        node.appendChild(t);
    });
}

function buildPrintList() {
    const box = $("#printItems");
    box.replaceChildren();

    if (!pieces.length) {
        box.append(el("p", "source-message", "No pages to print."));
        return;
    }

    getPrintItems().forEach((item, index, all) => {
        const row = el("div", "print-item");

        const label = el("label", "print-item-name");
        const check = document.createElement("input");
        check.type = "checkbox";
        check.checked = item.include;
        check.addEventListener("change", () => {
            printState.set(item.key, { ...printState.get(item.key), include: check.checked });
            renderSheets();
        });
        label.append(check, item.label);

        const copies = document.createElement("input");
        copies.type = "number";
        copies.min = "0";
        copies.step = "1";
        copies.value = item.copies;
        copies.dataset.copiesFor = item.key;
        copies.title = "Copies";
        copies.addEventListener("input", () => {
            printState.set(item.key, {
                ...printState.get(item.key),
                copies: Math.max(0, Math.round(Number(copies.value)) || 0)
            });
            renderSheets();
        });

        const count = el("span", "sheet-count");
        count.dataset.sheetsFor = item.key;

        // Drag handle
        const handle = el("span", "drag-handle", "⠿");
        handle.draggable = true;
        handle.title = "Drag to reorder";
        handle.addEventListener("dragstart", e => {
            e.dataTransfer.setData("text/plain", item.key);
            e.dataTransfer.effectAllowed = "move";
            e.dataTransfer.setDragImage(row, 0, 0);
            row.classList.add("dragging");
        });
        handle.addEventListener("dragend", () => row.classList.remove("dragging"));
        row.addEventListener("dragover", e => e.preventDefault());
        row.addEventListener("drop", e => {
            e.preventDefault();
            const draggedKey = e.dataTransfer.getData("text/plain");
            if (draggedKey) movePrintItemTo(draggedKey, item.key);
        });

        // Up / down buttons
        const moves = el("span", "move-buttons");
        const up = el("button", "move-button", "↑");
        up.type = "button";
        up.disabled = index === 0;
        up.setAttribute("aria-label", "Move up");
        up.addEventListener("click", () => movePrintItem(item.key, -1));

        const down = el("button", "move-button", "↓");
        down.type = "button";
        down.disabled = index === all.length - 1;
        down.setAttribute("aria-label", "Move down");
        down.addEventListener("click", () => movePrintItem(item.key, 1));

        moves.append(up, down);

        const copiesWrap = el("label", "print-item-copies");
        copiesWrap.append("Copies", copies);

        // SVG actions, in a small "⋯" menu
        const menu = el("details", "item-menu");
        const menuButton = el("summary", "", "⋯");
        menuButton.title = "More actions";
        menuButton.setAttribute("aria-label", "More actions");
        const actions = el("div", "item-menu-list");
        menu.append(menuButton, actions);
        const closeMenu = () => { menu.open = false; };

        if (item.page.type === "svg") {
            const exportButton = el("button", "", "Export SVG");
            exportButton.type = "button";
            exportButton.addEventListener("click", () => { closeMenu(); exportPieceSVG(item); });
            actions.append(exportButton);
        } else {
            actions.append(el("span", "item-menu-note", "Export is only available for SVG pages."));
        }

        const fileInput = document.createElement("input");
        fileInput.type = "file";
        fileInput.accept = ".svg,image/svg+xml";
        fileInput.hidden = true;

        const importButton = el("button", "", "Import edited SVG");
        importButton.type = "button";
        importButton.addEventListener("click", () => { closeMenu(); fileInput.click(); });
        actions.append(importButton);

        row.append(handle, label, menu, copiesWrap, count, moves);

        const message = el("span", "import-message");

        fileInput.addEventListener("change", async () => {
            const file = fileInput.files[0];
            if (!file) return;
            try {
                await importPieceSVG(item, file);
            } catch (e) {
                message.textContent = e.message;
            }
            fileInput.value = "";
        });

        if (item.imported) {
            const revert = el("button", "", "Revert to original");
            revert.type = "button";
            revert.addEventListener("click", () => {
                closeMenu();
                overrides.delete(item.key);
                refreshPieces();
            });
            actions.append(revert);
            message.textContent = item.importedMissing.length
                ? `Using imported file: ${item.imported}. Not found in the file, so these won't update: ${item.importedMissing.join(", ")}.`
                : `Using imported file: ${item.imported}. Wording edits still update this page.`;
        }

        row.append(message, fileInput);
        box.append(row);
    });
}

// ------------------------------------------------------------
// Sheets
// ------------------------------------------------------------

const scheduleSheets = debounce(() => renderSheets(), 250);

function chunk(list, size) {
    const out = [];
    for (let i = 0; i < list.length; i += size) out.push(list.slice(i, i + size));
    return out;
}

function buildSheetPlan(items, grid, s) {
    const included = items.filter(i => i.include);

    if (s.mode === "proof") {
        return chunk(included.map(item => ({ item })), grid.perSheet);
    }

    return included.flatMap(item => {
        const n = Math.max(0, Math.round(item.copies)) + s.extra;
        return chunk(Array.from({ length: n }, () => ({ item })), grid.perSheet);
    });
}
// The page's real proportions from its SVG viewBox, drawn 600 px tall.
// Falls back to 400 x 600 for HTML pages or SVGs without a viewBox.
function artSize(element) {
    const vb = svgOf(element)?.viewBox?.baseVal;
    if (vb && vb.width > 0 && vb.height > 0) return { w: ART_H * vb.width / vb.height, h: ART_H };
    return { w: ART_W, h: ART_H };
}

// Width / height of the first page being printed (used for layout and the warning).
function printArtRatio() {
    const first = getPrintItems().find(i => i.include) || pieces[0];
    if (!first) return ART_W / ART_H;
    const a = artSize(first.element);
    return a.w / a.h;
}

// w, h: the card's size in inches (defaults to the settings' card size).
// A card that lies the other way from its artwork (a sideways response-card cell) gets the
// artwork turned a quarter turn, so it fills the card instead of shrinking.
function makeCardArt(element, s, w = s.cw, h = s.ch) {
    const art = artSize(element);
    const turn = w !== h && art.w !== art.h && (w > h) !== (art.w > art.h);
    if (!turn) return drawCardArt(element, s, w, h);

    // Lay the artwork out on an h × w card, then turn it clockwise into the w × h cell.
    const box = el("div", "print-card-art");
    const inner = drawCardArt(element, s, h, w);
    Object.assign(inner.style, {
        inset: "auto", left: "0", top: "0",
        width: h + "in", height: w + "in",
        transformOrigin: "0 0",
        transform: `translateX(${w}in) rotate(90deg)`
    });
    box.append(inner);
    return box;
}

// Every preview on this page is a copy of the same template page, so they share IDs.
// SVG looks an ID up across the whole page and takes the first match: curved text
// (<textPath href="#curve">), clip paths and gradients in one copy would then use another
// copy's shapes, often from a different page, and land in the wrong spot. Printing hides
// the other previews, which is why the printout was right. Each copy gets its own IDs.
let copyCount = 0;
const KEEP_IDS = new Set(["monogram-layer", "monogram-ui"]);
function uniqueIds(root) {
    const suffix = `__p${++copyCount}`;
    const map = new Map();
    const all = [root, ...root.querySelectorAll("*")];

    all.forEach(node => {
        // The monogram code finds its layer by these fixed IDs (monogram.js): keep them.
        if (!node.id || KEEP_IDS.has(node.id)) return;
        map.set(node.id, node.id + suffix);
        node.id += suffix;
    });
    if (!map.size) return root;

    const swapUrls = (text) => text.replace(/url\(\s*(['"]?)#([^'")\s]+)\1\s*\)/g,
        (m, q, id) => map.has(id) ? `url(${q}#${map.get(id)}${q})` : m);

    all.forEach(node => {
        [...(node.attributes || [])].forEach(attr => {
            const v = attr.value;
            if ((attr.localName === "href") && v.startsWith("#") && map.has(v.slice(1))) {
                attr.value = "#" + map.get(v.slice(1));
            } else if (v.includes("url(")) {
                attr.value = swapUrls(v);
            }
        });
        // <style> rules: url(#id) and #id selectors
        if (node.localName === "style") {
            node.textContent = swapUrls(node.textContent)
                .replace(/#([A-Za-z_][\w-]*)/g, (m, id) => map.has(id) ? "#" + map.get(id) : m);
        }
    });
    return root;
}

function drawCardArt(element, s, w, h) {
    const box = el("div", "print-card-art");
    const clone = uniqueIds(element.cloneNode(true));
    const art = artSize(element);

    const wpx = w * PX_PER_IN, hpx = h * PX_PER_IN;
    let sx, sy, left = 0, top = 0;

    if (s.fit === "stretch") {
        sx = wpx / art.w;
        sy = hpx / art.h;
    } else {
        sx = sy = Math.min(wpx / art.w, hpx / art.h);
        left = (wpx - art.w * sx) / 2;
        top = (hpx - art.h * sy) / 2;
    }

    Object.assign(clone.style, {
        position: "absolute", left: left + "px", top: top + "px",
        width: art.w + "px", height: art.h + "px",
        maxWidth: "none", aspectRatio: "auto", margin: "0", boxShadow: "none",
        transformOrigin: "0 0", transform: `scale(${sx}, ${sy})`
    });

    box.append(clone);
    return box;
}

function makeCropMarks(s, length) {
    const ns = "http://www.w3.org/2000/svg";
    const offset = 0.03;
    const svg = document.createElementNS(ns, "svg");

    svg.setAttribute("class", "crop-marks");
    svg.setAttribute("viewBox", `0 0 ${s.cw} ${s.ch}`);
    svg.style.width = s.cw + "in";
    svg.style.height = s.ch + "in";

    [[0, 0, -1, -1], [s.cw, 0, 1, -1], [0, s.ch, -1, 1], [s.cw, s.ch, 1, 1]].forEach(([x, y, dx, dy]) => {
        [
            [x + dx * offset, y, x + dx * (offset + length), y],
            [x, y + dy * offset, x, y + dy * (offset + length)]
        ].forEach(([x1, y1, x2, y2]) => {
            const line = document.createElementNS(ns, "line");
            line.setAttribute("x1", x1); line.setAttribute("y1", y1);
            line.setAttribute("x2", x2); line.setAttribute("y2", y2);
            line.setAttribute("stroke", "#000");
            line.setAttribute("stroke-width", "0.007");
            svg.appendChild(line);
        });
    });

    return svg;
}

function updatePreviewScale(s) {
    const container = $("#sheets");
    const available = ($(".sheets-scroll").clientWidth || 600) - 34;
    const scale = Math.min(1, available / (s.sw * PX_PER_IN));
    container.style.setProperty("--preview-scale", scale.toFixed(3));
}

function renderSheets() {
    updateMonoFitList();   // the monogram check in the print panel
    const s = getSettings();
    $("#pageSizeStyle").textContent = `@page { size: ${s.sw}in ${s.sh}in; margin: 0; }`;

    // In N-up mode the card size comes from the layout, so the inputs only display it.
    ["#cardW", "#cardH"].forEach(id => { $(id).disabled = !!s.layout; });

    // Response-card layouts fix the sheet, card size, margin and gap.
    const fixed = s.layout?.response || null;
    const isResponse = !!fixed;
    ["#sheetSize", "#sheetOrientation", "#sheetW", "#sheetH", "#sheetMargin", "#cardGap"]
        .forEach(id => { $(id).disabled = isResponse; });
    if (isResponse) {
        $("#cardW").value = fixed.cw;
        $("#cardH").value = fixed.ch;
    }

    const container = $("#sheets");
    container.replaceChildren();

    const summary = $("#layoutSummary");
    const warningsBox = $("#layoutWarnings");
    const warnings = [];

    document.querySelectorAll("[data-copies-for]").forEach(i => { i.disabled = s.mode === "proof"; });
    document.querySelectorAll("[data-sheets-for]").forEach(c => { c.textContent = ""; });

    if (!pieces.length) {
        container.append(el("p", "sheets-empty", "Load an order to see the print layout."));
        summary.textContent = "";
        warningsBox.textContent = "";
        return;
    }

    const grid = computeGrid(s);
    if (grid.perSheet < 1) {
        container.append(el("p", "sheets-empty", "The card does not fit on the sheet."));
        summary.textContent = "";
        warningsBox.textContent = "The card is larger than the printable area. Use a bigger sheet, a smaller card, or smaller margins.";
        return;
    }

    const items = getPrintItems();
    const plan = buildSheetPlan(items, grid, s);

    // Sheet count per page, shown beside each row.
    if (s.mode === "production") {
        items.forEach(item => {
            const span = document.querySelector(`[data-sheets-for="${CSS.escape(item.key)}"]`);
            if (!span || !item.include) return;
            const n = Math.max(0, Math.round(item.copies)) + s.extra;
            const sheets = Math.ceil(n / grid.perSheet);
            span.textContent = `${sheets} sheet${sheets === 1 ? "" : "s"}`;
        });
    }

    const totalSheets = `${plan.length} sheet${plan.length === 1 ? "" : "s"} total`;
    summary.textContent = isResponse
        ? `${fixed.cells.length} response cards (${fixed.size} in) per Letter sheet · ${totalSheets}. ${fixed.cutGuide}`
        : `${grid.cols} × ${grid.rows} = ${grid.perSheet} per sheet · ${totalSheets}`;

    // Warnings
    if (isResponse) {
        warnings.push(
            `The cards touch the ${fixed.cw === 4.25 ? "top, left and right" : "top and left"} edges of the sheet. ` +
            "Use a printer that prints borderless (edge to edge), or keep the artwork's important parts away from those edges."
        );
    }

    if (!isResponse && s.layout && (s.margin > 0 || s.gap > 0)) {
        warnings.push(
            `Each card prints at ${s.cw.toFixed(2)} × ${s.ch.toFixed(2)} in. For full-size cells ` +
            `(for example 4.25 × 5.5 in for 4-up on Letter), set the margin and gap to 0. Crop marks then won't show.`
        );
    }

        const artRatio = printArtRatio();
    if (isResponse) {
        // Sideways cells turn the artwork, so only the long-to-short proportion matters.
        const artLong = Math.max(artRatio, 1 / artRatio);
        const cardLong = fixed.cw / fixed.ch;
        if (Math.abs(cardLong - artLong) / artLong > 0.01) {
            warnings.push(
                `The artwork's proportions don't match the ${fixed.size} in response card. ` +
                `"Fit" leaves blank space and "Stretch" distorts it.`
            );
        }
    } else if (Math.abs(s.cw / s.ch - artRatio) / artRatio > 0.01) {
        const matching = (s.ch * artRatio).toFixed(2);
        warnings.push(
            `The artwork's proportions don't match the ${s.cw} × ${s.ch} in card. "Fit" leaves blank space and "Stretch" distorts it. ` +
            `For this artwork, a card ${s.ch} in tall is ${matching} in wide.`
        );
    }

    const room = Math.min(s.gap / 2, s.margin) - 0.03 - 0.01;
    const markLength = Math.min(0.15, room);
    if (isResponse) {
        if (s.marks) warnings.push(`Crop marks aren't used for ${fixed.cells.length}-up: the cards touch each other and the sheet edges. Cut by measuring (see the cut order above).`);
    } else if (s.marks && markLength < 0.04) {
        warnings.push("Crop marks need at least 0.1 in of gap between cards and 0.1 in of margin. They are hidden for now.");
    }

    let sheetsToDraw = plan;
    if (plan.length > MAX_SHEETS) {
        sheetsToDraw = plan.slice(0, MAX_SHEETS);
        warnings.push(`That is ${plan.length} sheets, so only the first ${MAX_SHEETS} are drawn and printed. Lower the copies and print in batches.`);
    }

    warningsBox.textContent = warnings.join("\n");

    // Draw
    const gridW = grid.cols * s.cw + (grid.cols - 1) * s.gap;
    const gridH = grid.rows * s.ch + (grid.rows - 1) * s.gap;
    const offX = (s.sw - gridW) / 2;
    const offY = (s.sh - gridH) / 2;

    sheetsToDraw.forEach((cards, sheetIndex) => {
        const sheet = el("div", "print-sheet");
        sheet.style.width = s.sw + "in";
        sheet.style.height = `calc(${s.sh}in - 0.5px)`;

        cards.forEach(({ item }, i) => {
            const card = el("div", "print-card");

            if (isResponse) {
                // Fixed cells against the sheet edges; sideways cells turn the artwork.
                const cell = grid.cells[i];
                card.style.left = cell.x + "in";
                card.style.top = cell.y + "in";
                card.style.width = cell.w + "in";
                card.style.height = cell.h + "in";
                card.append(makeCardArt(item.element, s, cell.w, cell.h));
                sheet.append(card);
                return;
            }

            const col = i % grid.cols;
            const row = Math.floor(i / grid.cols);

            card.style.left = (offX + col * (s.cw + s.gap)) + "in";
            card.style.top = (offY + row * (s.ch + s.gap)) + "in";
            card.style.width = s.cw + "in";
            card.style.height = s.ch + "in";

            card.append(makeCardArt(item.element, s));
            if (s.marks && markLength >= 0.04) card.append(makeCropMarks(s, markLength));
            sheet.append(card);
        });

        if (s.labels) {
            const names = s.mode === "proof"
                ? "Proof"
                : cards[0].item.label;
            const label = el("div", "sheet-label",
                `${order.reference} · ${names} · Sheet ${sheetIndex + 1} of ${sheetsToDraw.length}`);
            // Response cards: keep the label inside the scrap under the left strip.
            if (isResponse) Object.assign(label.style, {
                maxWidth: (fixed.cw - 0.35) + "in", overflow: "hidden",
                whiteSpace: "nowrap", textOverflow: "ellipsis"
            });
            sheet.append(label);
        }



            container.append(sheet);
    });
    // Measuring needs a visible element, so skip while the Sheets tab is hidden.
    // setView("sheets") calls renderSheets() again once it's shown.
    if (!$("#sheetsView").hidden) centerAnchoredText(container);
    updatePreviewScale(s);
}

function setView(name) {
    const sheets = name === "sheets";
    $("#pageView").hidden = sheets;
    $("#sheetsView").hidden = !sheets;
    $("#tabPage").classList.toggle("active", !sheets);
    $("#tabSheets").classList.toggle("active", sheets);

    if (sheets) renderSheets();
    else drawPageView();
}

// ------------------------------------------------------------
// Copy corrected data back out
// ------------------------------------------------------------

async function copyText(text, button) {
    const original = button.textContent;
    try {
        await navigator.clipboard.writeText(text);
        button.textContent = "Copied";
    } catch (e) {
        window.prompt("Copy this text:", text);
    }
    setTimeout(() => { button.textContent = original; }, 1500);
}

function correctedAddOns() {
    return sources.filter(s => s.type === "addon").map(src => {
        const a = {
            ...src.original,
            designId: src.designId,
            designTitle: src.design?.title ?? src.original.designTitle,
            quantity: src.quantity,
            wording: src.wording,
            customInfo: src.customInfo,
            fieldStyles: src.styles
        };
        // Added / removed lines and font choices, the same as the invitation's columns.
        // Left out when empty, so add-ons that never used them save exactly as before.
        const keep = (key, value, empty) => {
            if (!empty) a[key] = value;
            else delete a[key];
        };
        keep("extraLines", src.extraLines || [], !(src.extraLines || []).length);
        keep("removedFields", src.removedFields || [], !(src.removedFields || []).length);
        keep("fontMap", src.fontMap || {}, !Object.keys(src.fontMap || {}).length);
        keep("colorOption", src.colorOption || "", !src.colorOption);
        // Its monogram as it is now. Left as saved if it couldn't be loaded;
        // left out if it never had one and still doesn't.
        if (!src.monogramFailed) {
            const s = serializeMonogram(src.monogram);
            if (s || src.original.monogram) a.monogram = s;
        }
        return a;
    });
}

// ------------------------------------------------------------
// Full row: copy it, or save it back to the Orders sheet
// ------------------------------------------------------------

const cents = (n) => Math.round(n * 100) / 100;

// The columns this page can change, with their current values.
// Columns that couldn't be read when the order was loaded are left out, so they're never blanked.
function correctedValues({ prices = false } = {}) {
    const src = sources[0];
    const v = {
        "Quantity": src.quantity,
        "Format": selection.format || "",
        "Paper": selection.paper || "",
        "Design": selection.design || "",
        "Wording JSON": JSON.stringify(src.wording),
        "Add-ons JSON": JSON.stringify(correctedAddOns()),
        "Field Styles JSON": JSON.stringify(src.styles || {}),
        "Extra Lines JSON": JSON.stringify(src.extraLines || []),
        "Removed Fields JSON": JSON.stringify(src.removedFields || []),
        "Font Map JSON": JSON.stringify(src.fontMap || {}),
        "Monogram JSON": serializeMonogram(monogram)
    };

    if (prices) {
        const { total, missing } = computeCurrentPricing();
        if (missing) throw new Error("An add-on on this order isn't in the catalog, so the price can't be recalculated. Untick the price box to save without it.");
        const invTotal = calculateEstimate(invitation, selection, src.quantity);
        v["Estimated Order Total"] = cents(total);
        v["Add-on Total"] = cents(total - invTotal);
        v["Effective Price Per Invitation"] = src.quantity ? cents(total / src.quantity) : 0;
    }

    order.unreadable?.forEach(column => { delete v[column]; });
    return v;
}

// One cell for a tab-separated row (same rules as the order email's tsvCell_).
function tsvCell(value) {
    const s = value == null ? "" : String(value);
    return /[\t\r\n]/.test(s) || s.startsWith('"') ? '"' + s.replace(/"/g, '""') + '"' : s;
}

// The whole order row, in the sheet's column order, with this page's corrections.
function fullRowCells() {
    const header = order.header || ORDER_COLUMNS;
    const cells = order.cells || header.map(h => order.raw[h] ?? "");
    const values = correctedValues({ prices: $("#savePrices").checked });
    return header.map((h, i) => (Object.prototype.hasOwnProperty.call(values, h) ? values[h] : cells[i] ?? ""));
}

function setSaveStatus(text, kind = "") {
    const s = $("#saveStatus");
    s.textContent = text;
    s.classList.toggle("is-error", kind === "error");
    s.classList.toggle("is-ok", kind === "ok");
}

// The admin key lives only in this browser (the same one monograms use).
async function backend(body) {
    const res = await fetch(CONFIG.backendUrl, {
        method: "POST",
        headers: { "Content-Type": "text/plain;charset=utf-8" },   // avoids a CORS preflight
        body: JSON.stringify({ ...body, key: getReadKey() })
    });
    const j = await res.json();
    if (!j.ok && /authoris/i.test(j.error || "")) {
        try { localStorage.removeItem("monogramKey"); } catch { /* ignore */ }
        throw new Error("The access key was not accepted. Click again to enter it.");
    }
    return j;
}

async function saveToSheet(button, force = false) {
    if (!order?.reference) return;
    let values;
    try {
        values = correctedValues({ prices: $("#savePrices").checked });
    } catch (e) {
        setSaveStatus(e.message, "error");
        return;
    }

    // What the sheet held when this order was loaded, so edits made there since aren't lost.
    const expected = {};
    Object.keys(values).forEach(h => {
        if (Object.prototype.hasOwnProperty.call(order.raw, h)) expected[h] = order.raw[h];
    });

    button.disabled = true;
    setSaveStatus("Saving…");
    try {
        const j = await backend({ action: "orderSave", reference: order.reference, values, expected, force });

        if (j.conflict) {
            setSaveStatus("");
            const ok = confirm(
                "These columns were changed in the sheet after this order was loaded:\n\n  " +
                j.columns.join("\n  ") +
                "\n\nOverwrite them with what's on this page?"
            );
            if (ok) return saveToSheet(button, true);
            setSaveStatus("Not saved. Reload the order from the sheet to see the newer version.", "error");
            return;
        }
        if (!j.ok) throw new Error(j.error || "Save failed.");
        markSaved();

        // The sheet now matches this page: the next save compares against it.
        if (Array.isArray(j.row) && Array.isArray(j.header)) {
            const fresh = rowsToOrders(j.header, [j.row])[0];
            order.header = fresh.header;
            order.cells = fresh.cells;
            order.raw = fresh.raw;
            // Reopening it from the list shows what was just saved.
            const idx = sheetOrders.findIndex(o => o.reference === order.reference);
            if (idx >= 0) sheetOrders[idx] = fresh;
        } else {
            Object.entries(values).forEach(([h, v]) => { order.raw[h] = String(v); });
        }

        const time = new Date().toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
        setSaveStatus(
            (j.written.length ? `Saved ${order.reference} at ${time}: ${j.written.join(", ")}.` : `Nothing had changed. The sheet already matches (${time}).`) +
            (j.unknown?.length ? ` Not in the sheet, so skipped: ${j.unknown.join(", ")}.` : ""),
            "ok"
        );
        if (j.written.length) buildSummary();   // so "Change vs. saved estimate" uses the new estimate
    } catch (e) {
        setSaveStatus("Not saved: " + e.message, "error");
    } finally {
        button.disabled = false;
    }
}

// ------------------------------------------------------------
// Unsaved changes: compare what would be saved with what was loaded or last saved
// ------------------------------------------------------------

let savedSnapshot = null;

function snapshot() {
    if (!order || !sources.length) return null;
    try { return JSON.stringify(correctedValues()); } catch { return null; }
}

function hasUnsavedChanges() {
    if (!order || savedSnapshot === null) return false;
    return snapshot() !== savedSnapshot;
}

function updateSaveButton() {
    const button = $("#saveRow");
    const changed = hasUnsavedChanges();
    button.classList.toggle("has-changes", changed);
    button.title = changed ? "You have changes that aren't saved to the sheet yet" : "";
}

function markSaved() {
    savedSnapshot = snapshot();
    updateSaveButton();
}

// true = go ahead (nothing unsaved, or the user agreed to lose it)
function confirmDiscard() {
    if (!hasUnsavedChanges()) return true;
    return confirm(`${order.reference || "This order"} has changes that aren't saved to the sheet. Load another order and lose them?`);
}

// Any edit on the page: refresh the "unsaved" dot on the save button.
const checkUnsaved = debounce(updateSaveButton, 400);
["input", "change", "click"].forEach(type => document.addEventListener(type, checkUnsaved, true));

window.addEventListener("beforeunload", e => {
    if (!hasUnsavedChanges()) return;
    e.preventDefault();
    e.returnValue = "";
});

// ------------------------------------------------------------
// Load orders straight from the sheet
// ------------------------------------------------------------

let sheetOrders = [];   // newest first

function orderLabel(o) {
    const r = o.raw;
    const date = (r["Created"] || "").split(" ")[0];
    return [o.reference, r["Customer"], r["Invitation"], date].filter(Boolean).join(" — ");
}

function fillSheetPicker() {
    const picker = $("#sheetPicker");
    const words = $("#sheetSearch").value.toLowerCase().split(/\s+/).filter(Boolean);
    const current = order?.reference;

    const matches = sheetOrders.filter(o => {
        const r = o.raw;
        const text = [o.reference, r["Customer"], r["Email"], r["Phone"], r["Invitation"], r["Created"]].join(" ").toLowerCase();
        return words.every(w => text.includes(w));
    });

    picker.replaceChildren(new Option(
        matches.length ? `Choose an order (${matches.length})` : "No matching orders", ""));
    matches.forEach(o => picker.add(new Option(orderLabel(o), o.reference)));
    if (current && matches.some(o => o.reference === current)) picker.value = current;
}

async function loadOrdersFromSheet() {
    const button = $("#loadFromSheet");
    const status = $("#loadStatus");
    button.disabled = true;
    status.textContent = "Loading orders from the sheet…";
    try {
        const j = await backend({ action: "orderList" });
        if (!j.ok) throw new Error(j.error || "Could not load the orders.");

        sheetOrders = rowsToOrders(j.header, j.rows).filter(o => o.reference).reverse();
        $("#sheetPickerWrap").hidden = false;
        button.textContent = "Reload from sheet";
        fillSheetPicker();
        status.textContent = sheetOrders.length
            ? `${sheetOrders.length} order${sheetOrders.length === 1 ? "" : "s"} loaded, newest first.`
            : "The Orders sheet has no orders yet.";
        $("#sheetSearch").focus();
    } catch (e) {
        status.textContent = e.message;
    } finally {
        button.disabled = false;
    }
}

// ------------------------------------------------------------
// Wiring
// ------------------------------------------------------------

$("#loadFromSheet").addEventListener("click", loadOrdersFromSheet);
$("#sheetSearch").addEventListener("input", fillSheetPicker);
$("#sheetSearch").addEventListener("keydown", e => {
    // Enter opens the first match.
    if (e.key !== "Enter") return;
    e.preventDefault();
    const first = $("#sheetPicker").options[1];
    if (first) { $("#sheetPicker").value = first.value; $("#sheetPicker").dispatchEvent(new Event("change")); }
});
$("#sheetPicker").addEventListener("change", async e => {
    const o = sheetOrders.find(x => x.reference === e.target.value);
    if (!o) return;
    if (!confirmDiscard()) { e.target.value = order?.reference || ""; return; }
    $("#orderPickerWrap").hidden = true;   // the paste picker is for pasted rows
    try {
        await loadOrder(o);
    } catch (err) {
        $("#loadStatus").textContent = err.message;
    }
});

$("#copyRow").addEventListener("click", e => {
    if (!order) return;
    try {
        copyText(fullRowCells().map(tsvCell).join("\t"), e.currentTarget);
        setSaveStatus("Row copied. Click the order's first cell (Reference) in the sheet and paste.", "ok");
    } catch (err) {
        setSaveStatus(err.message, "error");
    }
});

$("#saveRow").addEventListener("click", e => saveToSheet(e.currentTarget));

// Online RSVP panel (print-rsvp.js). Changing the link name there changes the card's wording.
const rsvpPanel = mountRsvpPanel({
    backend,
    getOrder: () => order,
    getSources: () => sources,
    setSlug: async (src, slug) => {
        src.wording[SLUG_FIELD] = slug;
        updateRenderedWording(src.rendered, src.wording, src.styles || {}, src.extraLines || []);
        applyImportedWording(src);
        await applyOrderFonts(src);
        fillSourceBlock(src);   // so the line's box shows the new name
        drawPageView();
        scheduleSheets();
    }
});

function onSettingsChange() {
    // Response-card layouts use one sheet size, portrait: show that in the sheet controls too.
    const fixed = responseLayout();
    if (fixed) {
        $("#sheetSize").value = "Letter";
        $("#sheetOrientation").value = "portrait";
    }
    $$custom();
    saveSettings();
    renderSheets();
}

function $$custom() {
    const custom = $("#sheetSize").value === "Custom";
    document.querySelectorAll(".custom-size").forEach(l => { l.hidden = !custom; });
}

function showOrderPicker() {
    const wrap = $("#orderPickerWrap");
    const picker = $("#orderPicker");
    picker.replaceChildren();

    orders.forEach((o, i) => {
        picker.add(new Option(`${o.reference || "Row " + (i + 1)} — ${o.raw["Customer"] || ""}`, String(i)));
    });

    wrap.hidden = orders.length < 2;
}

$("#loadOrder").addEventListener("click", async () => {
    const status = $("#loadStatus");
    if (!confirmDiscard()) return;
    try {
        orders = parseOrders($("#orderPaste").value);
        showOrderPicker();
        await loadOrder(orders[0]);
    } catch (e) {
        status.textContent = e.message;
    }
});

$("#orderPicker").addEventListener("change", async e => {
    if (!confirmDiscard()) { e.target.value = String(Math.max(0, orders.indexOf(order))); return; }
    await loadOrder(orders[Number(e.target.value)]);
});

$("#prevPage").addEventListener("click", () => {
    activePiece = Math.max(0, activePiece - 1);
    drawPageView();
});

$("#nextPage").addEventListener("click", () => {
    activePiece = Math.min(pieces.length - 1, activePiece + 1);
    drawPageView();
});

$("#tabPage").addEventListener("click", () => setView("page"));
$("#tabSheets").addEventListener("click", () => setView("sheets"));

[...SAVED_INPUTS, ...SAVED_CHECKS, "cardW", "cardH"].forEach(id => {
    $("#" + id).addEventListener("input", onSettingsChange);
    $("#" + id).addEventListener("change", onSettingsChange);
});

$("#printButton").addEventListener("click", () => {
    if (!pieces.length) return;
    if ($("#sheetsView").hidden) setView("sheets");
    renderSheets();
    window.print();
});

window.addEventListener("resize", debounce(() => {
    if (order) updatePreviewScale(getSettings());
}, 150));

// Collapsible sections: click (or Enter / Space on) a section title to open or close it.
// The Print layout panel on the right always stays open.
const COLLAPSE_TITLES = ".control-section:not(#printSection) > h2, .source-block > .source-title, .field-page-section > h3";

function toggleSection(title) {
    const section = title.parentElement;
    const open = section.classList.toggle("is-open");
    title.setAttribute("aria-expanded", String(open));

    // Remember open pages, so they stay open when the wording is redrawn.
    const key = pageSectionKey(section);
    if (key) open ? openPageSections.add(key) : openPageSections.delete(key);

    // Text can't be measured while hidden: center the add-on pages' text once they show.
    if (open && section.querySelector(".addon-card")) centerAnchoredText(section);
}

document.addEventListener("click", e => {
    const title = e.target.closest(COLLAPSE_TITLES);
    if (!title) return;
    // A button or box inside a title does its own thing.
    const control = e.target.closest("button, input, select, textarea, a");
    if (control && title.contains(control)) return;
    toggleSection(title);
});
document.addEventListener("keydown", e => {
    if (e.key !== "Enter" && e.key !== " ") return;
    const title = e.target.closest?.(COLLAPSE_TITLES);
    if (!title) return;
    e.preventDefault();
    toggleSection(title);
});
// Close any open "⋯" page menu when clicking elsewhere.
document.addEventListener("click", e => {
    document.querySelectorAll(".item-menu[open]").forEach(m => {
        if (!m.contains(e.target)) m.open = false;
    });
});
document.querySelectorAll(".control-section:not(#printSection) > h2").forEach(h => {
    h.tabIndex = 0;
    h.setAttribute("role", "button");
    h.setAttribute("aria-expanded", String(h.parentElement.classList.contains("is-open")));
});

// Print layout panel: sticks like the preview. When it's taller than the window it moves with
// the page as you scroll down (until its bottom is in view) and up (until its top is in view).
(function stickyPrintPanel() {
    const panel = document.querySelector(".print-panel");
    if (!panel) return;
    const GAP = 20;   // same as the preview's top: 20px
    let top = GAP;
    let lastY = window.scrollY;

    function update() {
        const y = window.scrollY;
        const dy = y - lastY;
        lastY = y;

        // Not sticky on smaller screens (it sits under the other columns there).
        if (getComputedStyle(panel).position !== "sticky") { panel.style.top = ""; return; }

        // Lowest it may go: its bottom edge GAP above the window's bottom.
        const lowest = Math.min(GAP, window.innerHeight - panel.offsetHeight - GAP);
        top = Math.max(lowest, Math.min(GAP, top - dy));
        panel.style.top = top + "px";
    }

    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    new ResizeObserver(update).observe(panel);   // e.g. opening "More settings" or adding pages
})();

// Start up
loadSavedSettings();
$$custom();
setupZoomPreview({
    wrap: $("#largePreview").parentElement,
    getIndex: () => activePiece,
    getCount: () => pieces.length,
    goTo: (i) => { activePiece = i; drawPageView(); }
});

// The monogram for a source: the invitation's, or an add-on's own.
function monogramOf(src) {
    return src?.type === "addon" ? src.monogram : monogram;
}

// The panel edits the monogram of whatever page is shown: the invitation's, or the add-on's.
monogramPanel = mountMonogramPanel($("#monogramPanel"), {
    getSvg: () => $("#largePreview svg"),
    getMono: () => {
        const src = pieces[activePiece]?.src;
        if (src?.type !== "addon") return monogram;
        // An add-on without one can still get it: same file, no pages yet.
        if (!src.monogram && !src.monogramFailed) {
            const base = monogram || sources.find(s => s.monogram)?.monogram;
            if (base) src.monogram = { ...base, pages: {} };
        }
        return src.monogram;
    },
    setMono: (m) => {
        const src = pieces[activePiece]?.src;
        if (src?.type === "addon") src.monogram = m;
        else monogram = m;
    },
    getPage: () => {
        const p = pieces[activePiece];
        if (!p || p.imported || p.page.type !== "svg") return -1;
        if (p.src.type === "addon" && p.src.monogramFailed) return -1;
        return p.pageIndex;
    },
    getPageLabel: (i) => {
        const src = pieces[activePiece]?.src;
        return src?.type === "addon"
            ? src.rendered?.pages[i]?.page.label || `Page ${i + 1}`
            : invitation?.pages[i]?.label || `Page ${i + 1}`;
    },
    redraw: () => refreshPieces(),
    onChange: () => { applyMonogramEverywhere(); updateMonoFitList(); scheduleSheets(); },
    allowUpload: false
});
// The font picker only touches invitation pages (not add-ons or imported SVGs).
function invitationPreviewSvgs() {
    const out = [];
    const thumbs = document.querySelectorAll("#pageThumbs .thumb-frame");
    pieces.forEach((p, i) => {
        if (p.src.type !== "invitation" || p.imported) return;
        const svg = svgOf(thumbs[i]);
        if (svg) out.push(svg);
    });
    const active = pieces[activePiece];
    if (active && active.src.type === "invitation" && !active.imported) {
        const svg = $("#largePreview svg");
        if (svg) out.push(svg);
    }
    return out;
}

fontSlot = document.createElement("div");
$("#optionControls").append(fontSlot);
// The size and spacing controls expect the editor's shape: { rendered, fieldStyles }.
// This points them at the loaded order's invitation.
const invitationState = {
    get rendered() { return sources[0]?.rendered; },
    get fieldStyles() { return sources[0]?.styles || {}; }
};

// Redraws the invitation after a size or spacing change from the Fonts menu.
// final = false while a slider is still being dragged.
async function redrawFromFonts(final = true) {
    await redrawSource(sources[0], final);
}

// Redraws one source (the invitation or an add-on) after a color, size or spacing change.
// final = false while a slider or color picker is still being dragged.
async function redrawSource(src, final = true) {
    if (!src?.rendered) return;
    updateRenderedWording(src.rendered, src.wording, src.styles, src.extraLines || []);
    applyImportedWording(src);
    await applyOrderFonts(src);
    drawPageView();
    if (final) {
        fillSourceBlock(src);   // so each line's Advanced size box and swatches show the change
        updateSaveButton();
    }
    scheduleSheets();
}
fontPanel = createFontPanel({
    host: fontSlot,
    layout: "dropdown",
    label: "Text style",
        onPageUse: (file) => {
        const i = pieces.findIndex((p) => p.src.type === "invitation" && p.page.file === file);
        if (i >= 0 && i !== activePiece) {
            activePiece = i;
            drawPageView();
        }
    },
    getSvgs: invitationPreviewSvgs,
    // Always reads the currently loaded order's font map.
    state: {
        get fontMap() { return sources[0]?.fontMap; },
        set fontMap(v) { if (sources[0]) sources[0].fontMap = v; }
    },
    isLocked: (node) => {
        const id = node.closest("[data-field]")?.dataset.field;
        return !!(id && sources[0]?.styles?.[id]?.fontFamily);
    },
    onChange: async () => {
        await applyOrderFonts(sources[0]);   // update the pages that get printed
        drawPageView();
        scheduleSheets();
    },
    sizeControl: fontSizeControl(invitationState, () => redrawFromFonts(true)),
    spacingControl: fontSpacingControl(invitationState, (final) => redrawFromFonts(final)),
    roomControl: fontRoomControl(invitationState, (final) => redrawFromFonts(final)),
});

document.fonts?.addEventListener?.("loadingdone", () => {
    ["#largePreview", "#pageThumbs"].forEach((s) => {
        const el = document.querySelector(s);
        if (el) centerAnchoredText(el);
    });
});
// ------------------------------------------------------------
// Date & times picker (the same one customers use).
// Fills the date and time lines on the invitation and every add-on.
// ------------------------------------------------------------

const pickerTargets = new Map();   // picker id -> { src, fieldId }

function autofillTargets() {
    pickerTargets.clear();
    const out = [];
    sources.forEach((src) => {
        if (!src.rendered) return;
        const removed = src.removedFields || [];
        const extras = src.extraLines || [];
        src.rendered.fields.forEach((f) => {
            if (removed.includes(f.id) || extras.some((e) => e.id === f.id)) return;
            const template = f.occurrences.map((o) => o.node?.getAttribute?.("data-autofill")).find(Boolean);
            if (!template) return;
            const id = src.type === "invitation" ? f.id : `${src.id.replace(/\W/g, "_")}__${f.id}`;
            pickerTargets.set(id, { src, fieldId: f.id });
            out.push({
                id,
                label: src.type === "invitation" ? f.label : `${src.title}: ${f.label}`,
                maxLength: f.maxLength,
                template
            });
        });
    });
    return out;
}

const pickerSlot = document.createElement("div");
$("#fieldControls").before(pickerSlot);

const eventPicker = mountEventPicker({
    container: pickerSlot,
    getTargets: autofillTargets,
    setField: (id, value) => {
        const t = pickerTargets.get(id);
        if (!t) return;
        t.src.wording[t.fieldId] = value;
        const input = t.src.block?.querySelector(`[data-field="${CSS.escape(t.fieldId)}"]`);
        if (input) input.value = value;   // only there if its hidden fields are shown
    },
    onApplied: async () => {
        for (const src of sources) {
            if (!src.rendered) continue;
            updateRenderedWording(src.rendered, src.wording, src.styles, src.extraLines || []);
            applyImportedWording(src);
            await applyOrderFonts(src);
        }
        drawPageView();
        scheduleSheets();
    },
    timeRanges: { shacharis: { start: "06:00", end: "11:45", step: 15 } }
});
try {
    store = await getStoreData();

    try {
        addOnCatalog = await loadAddOnData();
    } catch (e) {
        console.warn("Add-on catalog unavailable:", e);
    }

    $("#loadOrder").disabled = false;
    $("#loadFromSheet").disabled = false;
    $("#loadStatus").textContent = addOnCatalog
        ? "Ready. Load orders from the sheet, or paste an order row."
        : "Ready, but the add-on catalog could not be loaded, so add-on pages won't preview.";
} catch (e) {
    $("#loadStatus").textContent = "Could not load the catalog: " + e.message;
}

// Draws each source's monogram into its page elements and thumbnails. Safe to call repeatedly.
// The page elements are what the sheets copy, so this is also what prints.
function applyMonogramEverywhere() {
    const thumbs = document.querySelectorAll("#pageThumbs .thumb-frame");
    pieces.forEach((p, i) => {
        if (p.imported) return;   // imported SVGs are left alone
        const m = monogramOf(p.src);
        const svg = svgOf(p.element);
        if (svg) renderMonogram(svg, m, p.pageIndex);
        const thumb = svgOf(thumbs[i]);
        if (thumb) renderMonogram(thumb, m, p.pageIndex);
    });
}

// ------------------------------------------------------------
// Monogram past the printable edge (¼" from the card's edges, see safe-area.js)
// Customers may place it past the line (files often have blank space around the artwork);
// only its visible part counts. Shown here with one-click fixes.
// ------------------------------------------------------------

// Lists every page whose monogram goes past the line, in the print panel beside the layout
// warnings, each with one-click fixes. Checks the pages that get printed.
//   Move inside / Shrink to fit         the monogram only
//   Shrink wording to fit               monogram moved inside; wording shrinks to clear it
//   Shrink wording and monogram to fit  everything smaller toward the card's centre
// The wording fixes are saved as line sizes and spacing (Field Styles); Undo puts back the last fix.

function updateMonoFitList() {
    let box = $("#monoFitBox");
    if (!box) {
        box = el("div", "mono-fit-box");
        box.id = "monoFitBox";
        box.setAttribute("role", "status");
        box.style.cssText = "margin:10px 0;padding:10px 12px;border:1px solid #e3b3b3;border-radius:6px;" +
            "background:#fff6f6;color:#8a2323;font-size:14px;line-height:1.4";
        $("#layoutWarnings").before(box);
    }

    const over = pieces
        .filter(p => !p.imported && monogramOf(p.src))
        .map(p => ({ p, o: monogramOverflowIn(svgOf(p.element)) }))
        .filter(x => x.o);

    // The monogram's printed width on each page it's on.
    const sizes = monogramSizes(monogramPages());
    const inches = sizes.map(x => x.inches);
    const sizesDiffer = sizes.length > 1 && Math.max(...inches) / Math.min(...inches) > 1.01;

    box.replaceChildren();
    const show = over.length > 0 || sizesDiffer || !!fitUndo;
    box.hidden = !show;
    box.style.display = show ? "" : "none";
    if (!show) return;
    // Red only for a monogram past the edge; different sizes are just a note.
    Object.assign(box.style, over.length
        ? { borderColor: "#e3b3b3", background: "#fff6f6", color: "#8a2323" }
        : { borderColor: "#e5dfd4", background: "#faf8f3", color: "#3d4a57" });

    const button = (text, title, onClick) => {
        const b = el("button", "", text);
        b.type = "button";
        b.title = title;
        b.addEventListener("click", onClick);
        return b;
    };

    if (over.length) box.append(el("strong", "", "Monogram past the printable edge"));
    over.forEach(({ p, o }) => {
        const row = el("div", "");
        row.style.cssText = "display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin-top:8px";
        row.append(el("span", "", `${p.shortLabel}: ${o.sides.join(" and ")}`));
        row.append(
            button("Move inside", "Slide the monogram in just far enough (same size)",
                () => applyFit(p, "Moved the monogram inside", (m, svg) => fitMonogram(svg, m, p.pageIndex, "move"))),
            button("Shrink to fit", "Make the monogram smaller toward the side that's inside",
                () => applyFit(p, "Made the monogram smaller", (m, svg) => fitMonogram(svg, m, p.pageIndex, "shrink"))),
            button("Shrink wording to fit", "Move the monogram inside, then move the wording into the free space (shrinking only if it has to) so it clears the monogram",
                () => applyFit(p, "", (m) => {
                    const r = makeRoomForMonogram(p.src, p.pageIndex, m);
                    if (!r) return false;
                    if (!r.clear) return "Moved the monogram inside. The wording can't shrink enough to clear it " +
                        "(it may be set behind the wording), so the wording was left as it was.";
                    const dist = Math.abs(r.moved) >= 0.5
                        ? ` moved the wording ${r.moved > 0 ? "down" : "up"}` : "";
                    const size = r.s < 1 ? ` made it ${Math.round(r.s * 100)}% of its size` : "";
                    if (!dist && !size) return "Moved the monogram inside. It already clears the wording.";
                    return `Moved the monogram inside,${dist}${dist && size ? " and" : ""}${size}.`;
                })),
            button("Shrink wording and monogram to fit", "Move everything together into the free space (shrinking only if it has to), keeping the layout",
                () => applyFit(p, "", (m) => {
                    const r = shrinkAllToFit(p.src, p.pageIndex, m);
                    if (!r) return false;
                    const dist = Math.abs(r.moved) >= 0.5 ? `Moved the wording and monogram ${r.moved > 0 ? "down" : "up"}` : "";
                    const size = r.s < 0.999 ? `made ${dist ? "them" : "the wording and monogram"} ${Math.round(r.s * 100)}% of their size` : "";
                    return dist && size ? `${dist} and ${size}.` : dist ? `${dist}.` : `${size.charAt(0).toUpperCase()}${size.slice(1)}.`;
                }))
        );
        box.append(row);
    });

    if (sizesDiffer) {
        const head = el("strong", "", "Monogram sizes differ");
        head.style.cssText = "display:block;margin-top:" + (over.length ? "12px" : "0");
        box.append(head);
        const row = el("div", "");
        row.style.cssText = "display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin-top:6px";
        row.append(
            el("span", "", sizes.map(x => `${x.label} ${x.inches.toFixed(2)}″`).join(" · ")),
            button("Shrink to match", "Make every page's monogram the size of the smallest",
                () => applyMatchSizes("shrink")),
            button("Grow to match", "Grow every page's monogram toward the largest, as far as every page has room without covering the wording or crossing the margin",
                () => applyMatchSizes("grow"))
        );
        box.append(row);
    }

    if (fitUndo) {
        const row = el("div", "");
        row.style.cssText = "display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin-top:10px;color:#3d4a57";
        row.append(el("span", "", fitUndo.text), button("Undo", "Put back how it was before this fix", undoFit));
        box.append(row);
    }
}

// Runs one fix on a page. fix(mono, svg) returns false (nothing done), true, or a message.
async function applyFit(p, doneText, fix) {
    const src = p.src;
    const m = monogramOf(src);
    const svg = svgOf(p.element);
    if (!m || !svg) return;
    const before = {
        src,
        styles: JSON.parse(JSON.stringify(src.styles || {})),
        placements: [{ mono: m, page: p.pageIndex, placement: { ...(m.pages[p.pageIndex] || {}) } }]
    };
    const result = fix(m, svg);
    if (!result) return;
    if (!src.styles) src.styles = {};
    fitUndo = { ...before, after: JSON.stringify(src.styles), text: `${p.shortLabel}: ${typeof result === "string" ? result : doneText}.`.replace(/\.\.$/, ".") };
    await redrawAfterFit(src);
}

async function undoFit() {
    const u = fitUndo;
    if (!u) return;
    if (u.src && JSON.stringify(u.src.styles || {}) !== u.after &&
        !confirm("Line sizes or spacing were changed after this fix. Undo will put those back too. Continue?")) return;
    if (u.src) u.src.styles = u.styles;
    u.placements.forEach(({ mono, page, placement }) => {
        if (mono.pages[page]) Object.assign(mono.pages[page], placement);
    });
    fitUndo = null;
    if (u.src) await redrawAfterFit(u.src);
    else { drawPageView(); scheduleSheets(); updateSaveButton(); }
}

// Every page that carries a monogram (the invitation's pages and add-ons'), for size matching.
function monogramPages() {
    return pieces
        .filter(p => !p.imported && monogramOf(p.src)?.pages?.[p.pageIndex])
        .map(p => ({ svg: svgOf(p.element), mono: monogramOf(p.src), page: p.pageIndex, label: p.shortLabel }))
        .filter(x => x.svg);
}

function applyMatchSizes(how) {
    const items = monogramPages();
    const placements = items.map(({ mono, page }) => ({ mono, page, placement: { ...mono.pages[page] } }));
    const r = matchMonogramSizes(items, how);
    if (!r || !r.changed) return;
    const why = r.limitedBy ? ` (as big as it fits on ${r.limitedBy} without covering the wording or crossing the margin)` : "";
    fitUndo = { placements, text: `Made the monogram ${r.inches.toFixed(2)}″ wide on ${items.length} pages${why}.` };
    drawPageView();      // redraws every page's monogram, and this list
    scheduleSheets();
    updateSaveButton();  // a change to save to the sheet
}

async function redrawAfterFit(src) {
    updateRenderedWording(src.rendered, src.wording, src.styles || {}, src.extraLines || []);
    applyImportedWording(src);
    await applyOrderFonts(src);
    fillSourceBlock(src);   // so each line's Advanced size box shows the new size
    drawPageView();         // redraws the monogram on every copy of the page, and this list
    scheduleSheets();
    updateSaveButton();     // a change to save to the sheet
}

// A monogram file finished measuring: the list may change.
document.addEventListener("monogram:ink", () => {
    updateMonoFitList();
    scheduleSheets();
});

// The dashed printable area over the page preview, while the monogram is past it.
// (The wording is already fitted by centerAnchoredText in drawPageView.)
watchSafeArea({
    containers: [$("#largePreview")],
    fit: false,
    needsGuide: (svg) => {
        const p = pieces[activePiece];
        return !!(p && !p.imported && monogramOf(p.src) && monogramOverflowIn(svg));
    }
});

