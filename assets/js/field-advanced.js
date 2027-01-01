//field-advanced
import {
    openFontPicker, closeFontPicker, createWeightSelect,
    ensureFontLoaded, fontDisplayName, isLocalFont, ensureSuggestionList, textLanguage
} from "./font-picker.js";
import { buildLineSpacingControls } from "./text-spacing.js";
import { clearPageSizes, clearPageProps } from "./field-discovery.js";
import { getLineHost, lineWords, wordPieces } from "./line-manager.js";
import { boxInSvg } from "./safe-area.js";
 
// Kept for compatibility if used elsewhere.
export const ADVANCED_FONTS = [
    "Frank Ruhl Libre", "David Libre", "Miriam Libre", "Heebo", "Assistant",
    "Rubik", "Alef", "Secular One", "Suez One", "Noto Serif Hebrew",
    "Cormorant Garamond", "DM Sans"
];
 
function toHex(color) {
    if (/^#[0-9a-f]{6}$/i.test(color)) return color;
    if (/^#[0-9a-f]{3}$/i.test(color))
        return "#" + [...color.slice(1)].map(c => c + c).join("");
    return "#000000";
}
 
/**
 * palette (optional):
 *   undefined / null -> free color picker (print page, unlimited designs)
 *   []               -> no color choice (e.g. "Black")
 *   ["#..", ...]     -> swatches: the template's original color + these colors only
 */
export function createAdvancedControls(field, styles, onChange, designOption = "", palette = null, getCardFont = null) {
    const limited = Array.isArray(palette);
    const showColor = limited
        ? palette.length > 0
        : String(designOption).trim().toLowerCase() !== "black";
    const defaults = field.styleDefaults || {};
 
    const toggle = document.createElement("button");
    toggle.type = "button";
    toggle.className = "field-advanced-link";
    toggle.textContent = "Advanced ▾";
    toggle.setAttribute("aria-expanded", "false");
    toggle.setAttribute("aria-label", `Advanced styling for ${field.label}`);
 
    const panel = document.createElement("div");
    panel.className = "field-advanced";
    panel.hidden = true;
 
    // tag "div" for rows holding buttons, so clicking the row name doesn't press one.
    function row(text, control, tag = "label") {
        const wrap = document.createElement(tag);
        wrap.className = "field-advanced-row";
        const span = document.createElement("span");
        span.textContent = text;
        wrap.append(span, control);
        panel.appendChild(wrap);
        return wrap;
    }
 
    function writeStyles(next) {
        Object.keys(next).forEach(k => {
            if (next[k] === "" || next[k] == null) delete next[k];
        });
        if (Object.keys(next).length) styles[field.id] = next;
        else delete styles[field.id];
    }
 
    function update(patch) {
        // A size set here is for every page, so it replaces any page-only sizes.
        if ("fontSize" in patch) clearPageSizes(styles, field.id);
        writeStyles({ ...(styles[field.id] || {}), ...patch });
        toggle.classList.toggle("has-overrides", field.id in styles);
        onChange();
    }
 
    // Color
    let showColorValue = () => {};
 
    if (limited) {
        const swatches = document.createElement("div");
        swatches.className = "color-swatches";
        swatches.setAttribute("role", "group");
        swatches.setAttribute("aria-label", `Color for ${field.label}`);
 
        const choices = [
            { value: "", color: toHex(defaults.color), title: "Original color" },
            ...palette.map((c, i) => ({ value: c, color: c, title: `Color ${i + 1}` }))
        ];
 
        const buttons = choices.map(choice => {
            const b = document.createElement("button");
            b.type = "button";
            b.className = "color-swatch";
            b.style.background = choice.color;
            b.title = choice.title;
            b.setAttribute("aria-label", choice.title);
            b.addEventListener("click", () => {
                update({ color: choice.value });
                showColorValue(choice.value);
            });
            swatches.appendChild(b);
            return { b, value: choice.value };
        });
 
        showColorValue = (value) => {
            const cur = String(value || "").toLowerCase();
            buttons.forEach(({ b, value: v }) =>
                b.setAttribute("aria-pressed", String(v.toLowerCase() === cur)));
        };
        showColorValue("");
 
        const colorRow = row("Color", swatches, "div");
        colorRow.style.display = showColor ? "" : "none";
    } else {
        const color = document.createElement("input");
        color.type = "color";
        color.value = toHex(defaults.color);
        color.addEventListener("input", () => update({ color: color.value }));
 
        showColorValue = (value) => { color.value = toHex(value || defaults.color); };
 
        const colorRow = row("Color", color);
        colorRow.style.display = showColor ? "" : "none";
    }
 
    // ───── Font: the same picker as the card's Fonts panel ─────
        // The template's font for this line, e.g. "Frank Ruhl Libre" (not "Frank Ruhl Libre, serif").
    const cleanFont = (f) => (/var\(/.test(f || "") ? "" : String(f || "").split(",")[0].replace(/["']/g, "").trim());
    const templateFont = cleanFont(defaults.fontFamily);

    // The font this line follows when it has none of its own: the template's, or the one
    // picked for it in "Text style".
    const cardFont = () => cleanFont(getCardFont?.(field, templateFont)) || templateFont;
    const cardFontLabel = () => {
        const f = cardFont();
        if (!f) return "Card font";
        return `${fontDisplayName(f)} (${f === templateFont ? "original" : "card font"})`;
    };
    const lineSample = String(field.defaultValue || field.label || "")
        .replace(/\s+/g, " ").trim().slice(0, 40);
 
    const fontControls = document.createElement("div");
    fontControls.className = "field-advanced-font-controls";
 
    const fontBtn = document.createElement("button");
    fontBtn.type = "button";
    fontBtn.className = "font-dd-btn";
    fontBtn.setAttribute("aria-haspopup", "dialog");
    fontBtn.setAttribute("aria-expanded", "false");
    fontBtn.setAttribute("aria-label", `Font for ${field.label}`);
 
    const weights = createWeightSelect({
        label: `Weight for ${field.label}`,
        onPick: (name) => setFont(name),
        onPreview: (name) => {
            // First hover in this menu: remember the line's styles so they can be put back.
            if (!previewing) before = styles[field.id] ? { ...styles[field.id] } : null;
            previewFont(name);
        },
        onUnpreview: () => endPreview()
    });
 
    const fontPick = document.createElement("div");
    fontPick.className = "font-dd";
    fontPick.append(fontBtn, weights.el);
 
    // "" = no font of its own: the line follows the card (template + Fonts panel).
    function showFont(name) {
        fontBtn.textContent = `${name ? fontDisplayName(name) : cardFontLabel()} ▾`;
        const shown = name || cardFont();
        fontBtn.style.fontFamily = shown ? `"${shown}"` : "";
        weights.set(name || "");
    }
 
    // Hover preview: puts the font on this line without saving it.
    let before = null;      // this line's styles when the picker opened
    let previewing = false;
    function previewFont(name) {
        previewing = true;
        writeStyles({ ...(before || {}), fontFamily: name });
        onChange();
    }
    function endPreview() {
        if (!previewing) return;
        previewing = false;
        if (before) styles[field.id] = { ...before };
        else delete styles[field.id];
        onChange();
    }
 
    const fontStatus = document.createElement("span");
    fontStatus.className = "field-advanced-font-status";
 
    async function setFont(name) {
        fontStatus.textContent = name ? "Loading font..." : "";
        if (name) {
            try {
                await ensureFontLoaded(name);
            } catch (error) {
                console.warn("Could not load font:", name, error);
                fontStatus.textContent = "Could not load this font. This font may not be supported. Check its name.";
                endPreview();
                return false;
            }
        }
        previewing = false;
        update({ fontFamily: name });
        fontStatus.textContent = "";
        showFont(name);
        return true;
    }
 
    fontBtn.addEventListener("click", () => {
        if (fontBtn.getAttribute("aria-expanded") === "true") return closeFontPicker();
        before = styles[field.id] ? { ...styles[field.id] } : null;
        openFontPicker({
            anchor: fontBtn,
            current: styles[field.id]?.fontFamily || "",
            original: cardFont(),
            originalLabel: cardFontLabel(),
            sampleText: lineSample || undefined,
            title: `Choose a font for ${field.label}`,
            // Open on the language of what the line says now (mixed text shows all languages).
            lang: textLanguage(field.occurrences?.[0]?.node?.textContent || field.defaultValue || ""),
            onPreview: previewFont,
            onUnpreview: endPreview,
            onChoose: (name) => { showGoogle(false); setFont(name); },
            onGoogle: () => { showGoogle(true); fontInput.focus(); }
        });
    });
 
    // ───── Google font by name (shown from the picker's footer, or for a saved Google font) ─────
    ensureSuggestionList();
 
    const googleWrap = document.createElement("div");
    googleWrap.className = "field-advanced-font-google";
 
    const fontInputWrap = document.createElement("div");
    fontInputWrap.className = "field-advanced-font-input-wrap";
 
    const fontInput = document.createElement("input");
    fontInput.type = "text";
    fontInput.placeholder = "Enter Google Font name";
    fontInput.autocomplete = "off";
    fontInput.spellcheck = false;
    fontInput.setAttribute("list", "gf-list");
 
    fontInputWrap.appendChild(fontInput);
 
    // Google Fonts search button
    const searchButton = document.createElement("button");
    searchButton.type = "button";
    searchButton.className = "field-advanced-font-search";
    searchButton.title = "Browse Google Fonts";
    searchButton.setAttribute("aria-label", "Browse Google Fonts");
 
    searchButton.innerHTML = `
        <svg viewBox="0 0 24 24" aria-hidden="true">
            <circle cx="10.5" cy="10.5" r="6.5"></circle>
            <path d="m16 16 5 5"></path>
        </svg>
    `;
 
    fontInputWrap.appendChild(searchButton);
 
    // Open actual Google Fonts in a separate popup
    searchButton.addEventListener("click", () => {
        const width = 1100;
        const height = 800;
 
        const left = Math.max(0, (window.screen.width - width) / 2);
        const top = Math.max(0, (window.screen.height - height) / 2);
 
        const popup = window.open(
            "https://fonts.google.com/",
            "GoogleFontsPicker",
            `width=${width},height=${height},left=${left},top=${top},resizable=yes,scrollbars=yes`
        );
 
        if (popup) {
            popup.focus();
        } else {
            window.open("https://fonts.google.com/", "_blank");
        }
 
        fontInput.focus();
    });
 
    const applyFontButton = document.createElement("button");
    applyFontButton.type = "button";
    applyFontButton.textContent = "Apply";
    applyFontButton.className = "field-advanced-font-apply";
 
    const fontLink = document.createElement("a");
    fontLink.href = "https://fonts.google.com/";
    fontLink.target = "_blank";
    fontLink.rel = "noopener noreferrer";
    fontLink.textContent = "Open Google Fonts";
    fontLink.className = "field-advanced-font-link";
 
    const showGoogle = (on) => {
        googleWrap.hidden = !on;
        googleWrap.style.display = on ? "" : "none";
    };
 
    async function applyFont() {
        const family = fontInput.value.trim();
 
        if (!family) {
            fontStatus.textContent = "Enter a font name first.";
            return;
        }
 
        applyFontButton.disabled = true;
        try {
            if (await setFont(family)) fontStatus.textContent = "Font applied!";
        } finally {
            applyFontButton.disabled = false;
        }
    }
 
    applyFontButton.addEventListener("click", applyFont);
 
    fontInput.addEventListener("keydown", event => {
        if (event.key === "Enter") {
            event.preventDefault();
            applyFont();
        }
    });
 
    googleWrap.append(fontInputWrap, applyFontButton, fontLink);
    fontControls.append(fontPick, googleWrap, fontStatus);
 
    row("Font", fontControls, "div");
 
    // Size
    const size = document.createElement("input");
    size.type = "number";
    size.min = "6";
    size.max = "200";
    size.step = "1";
    // The template's size, greyed out, until the customer changes it.
    size.placeholder = defaults.fontSize ? String(defaults.fontSize) : "Default";
    size.title = defaults.fontSize ? `Template size: ${defaults.fontSize}` : "Template size";
 
    size.className = "size-stepper-input";
    size.setAttribute("aria-label", "Font size");

    size.addEventListener("input", () =>
        update({ fontSize: size.value ? Number(size.value) : "" })
    );

    // − / + buttons around the box. Each click changes the size by 1 (holding the button
    // keeps going). The first click starts from the template's size, so nothing jumps.
    const SIZE_MIN = 6, SIZE_MAX = 200;
    const currentSize = () =>
        Number(size.value) || Number(defaults.fontSize) || 12;

    function stepSize(dir) {
        const now = currentSize();
        // From a size like 14.5, the first step lands on a whole number (15 or 14).
        const next = dir > 0 ? Math.floor(now) + 1 : Math.ceil(now) - 1;
        const clamped = Math.min(SIZE_MAX, Math.max(SIZE_MIN, next));
        if (clamped === Number(size.value)) return;
        size.value = clamped;
        update({ fontSize: clamped });
    }

    function stepButton(dir, label, text) {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "size-stepper-btn";
        b.textContent = text;
        b.title = label;
        b.setAttribute("aria-label", label);

        let wait = null, repeat = null;
        const stop = () => { clearTimeout(wait); clearInterval(repeat); wait = repeat = null; };

        b.addEventListener("pointerdown", (e) => {
            if (e.button !== 0) return;
            e.preventDefault();               // keep focus where it is (no keyboard pop-up on phones)
            stepSize(dir);
            wait = setTimeout(() => { repeat = setInterval(() => stepSize(dir), 90); }, 450);
        });
        ["pointerup", "pointerleave", "pointercancel"].forEach((ev) => b.addEventListener(ev, stop));

        // Keyboard: Enter / Space press the button once.
        b.addEventListener("click", (e) => { if (e.detail === 0) stepSize(dir); });
        return b;
    }

    const sizeStepper = document.createElement("div");
    sizeStepper.className = "size-stepper";
    sizeStepper.append(
        stepButton(-1, "Smaller", "\u2212"),
        size,
        stepButton(1, "Bigger", "+")
    );

    row("Size", sizeStepper, "div");
    
        // Case (lines with English text). Unset = as typed; name lines still start each word
    // with a capital (see text-case.js).
    const CASES = [
        ["", "As typed", "As typed"],
        ["upper", "ABC", "ALL CAPS"],
        ["title", "Abc", "Title Case"],
        ["lower", "abc", "lowercase"]
    ];
    let showCase = () => {};
    if (textLanguage(field.defaultValue || "") !== "he") {
        const caseBox = document.createElement("div");
        caseBox.className = "case-choices";
        caseBox.setAttribute("role", "group");
        caseBox.setAttribute("aria-label", `Letter case for ${field.label}`);

        const caseButtons = CASES.map(([value, text, title]) => {
            const b = document.createElement("button");
            b.type = "button";
            b.textContent = text;
            b.title = title;
            b.setAttribute("aria-label", title);
            b.addEventListener("click", () => {
                clearPageProps(styles, field.id, ["textCase"]);
                update({ textCase: value });   // "" removes it
                showCase(value);
            });
            caseBox.append(b);
            return [b, value];
        });

        showCase = (v) => caseButtons.forEach(([b, value]) =>
            b.setAttribute("aria-pressed", String(value === (v || ""))));
        row("Case", caseBox, "div");
    }

    // Spacing (letter + word). Untouched = follows the card's spacing.
    const spacing = buildLineSpacingControls(field, styles, () => {
        toggle.classList.toggle("has-overrides", field.id in styles);
        onChange();
    });
    row("Spacing", spacing.el, "div");
    
        // Space above / below this line. Only for lines the page can reflow (SVG <text> lines).
    const GAPS = { spaceBefore: "Space above", spaceAfter: "Space below" };
    let gaps = null;

    // Split: any line with more than one word can be split into pieces that move on their own,
    // between its parts ("Tzipi" | " and") or inside one part ("RABBI AND DR." | "YISRO CUSHI").
    const lineNode = field.occurrences?.[0]?.node;
    const markOverrides = () => toggle.classList.toggle("has-overrides", field.id in styles);
    let split = null;
    let position = null;
    if (getLineHost(lineNode) && lineWords(lineNode).reduce((n, p) => n + p.words.length, 0) > 1) {
        split = splitControl(field, styles, () => {
            markOverrides();
            onChange();
            position?.show();   // a piece came or went: its sliders too
        }, panel);
        row("Split", split.el, "div");
    }

    if (getLineHost(field.occurrences?.[0]?.node)) {
        const gapWrap = document.createElement("div");
        gapWrap.className = "spacing-line";

        const shows = Object.entries(GAPS).map(([key, text]) => {
            const wrap = document.createElement("div");
            wrap.className = "spacing-row";

            const id = `line-gap-${field.id}-${key}`;
            const label = document.createElement("label");
            label.className = "spacing-label";
            label.htmlFor = id;
            label.textContent = text;

            const input = document.createElement("input");
            input.type = "range";
            input.id = id;
            input.min = "-20";
            input.max = "80";
            input.step = "1";
            input.title = "Double-click to reset";

            const out = document.createElement("output");
            out.className = "spacing-value";
            out.htmlFor = id;

            const show = () => {
                const v = Number(styles[field.id]?.[key]) || 0;
                input.value = v;
                out.textContent = v ? (v > 0 ? `+${v}` : String(v)) : "Normal";
            };

            input.addEventListener("input", () => {
                clearPageProps(styles, field.id, [key]);   // set here = every page
                update({ [key]: Number(input.value) || "" });   // 0 removes it
                show();
            });
            input.addEventListener("dblclick", () => {
                clearPageProps(styles, field.id, [key]);
                update({ [key]: "" });
                show();
            });

            wrap.append(label, input, out);
            gapWrap.append(wrap);
            show();
            return show;
        });

        // Left / right and up / down, under the space above / below.
        position = positionGroups(field, styles, update, () => { markOverrides(); onChange(); }, panel);
        gapWrap.append(position.el);

        gaps = { el: gapWrap, show: () => { shows.forEach((s) => s()); position.show(); } };
        row("Room", gaps.el, "div");
    }
 
    // Restore saved styles
    const saved = styles[field.id] || {};
 
    if (saved.color) showColorValue(saved.color);
    showFont(saved.fontFamily || "");
    const savedGoogle = !!saved.fontFamily && !isLocalFont(saved.fontFamily);
    showGoogle(savedGoogle);
    if (savedGoogle) fontInput.value = saved.fontFamily;
    if (saved.fontSize) size.value = saved.fontSize;
 
        showCase(saved.textCase);
    
    toggle.classList.toggle("has-overrides", field.id in styles);
 
    // Reset
    const reset = document.createElement("button");
    reset.type = "button";
    reset.className = "field-advanced-reset";
    reset.textContent = "Reset to template";
 
    reset.addEventListener("click", () => {
        if (fontBtn.getAttribute("aria-expanded") === "true") closeFontPicker();
        showColorValue("");
        showFont("");
        showGoogle(false);
        fontInput.value = "";
        fontStatus.textContent = "";
        size.value = "";
 
        delete styles[field.id];
        // The pieces split off inside this line, and where they were moved.
        Object.keys(styles).forEach((k) => {
            if (k.startsWith(field.id + "__w") && /^\d+$/.test(k.slice(field.id.length + 3))) delete styles[k];
        });
        clearPageProps(styles, field.id, ["fontSize", "letterSpacing", "wordSpacing", "spaceBefore", "spaceAfter", "offsetX", "offsetY", "textCase"]);
        showCase("");
        spacing.show();
        split?.show();
        gaps?.show();
 
        toggle.classList.remove("has-overrides");
        onChange();
    });
 
    panel.appendChild(reset);
 
    toggle.addEventListener("click", () => {
        panel.hidden = !panel.hidden;
        toggle.setAttribute("aria-expanded", String(!panel.hidden));
        toggle.textContent = panel.hidden ? "Advanced ▾" : "Advanced ▴";
        if (!panel.hidden) showFont(styles[field.id]?.fontFamily || "");   // picks up Text style changes
        if (panel.hidden && fontBtn.getAttribute("aria-expanded") === "true") closeFontPicker();
    });
 
    return { toggle, panel };
}


// ---------------------------------------------------------------------------
// Moving a line left / right and up / down (Advanced → Room)
// ---------------------------------------------------------------------------
// Each slider shows where the line's edge is on the card, in the card's own units (a 5.5" card
// is 396 wide, 612 tall): Left / right = its left edge, Up / down = its top edge. Each runs from
// just off one side (minus the line's width or height) to the other side, so on a 396-wide card a
// 120-wide line goes from -120 to 396 and starts where it is now.
// Saved as fieldStyles[key].offsetX / offsetY (how far it moved), which line-manager.js applies
// after laying out the page, so the other lines stay where they are. The print page uses the same.
// key: the line's id, or "<id>__w<n>" for a piece split off inside it (starting at word n).
// Clicking the number next to a slider asks, then puts the piece back for that direction.

const AXES = [
    { key: "offsetX", text: "Left / right", what: "left/right", edge: "x0", far: "x1", origin: "x", size: "width" },
    { key: "offsetY", text: "Up / down", what: "up/down", edge: "y0", far: "y1", origin: "y", size: "height" }
];

// Where the line (or one of its pieces) is in the preview now: its box in page units, the page's
// viewBox, and how far it has already been moved there (line-manager.js notes this on it). The
// editor's own copy of the card isn't on screen, so this reads the preview's copy of the line's
// page (the large preview, else a thumbnail). null if neither shows it.
function measureLine(field, key) {
    const node = field.occurrences?.[0]?.node;
    const file = node?.closest?.("svg[data-page-file]")?.getAttribute("data-page-file");
    if (!file) return null;
    const sel = `svg[data-page-file="${CSS.escape(file)}"]`;
    const find = key === field.id ? `[data-field="${CSS.escape(field.id)}"]` : `[data-piece="${CSS.escape(key)}"]`;
    const svgs = ["#largePreview", "#pageThumbs"].flatMap((s) => [...document.querySelectorAll(`${s} ${sel}`)]);
    for (const svg of svgs) {
        if (!svg.getClientRects().length) continue;   // hidden (e.g. the page selector is collapsed)
        const text = getLineHost(svg.querySelector(find));
        const vb = svg.viewBox?.baseVal;
        if (!text || !vb?.width || !vb?.height) continue;
        const box = boxInSvg(text, svg);
        if (!box || !(box.x1 > box.x0)) continue;
        return {
            box, vb,
            moved: { offsetX: Number(text.dataset.offsetX) || 0, offsetY: Number(text.dataset.offsetY) || 0 }
        };
    }
    return null;
}

// The Left / right and Up / down sliders: one pair for the line, and one per piece split off
// inside it, each under the piece's words.
function positionGroups(field, styles, update, onChange, panel) {
    const wrap = document.createElement("div");
    wrap.className = "position-sliders";
    let groups = [];
    let shownKeys = "";

    // Writes a piece's own style (not the line's, so not through update()).
    const writeKey = (key) => (patch) => {
        const next = { ...(styles[key] || {}), ...patch };
        Object.keys(next).forEach((k) => { if (next[k] === "" || next[k] == null) delete next[k]; });
        if (Object.keys(next).length) styles[key] = next;
        else delete styles[key];
        onChange();
    };

    function rebuild(pieces) {
        wrap.replaceChildren();
        groups = [];
        const hint = document.createElement("p");
        hint.className = "split-hint";
        hint.textContent = "Type where the edge goes, use the arrows, or drag the slider (hold Shift to go slower).";
        wrap.append(hint);
        const node = field.occurrences?.[0]?.node;
        const title = (text) => {
            const h = document.createElement("div");
            h.className = "position-piece";
            h.dir = "auto";
            h.textContent = `\u201C${text.length > 30 ? text.slice(0, 30) + "\u2026" : text}\u201D`;
            wrap.append(h);
        };
        if (pieces.length) title((node?.textContent || field.label).replace(/\s+/g, " ").trim());
        groups.push(positionSliders(field, field.id, styles, (patch) => {
            if (Object.keys(patch).some((k) => k.startsWith("offset"))) clearPageProps(styles, field.id, Object.keys(patch));
            update(patch);
        }, wrap));
        pieces.forEach((p) => {
            title(p.text);
            groups.push(positionSliders(field, p.key, styles, writeKey(p.key), wrap));
        });
    }

    // Reads where everything is, rebuilding first if pieces came or went.
    function show() {
        const pieces = wordPieces(field.occurrences?.[0]?.node, field.id);
        const keys = pieces.map((p) => p.key).join(",");
        if (!groups.length || keys !== shownKeys) { shownKeys = keys; rebuild(pieces); }
        groups.forEach((g) => g.show());
    }

    // The preview is redrawn after every change (and when the wording changes a line's width):
    // measure again while this panel is open. safe-area.js sends "safearea:fit" after each redraw.
    const onRedraw = () => {
        if (!wrap.isConnected) { document.removeEventListener("safearea:fit", onRedraw); return; }
        if (!panel.hidden) show();
    };
    document.addEventListener("safearea:fit", onRedraw);

    // Opening the panel: measure once the preview has had a moment to draw.
    new MutationObserver(() => {
        if (!panel.hidden) requestAnimationFrame(show);
    }).observe(panel, { attributes: true, attributeFilter: ["hidden"] });

    show();
    return { el: wrap, show };
}

// One pair of controls for one key. write(patch) saves { offsetX / offsetY: value or "" }.
// Each direction: [label] [← 125 →] [↺], and under it a slider.
//   - The number can be typed (Enter or leaving the box applies it; ↑ / ↓ keys step 1, Shift 10).
//   - The arrow buttons move 1 (hold to keep moving).
//   - The slider moves half a unit per pixel dragged (Shift: a tenth), so it's easy to place
//     exactly; clicking it doesn't jump. Arrow keys on it step 1 (Shift 10, Alt 0.1).
//   - ↺ puts it back where the template has it (asks first).

const DRAG_SPEED = 0.5, FINE_SPEED = 0.1;   // page units per pixel dragged

const round1 = (n) => Math.round(n * 10) / 10;
const shown = (n) => String(round1(n));

function positionSliders(field, key, styles, write, host) {
    ensurePositionStyles();
    const own = (axisKey) => Number(styles[key]?.[axisKey]) || 0;
    const who = key === field.id ? `\u201C${field.label}\u201D` : "this piece";

    const rows = AXES.map((axis) => {
        const vertical = axis.key === "offsetY";
        const [lessIcon, moreIcon] = vertical ? ["\u2191", "\u2193"] : ["\u2190", "\u2192"];
        const [lessWord, moreWord] = vertical ? ["up", "down"] : ["left", "right"];

        const row = document.createElement("div");
        row.className = "position-row";

        const head = document.createElement("div");
        head.className = "position-head";

        const id = `line-pos-${key}-${axis.key}`;
        const label = document.createElement("label");
        label.className = "spacing-label";
        label.htmlFor = id;
        label.textContent = axis.text;

        const stepper = document.createElement("div");
        stepper.className = "position-stepper";

        const input = document.createElement("input");
        input.type = "number";
        input.id = id;
        input.step = "any";
        input.inputMode = "decimal";
        input.className = "position-input";
        input.setAttribute("aria-label", `${axis.text}: where its ${vertical ? "top" : "left"} edge is on the card`);

        const reset = document.createElement("button");
        reset.type = "button";
        reset.className = "position-reset";
        reset.textContent = "\u21BA";

        const track = document.createElement("div");
        track.className = "position-track";
        track.tabIndex = 0;
        track.setAttribute("role", "slider");
        track.setAttribute("aria-label", axis.text);
        const thumb = document.createElement("div");
        thumb.className = "position-thumb";
        track.append(thumb);

        const ends = document.createElement("div");
        ends.className = "position-ends";
        ends.append(Object.assign(document.createElement("span"), { textContent: lessIcon }),
            Object.assign(document.createElement("span"), { textContent: moreIcon }));

        const r = { axis, input, track, thumb, reset, base: null, min: 0, max: 0, value: 0, dragging: false };

        // Moves to v (clamped), shows it, and saves how far that is from where it started.
        r.set = (v) => {
            if (r.base == null) return;
            v = round1(Math.min(r.max, Math.max(r.min, v)));
            if (v === r.value) return;
            r.value = v;
            draw(r);
            let off = round1(v - r.base);
            if (Math.abs(off) < 0.05) off = 0;
            write({ [axis.key]: off || "" });   // 0 removes it
            showReset(r);
        };

        const stepButton = (dir, icon, word) => {
            const b = document.createElement("button");
            b.type = "button";
            b.className = "position-step";
            b.textContent = icon;
            b.title = `Move ${word} (hold to keep moving)`;
            b.setAttribute("aria-label", `Move ${word}`);
            let wait = null, repeat = null;
            const stop = () => { clearTimeout(wait); clearInterval(repeat); wait = repeat = null; };
            b.addEventListener("pointerdown", (e) => {
                if (e.button !== 0 || r.base == null) return;
                e.preventDefault();   // keep focus where it is (no keyboard pop-up on phones)
                r.set(r.value + dir);
                wait = setTimeout(() => { repeat = setInterval(() => r.set(r.value + dir), 90); }, 450);
            });
            ["pointerup", "pointerleave", "pointercancel"].forEach((ev) => b.addEventListener(ev, stop));
            b.addEventListener("click", (e) => { if (e.detail === 0) r.set(r.value + dir); });   // keyboard
            return b;
        };
        stepper.append(stepButton(-1, lessIcon, lessWord), input, stepButton(1, moreIcon, moreWord));

        // Typing: applied as it's typed when it's a number; tidied when the box is left.
        input.addEventListener("input", () => {
            const v = parseFloat(input.value);
            if (Number.isFinite(v)) r.set(v);
        });
        input.addEventListener("change", () => draw(r));
        input.addEventListener("blur", () => draw(r));
        input.addEventListener("keydown", (e) => {
            if (e.key === "Enter") { e.preventDefault(); input.blur(); return; }
            if (e.key !== "ArrowUp" && e.key !== "ArrowDown") return;
            e.preventDefault();
            r.set(r.value + (e.key === "ArrowUp" ? 1 : -1) * (e.shiftKey ? 10 : 1));
        });

        // The slider: relative dragging, half a unit per pixel (Shift: a tenth).
        let lastX = 0;
        track.addEventListener("pointerdown", (e) => {
            if (e.button !== 0 || r.base == null) return;
            e.preventDefault();
            track.focus({ preventScroll: true });
            track.setPointerCapture(e.pointerId);
            r.dragging = true;
            lastX = e.clientX;
            track.classList.add("is-dragging");
        });
        track.addEventListener("pointermove", (e) => {
            if (!r.dragging) return;
            const dx = e.clientX - lastX;
            lastX = e.clientX;
            if (dx) r.set(r.value + dx * (e.shiftKey ? FINE_SPEED : DRAG_SPEED));
        });
        const endDrag = () => { r.dragging = false; track.classList.remove("is-dragging"); };
        ["pointerup", "pointercancel", "lostpointercapture"].forEach((ev) => track.addEventListener(ev, endDrag));
        track.addEventListener("keydown", (e) => {
            const step = e.shiftKey ? 10 : e.altKey ? 0.1 : 1;
            const moves = { ArrowLeft: -step, ArrowDown: -step, ArrowRight: step, ArrowUp: step };
            if (e.key in moves) { e.preventDefault(); r.set(r.value + moves[e.key]); }
            else if (e.key === "Home") { e.preventDefault(); r.set(r.min); }
            else if (e.key === "End") { e.preventDefault(); r.set(r.max); }
        });

        reset.addEventListener("click", () => {
            if (!own(axis.key)) return;   // not moved: nothing to reset
            if (!confirm(`Put ${who} back in its original ${axis.what} position?`)) return;
            write({ [axis.key]: "" });
            show();
        });

        head.append(label, stepper, reset);
        row.append(head, track, ends);
        host.append(row);
        return r;
    });

    function draw(r) {
        const ready = r.base != null;
        if (document.activeElement !== r.input) r.input.value = ready ? shown(r.value) : "";
        r.input.disabled = !ready;
        r.input.min = String(r.min);
        r.input.max = String(r.max);
        r.track.setAttribute("aria-disabled", String(!ready));
        r.track.classList.toggle("is-disabled", !ready);
        const span = r.max - r.min;
        const f = ready && span > 0 ? (r.value - r.min) / span : 0.5;
        r.thumb.style.left = `${Math.min(100, Math.max(0, f * 100))}%`;
        r.track.setAttribute("aria-valuemin", String(r.min));
        r.track.setAttribute("aria-valuemax", String(r.max));
        r.track.setAttribute("aria-valuenow", String(r.value));
        r.stepButtons ??= [...r.input.parentElement.querySelectorAll("button")];
        r.stepButtons.forEach((b) => { b.disabled = !ready; });
    }

    function showReset(r) {
        const moved = !!own(r.axis.key);
        r.reset.disabled = !moved;
        r.reset.classList.toggle("is-moved", moved);
        r.reset.title = moved ? "Put it back where the template has it" : "Not moved";
        r.reset.setAttribute("aria-label", moved ? `Reset ${r.axis.text}` : "Not moved");
    }

    // Reads where it is and sets each control's range and value from it.
    function show() {
        const m = measureLine(field, key);
        rows.forEach((r) => {
            const { axis } = r;
            if (m) {
                const size = m.box[axis.far] - m.box[axis.edge];
                // Where the edge would be with no move: the move drawn now is taken off.
                r.base = round1(m.box[axis.edge] - m.vb[axis.origin] - m.moved[axis.key]);
                r.min = -Math.ceil(size);
                r.max = Math.floor(m.vb[axis.size]);
                // While dragging or typing, the control already shows the value being set.
                if (!r.dragging && document.activeElement !== r.input) r.value = round1(r.base + own(axis.key));
            }
            draw(r);
            showReset(r);
        });
    }

    return { show };
}

// The styles for the position controls and the Split picker, added once. Kept here so the
// editor and the print page look the same without each stylesheet needing them.
function ensurePositionStyles() {
    if (document.getElementById("field-advanced-extra-styles")) return;
    const style = document.createElement("style");
    style.id = "field-advanced-extra-styles";
    style.textContent = `
.position-sliders { margin-top: 4px; padding-top: 4px; border-top: 1px dashed #e5e1d9; }
.position-piece { margin: 10px 0 2px; font-size: .8rem; font-weight: 600; color: #26384d; }
.position-row { display: grid; gap: 2px; margin: 8px 0 10px; }
.position-head { display: flex; align-items: center; gap: 8px; }
.position-head .spacing-label { flex: 1; margin: 0 !important; font-size: .8rem; color: #555; }
.position-stepper { display: inline-flex; align-items: stretch; height: 28px; border: 1px solid #d8d5cf; border-radius: 6px; overflow: hidden; background: #fff; }
.position-step { width: 28px; padding: 0; border: 0; background: #f7f5f0; color: #26384d; font-size: 14px; line-height: 1; cursor: pointer; touch-action: manipulation; user-select: none; }
.position-step:hover:not(:disabled) { background: #ebe7df; }
.position-step:active:not(:disabled) { background: #dcd6ca; }
.position-step:disabled { color: #bbb; cursor: default; }
.position-stepper .position-input { width: 58px; margin: 0; padding: 0 4px; border: 0; border-left: 1px solid #d8d5cf; border-right: 1px solid #d8d5cf; border-radius: 0; font: inherit; font-size: .85rem; text-align: center; -moz-appearance: textfield; appearance: textfield; }
.position-stepper .position-input::-webkit-outer-spin-button, .position-stepper .position-input::-webkit-inner-spin-button { -webkit-appearance: none; margin: 0; }
.position-reset { width: 28px; height: 28px; padding: 0; border: 1px solid #d8d5cf; border-radius: 6px; background: #fff; color: #bbb; font-size: 15px; line-height: 1; cursor: default; }
.position-reset.is-moved { color: #1a5fb4; border-color: #b8cbe6; cursor: pointer; }
.position-reset.is-moved:hover { background: #eef3fa; }
.position-track { position: relative; height: 22px; margin: 2px 7px 0; cursor: ew-resize; touch-action: none; outline: none; }
.position-track::before { content: ""; position: absolute; left: -7px; right: -7px; top: 50%; height: 4px; margin-top: -2px; border-radius: 2px; background: #e3ded4; }
.position-thumb { position: absolute; top: 50%; width: 14px; height: 14px; margin: -7px 0 0 -7px; border-radius: 50%; background: #26384d; box-shadow: 0 1px 3px rgba(0,0,0,.25); }
.position-track:focus-visible .position-thumb { outline: 2px solid #788b78; outline-offset: 2px; }
.position-track.is-dragging .position-thumb { transform: scale(1.15); }
.position-track.is-disabled { cursor: default; opacity: .4; }
.position-ends { display: flex; justify-content: space-between; font-size: 10px; color: #aaa; margin: 0 2px; }
.split-control { display: grid; gap: 6px; width: 100%; }
.split-open, .split-join { justify-self: start; padding: 4px 10px; border: 1px solid #d8d5cf; border-radius: 6px; background: #fff; color: #26384d; font: inherit; font-size: .8rem; cursor: pointer; }
.split-open:hover, .split-join:hover { background: #f7f5f0; }
.split-chooser { display: grid; gap: 8px; padding: 8px 10px; background: #f7f5f0; border-radius: 6px; }
.split-chooser[hidden], .split-join[hidden] { display: none; }
.split-hint { margin: 0; font-size: .75rem; color: #777; }
.split-parts { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; }
.split-part { padding: 5px 10px; border: 1px solid #d8d5cf; border-radius: 6px; background: #fff; color: #26384d; font: inherit; font-size: .85rem; cursor: pointer; }
.split-part:hover:not(:disabled) { background: #eef3fa; border-color: #1a5fb4; }
.split-part:disabled { color: #999; cursor: default; }
.split-part[aria-pressed="true"] { border-color: #1a5fb4; background: #eef3fa; }
.split-cut { color: #1a5fb4; font-size: .9rem; }
`;
    document.head.append(style);
}

// ---------------------------------------------------------------------------
// Splitting a line into pieces (Advanced → Split)
// ---------------------------------------------------------------------------
// "✂ Split line" opens the line's words as buttons. Clicking a word makes a new piece start
// there (a ✂ shows before it); clicking it again joins it back. Works between the line's parts
// ("Tzipi" | " and") and inside one part ("RABBI AND DR." | "YISRO CUSHI"). Each piece then has
// its own Left / right and Up / down in Room.
// Saved (line-manager.js applySplits):
//   at a part's first word   fieldStyles[thatPart].splitBefore = true
//   inside a part            fieldStyles[thatPart].splitAt = [word numbers, from 0]
// A split inside a part follows the word count: "split before the 4th word" stays that as the
// wording changes.

function splitControl(field, styles, onChange, panel) {
    ensurePositionStyles();
    const wrap = document.createElement("div");
    wrap.className = "split-control";

    const open = document.createElement("button");
    open.type = "button";
    open.className = "split-open";
    open.setAttribute("aria-expanded", "false");

    const chooser = document.createElement("div");
    chooser.className = "split-chooser";
    chooser.hidden = true;

    const hint = document.createElement("p");
    hint.className = "split-hint";
    hint.textContent = "Click the word where the new piece starts. Click it again to join it back.";

    const words = document.createElement("div");
    words.className = "split-parts";
    words.setAttribute("role", "group");
    words.setAttribute("aria-label", `Split ${field.label}`);

    const after = document.createElement("p");
    after.className = "split-hint";
    after.textContent = "Move each piece with Left / right and Up / down in Room.";

    const joinAll = document.createElement("button");
    joinAll.type = "button";
    joinAll.className = "split-join";
    joinAll.textContent = "Join all pieces";

    chooser.append(hint, words, after, joinAll);
    wrap.append(open, chooser);

    const node = () => field.occurrences?.[0]?.node;

    // Writes one part's style (it may be another line's, so not through update()).
    function edit(id, change) {
        const next = { ...(styles[id] || {}) };
        change(next);
        if (Array.isArray(next.splitAt) && !next.splitAt.length) delete next.splitAt;
        if (Object.keys(next).length) styles[id] = next;
        else delete styles[id];
    }

    const startsAt = (id, w) => w === 0
        ? !!styles[id]?.splitBefore
        : (styles[id]?.splitAt || []).includes(w);

    function toggleAt(id, w) {
        const on = !startsAt(id, w);
        edit(id, (s) => {
            if (w === 0) {
                if (on) s.splitBefore = true; else delete s.splitBefore;
            } else {
                const list = new Set(s.splitAt || []);
                if (on) list.add(w); else list.delete(w);
                s.splitAt = [...list].sort((a, b) => a - b);
            }
        });
        // A piece joined back: forget where it was moved.
        if (!on && w > 0) delete styles[`${id}__w${w}`];
    }

    function show() {
        const parts = lineWords(node());
        let count = 1;
        words.replaceChildren();
        parts.forEach((part, i) => {
            part.words.forEach((word, w) => {
                const first = i === 0 && w === 0;
                const starts = !first && startsAt(part.id, w);
                if (starts) {
                    count++;
                    const cut = document.createElement("span");
                    cut.className = "split-cut";
                    cut.textContent = "\u2702";
                    cut.setAttribute("aria-hidden", "true");
                    words.append(cut);
                }
                const b = document.createElement("button");
                b.type = "button";
                b.className = "split-part";
                b.textContent = word;
                b.dir = "auto";
                if (first) {
                    b.disabled = true;   // the line starts here already
                    b.title = "The line starts here";
                } else {
                    b.setAttribute("aria-pressed", String(starts));
                    b.title = starts ? "Join this back onto the piece before it" : "Start a new piece here";
                    b.addEventListener("click", () => {
                        toggleAt(part.id, w);
                        onChange();
                        show();
                    });
                }
                words.append(b);
            });
        });
        open.textContent = count > 1 ? `\u2702 Split line (${count} pieces)` : "\u2702 Split line";
        joinAll.hidden = count < 2;
    }

    open.addEventListener("click", () => {
        chooser.hidden = !chooser.hidden;
        open.setAttribute("aria-expanded", String(!chooser.hidden));
        if (!chooser.hidden) show();
    });

    joinAll.addEventListener("click", () => {
        lineWords(node()).forEach((part) => {
            edit(part.id, (s) => { delete s.splitBefore; delete s.splitAt; });
            Object.keys(styles).forEach((k) => {
                if (k.startsWith(part.id + "__w") && /^\d+$/.test(k.slice(part.id.length + 3))) delete styles[k];
            });
        });
        onChange();
        show();
    });

    // The words can change while the panel is closed: read them again when it opens.
    new MutationObserver(() => { if (!panel.hidden) show(); })
        .observe(panel, { attributes: true, attributeFilter: ["hidden"] });

    show();
    return { el: wrap, show };
}
