//field-advanced
import {
    openFontPicker, closeFontPicker, createWeightSelect,
    ensureFontLoaded, fontDisplayName, isLocalFont, ensureSuggestionList, textLanguage
} from "./font-picker.js";
import { buildLineSpacingControls } from "./text-spacing.js";
import { clearPageSizes, clearPageProps } from "./field-discovery.js";
import { getLineHost } from "./line-manager.js";
 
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

        gaps = { el: gapWrap, show: () => shows.forEach((s) => s()) };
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
        clearPageProps(styles, field.id, ["fontSize", "letterSpacing", "wordSpacing", "spaceBefore", "spaceAfter", "textCase"]);
        showCase("");
        spacing.show();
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
