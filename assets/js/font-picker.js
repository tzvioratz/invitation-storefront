// font-picker.js  (only dependency: ensureGoogleFont)
import { ensureGoogleFont } from "./template-renderer.js";

/**
 * Local fonts. Extra fields drive the picker's filters:
 *   category: "sans" | "serif" | "script"
 *   langs:    language codes the font covers, e.g. ["he", "en"]
 * A font with no category/langs still appears, but only while no filter is on.
 */
export const LOCAL_FONTS = [
  // { name: "My Font", file: "../assets/fonts/my-font.woff2", category: "sans", langs: ["he", "en"] },
      { name: "Ada",              file: "../assets/fonts/Ada-Thin.woff2" },
  { name: "GuttmanD Adii",    file: "../assets/fonts/Adii.woff2" },
  { name: "Adobe Hebrew",     file: "../assets/fonts/Adobe%20Hebrew%20Regular.woff2" },
  { name: "BA Tzahlulim",     file: "../assets/fonts/BA%20Tzahlulim%20Regular.woff2" },
  { name: "BA Ketubah",       file: "../assets/fonts/BA-Ketubah-Light.woff2" },
  { name: "BartenuraHB",      file: "../assets/fonts/BartenuraHB-Bold.woff2" },
  { name: "FbAmerald",        file: "../assets/fonts/FbAmerald-Regular.woff2" },
  { name: "FbAristocrat",     file: "../assets/fonts/FbAristocrat-Regular.woff2" },
  { name: "FbAshkenazy",      file: "../assets/fonts/FbAshkenazy-Regular.woff2" },
  { name: "FbBotanika",       file: "../assets/fonts/FbBotanika-Regular.woff2" },
  { name: "FbCaligraph",      file: "../assets/fonts/FbCaligraph-Medium.woff2" },
  { name: "FbEgotrip",        file: "../assets/fonts/FbEgotrip-Regular.woff2" },
  { name: "FbEleganti",       file: "../assets/fonts/FbEleganti-Medium.woff2" },
  { name: "FbEmpatica",       file: "../assets/fonts/FbEmpatica-Regular.woff2" },
  { name: "FbHarduf",         file: "../assets/fonts/FbHarduf-Regular.woff2" },
  { name: "FbKapriza",        file: "../assets/fonts/FbKapriza-Regular.woff2" },
  { name: "FbKidush",         file: "../assets/fonts/FbKidush-Bold.woff2" },
  { name: "FbKidush",         file: "../assets/fonts/FbKidush-Regular.woff2" },
  { name: "FbLiddar",         file: "../assets/fonts/FbLiddar-Regular.woff2" },
  { name: "FbLipstick",       file: "../assets/fonts/FbLipstick-Bold.woff2" },
  { name: "FbLivorna",        file: "../assets/fonts/FbLivorna-Regular.woff2" },
  { name: "FbLoaHari",        file: "../assets/fonts/FbLoaHari-Regular.woff2" },
  { name: "FbMaarav",         file: "../assets/fonts/FbMaarav-Regular.woff2" },
  { name: "FbMaga",           file: "../assets/fonts/FbMaga-Regular.woff2" },
  { name: "FbMarzipan",       file: "../assets/fonts/FbMarzipan-Medium.woff2" },
  { name: "FbMastik",         file: "../assets/fonts/FbMastik-Regular.woff2" },
  { name: "FbMmsAshkenazi",   file: "../assets/fonts/FbMmsAshkenazi-Regular.woff2" },
  { name: "FbMmsSfaradi",     file: "../assets/fonts/FbMmsSfaradi-Regular.woff2" },
  { name: "FbOptimum",        file: "../assets/fonts/FbOptimum-Bold.woff2" },
  { name: "FbOptimum",        file: "../assets/fonts/FbOptimum-Light.woff2" },
  { name: "FbOptimum",        file: "../assets/fonts/FbOptimum-Regular.woff2" },
  { name: "FbOriya",          file: "../assets/fonts/FbOriya-Regular.woff2" },
  { name: "FbStamAshkenazy",  file: "../assets/fonts/FbStamAshkenazy-Regular.woff2" },
  { name: "FbStamSfarady",    file: "../assets/fonts/FbStamSfarady-Regular.woff2" },
  { name: "FbThila",          file: "../assets/fonts/FbThila-Medium.woff2" },
  { name: "FbThila",          file: "../assets/fonts/FbThila-Regular.woff2" },
  { name: "FbTypographTag",   file: "../assets/fonts/FbTypographTag-Regular.woff2" },
  { name: "FbYamHamelach",    file: "../assets/fonts/FbYamHamelach-Regular.woff2" },
  { name: "FbZigota",         file: "../assets/fonts/FbZigota-Regular.woff2" },
  { name: "GeulahU",          file: "../assets/fonts/GeulahU.woff2" },
  { name: "Mitzhaloth",       file: "../assets/fonts/Mitzhaloth.woff2" },
  { name: "Ada",              file: "../assets/fonts/UDAdaLight.woff2" },
  { name: "UDHadar",          file: "../assets/fonts/UDHadar.woff2" },
  { name: "UDHadassahBold",   file: "../assets/fonts/UDHadassahBold.woff2" },
  { name: "UDHadassahLight",  file: "../assets/fonts/UDHadassahLight.woff2" },
  { name: "UDHodes",          file: "../assets/fonts/UDHodes.woff2" },
  { name: "UDKeren",          file: "../assets/fonts/UDKeren.woff2" },
  { name: "UDKsavYad",        file: "../assets/fonts/UDKsavYad.woff2" },
  { name: "UDRashi",          file: "../assets/fonts/UDRashi.woff2" },
  { name: "UDSefaradiStam",   file: "../assets/fonts/UDSefaradiStam.woff2" },
  { name: "UDSiddurBold",     file: "../assets/fonts/UDSiddurBold.woff2" },
  { name: "UDStamAri",        file: "../assets/fonts/UDStamAri.woff2" },
  { name: "UDYerushalmy",     file: "../assets/fonts/UDYerushalmy.woff2" },
  { name: "UDYerushalmyBold", file: "../assets/fonts/UDYerushalmyBold.woff2" },

];
const SUGGESTED = ["Heebo", "Assistant", "Rubik", "Alef", "Secular One", "Suez One",
  "Miriam Libre", "Noto Serif Hebrew", "Cormorant Garamond", "Great Vibes", "Lora"];

// Labels for the picker's filters. Add a line here for any new language code.
const LANG_LABELS = { he: "עברית", en: "English", ar: "العربية", ru: "Русский" };
const CATEGORIES = [
  { id: "sans", label: "Sans-serif" },
  { id: "serif", label: "Serif" },
  { id: "script", label: "Script" },
];
const DEFAULT_SAMPLE = "שלום עולם · Hello 123";

// Picker settings shared by every font row, kept while the page is open.
const prefs = { text: "", size: 28, lang: "", cats: new Set() };

const isLocal = (n) => LOCAL_FONTS.some((f) => f.name === n);
const first = (f) => (f || "").split(",")[0].replace(/["']/g, "").trim();
const textEls = (svg) => svg.querySelectorAll("text, tspan");

// name -> Promise<boolean> (true once the local file has loaded)
const localReady = {};
let localLoaded = false;
export function loadLocalFonts() {
  if (localLoaded) return;
  localLoaded = true;
  LOCAL_FONTS.forEach((f) => {
    localReady[f.name] = new FontFace(f.name, `url(${f.file})`).load()
      .then((ff) => { document.fonts.add(ff); return true; })
      .catch(() => false);
  });
}

async function ensureLoaded(fam) {
  if (isLocal(fam)) {
    loadLocalFonts();
    if (!(await localReady[fam])) throw new Error("local file missing: " + fam);
  } else {
    await ensureGoogleFont(fam);
  }
  const faces = await document.fonts.load(`16px "${fam}"`);
  if (!faces.length) throw new Error("font not found: " + fam);
}

function fontOf(el) {
  for (let n = el; n && n.nodeType === 1; n = n.parentNode) {
    const f = n.style?.fontFamily || n.getAttribute("font-family");
    if (f && !/var\(/.test(f)) return first(f);
    if (n.tagName === "svg") break;
  }
  return el.isConnected ? first(getComputedStyle(el).fontFamily) : "";
}

export function collectFonts(svgs, isLocked = () => false) {
  const set = new Set();
  svgs.forEach((svg) => textEls(svg).forEach((el) => {
    if (isLocked(el)) return;
    if (!el.dataset.origFont) el.dataset.origFont = fontOf(el);
    if (el.dataset.origFont) set.add(el.dataset.origFont);
  }));
  return [...set];
}

// Standalone: also what the print page calls.
export async function applyFontMap(svgs, map = {}, isLocked = () => false) {
  loadLocalFonts();
  for (const fam of Object.values(map))
    if (!isLocal(fam)) await ensureGoogleFont(fam).catch(() => {});
  svgs.forEach((svg) => textEls(svg).forEach((el) => {
    if (el.dataset.origInline === undefined) el.dataset.origInline = el.style.fontFamily;
    if (!el.dataset.origFont) el.dataset.origFont = fontOf(el);
    const next = isLocked(el) ? null : map[el.dataset.origFont];
    el.style.fontFamily = next ? `"${next}"` : el.dataset.origInline;
  }));
}

const el = (tag, cls, props = {}) => Object.assign(document.createElement(tag), cls ? { className: cls } : {}, props);

/**
 * createFontPanel({
 *   host,        // element to mount into (the caller decides where)
 *   getSvgs,     // () => array of live <svg>s
 *   state,       // object holding .fontMap (e.g. editor); read fresh each time
 *   isLocked,    // optional (el) => true if that line has its own font
 *   onChange,    // optional (fontMap) => void
 *   label,       // optional toggle / heading text, default "Fonts"
 *   layout,      // optional "link" (small "Fonts ▾" toggle, default) or
 *                //   "dropdown" (looks like the invitation option dropdowns;
 *                //   host becomes the .option-price-group)
 * }) -> { sync(force?), apply(), setOpen(bool), destroy() }
 */
export function createFontPanel({
  host, getSvgs, state, isLocked = () => false, onChange = () => {},
  label = "Fonts", layout = "link",
}) {
  loadLocalFonts();
  const map = () => (state.fontMap ||= {});
  const dropdown = layout === "dropdown";
  let key = "";
  let closeOpenPicker = null; // closes whichever picker window is open

  const body = document.createElement("div");
  body.className = "field-advanced font-panel-body";

  let toggle, summary = null;
  if (dropdown) {
    // Same markup as the Card format / Paper / Design option dropdowns.
    host.classList.add("option-price-group", "font-option-group");

    const heading = document.createElement("label");
    heading.textContent = label;

    const dd = document.createElement("div");
    dd.className = "custom-price-dropdown";

    toggle = Object.assign(document.createElement("button"),
      { type: "button", className: "custom-price-trigger" });
    summary = document.createElement("span");
    const side = document.createElement("span");
    side.className = "dropdown-price price-neutral";
    toggle.append(summary, side);

    dd.append(toggle);
    heading.append(dd);
    // The pane sits outside the <label>, so clicks inside it don't toggle it.
    host.append(heading, body);
  } else {
    toggle = Object.assign(document.createElement("button"),
      { type: "button", className: "field-advanced-link" });
    host.append(toggle, body);
  }

  const setOpen = (open) => {
    body.hidden = !open;
    toggle.setAttribute("aria-expanded", String(open));
    if (!dropdown) toggle.textContent = `${label} ${open ? "▴" : "▾"}`;
    if (!open) closeOpenPicker?.();
  };
  toggle.addEventListener("click", () => setOpen(body.hidden));
  setOpen(false);

  const badge = () => {
    const chosen = Object.values(map());
    toggle.classList.toggle("has-overrides", chosen.length > 0);
    if (summary) summary.textContent = chosen.length ? [...new Set(chosen)].join(", ") : "Original fonts";
  };
  const apply = () => applyFontMap(getSvgs(), map(), isLocked);

  function render() {
    closeOpenPicker?.();
    body.innerHTML = "";
    const fonts = collectFonts(getSvgs(), isLocked);
    if (dropdown) host.hidden = !fonts.length; // nothing to change: hide the whole option

    fonts.forEach((orig) => {
      const row = el("div", "font-row");

      const sample = el("span", "font-sample");
      const show = (f) => { sample.textContent = `${f} אבג`; sample.style.fontFamily = `"${f}"`; };
      show(map()[orig] || orig);

      const btn = el("button", "font-dd-btn", { type: "button" });
      btn.setAttribute("aria-haspopup", "dialog");
      btn.setAttribute("aria-expanded", "false");
      const setBtn = (font, text) => {
        btn.textContent = text + " ▾";
        btn.style.fontFamily = font ? `"${font}"` : "";
      };
      const cur0 = map()[orig];
      setBtn(cur0 || orig, cur0 || `Original (${orig})`);

      // hover preview: shows the font on the card without saving it
      let seq = 0;
      const preview = async (fam) => {
        const mine = ++seq;
        await ensureLoaded(fam).catch(() => {});
        if (mine !== seq) return;
        applyFontMap(getSvgs(), { ...map(), [orig]: fam }, isLocked);
      };
      const unpreview = () => { seq++; apply(); };

      // ----- picker window -----
      let pop = null;

      function place() {
        if (!pop) return;
        const r = btn.getBoundingClientRect();
        const w = Math.min(400, innerWidth - 16);
        const below = innerHeight - r.bottom - 12;
        const above = r.top - 12;
        const downward = below >= 360 || below >= above;
        pop.style.width = `${w}px`;
        pop.style.left = `${Math.min(Math.max(8, r.left), innerWidth - w - 8)}px`;
        pop.style.maxHeight = `${Math.min(520, downward ? below : above)}px`;
        pop.style.top = downward ? `${r.bottom + 4}px` : "";
        pop.style.bottom = downward ? "" : `${innerHeight - r.top + 4}px`;
      }

      const outside = (e) => {
        if (!pop?.contains(e.target) && !btn.contains(e.target)) closeMenu();
      };
      const onKey = (e) => { if (e.key === "Escape") { closeMenu(); btn.focus(); } };

      function closeMenu(restore = true) {
        if (!pop) return;
        pop.remove();
        pop = null;
        if (closeOpenPicker === closeMenu) closeOpenPicker = null;
        btn.setAttribute("aria-expanded", "false");
        document.removeEventListener("pointerdown", outside, true);
        document.removeEventListener("keydown", onKey);
        removeEventListener("resize", place);
        removeEventListener("scroll", place, true);
        if (restore) unpreview(); else seq++;
      }

      function openMenu() {
        closeOpenPicker?.(); // only one picker window at a time
        closeOpenPicker = closeMenu;
        pop = buildPicker();
        document.body.appendChild(pop);
        place();
        btn.setAttribute("aria-expanded", "true");
        document.addEventListener("pointerdown", outside, true);
        document.addEventListener("keydown", onKey);
        addEventListener("resize", place);
        addEventListener("scroll", place, true);
        (pop.querySelector(".fp-row.is-current") || pop.querySelector(".fp-row"))?.focus({ preventScroll: true });
        pop.querySelector(".fp-row.is-current")?.scrollIntoView({ block: "nearest" });
      }
      btn.addEventListener("click", () => (pop ? closeMenu() : openMenu()));

      function buildPicker() {
        const p = el("div", "fp-pop");
        p.setAttribute("role", "dialog");
        p.setAttribute("aria-label", `Choose a font to replace ${orig}`);
        p.style.setProperty("--fp-size", `${prefs.size}px`);

        // Row 1: sample text + preview size
        const top = el("div", "fp-top");
        const txt = el("input", "fp-text", {
          type: "text", value: prefs.text, placeholder: "Type to preview…",
        });
        txt.dir = "auto";
        txt.setAttribute("aria-label", "Preview text");
        const sizeWrap = el("label", "fp-size");
        const size = el("input", "", { type: "number", min: 10, max: 96, step: 2, value: prefs.size });
        size.setAttribute("aria-label", "Preview size in pixels");
        sizeWrap.append(size, el("span", "", { textContent: "px" }));
        top.append(txt, sizeWrap);

        // Row 2: filters
        const filters = el("div", "fp-filters");
        const langs = [...new Set(LOCAL_FONTS.flatMap((f) => f.langs || []))];
        const lang = el("select", "fp-lang");
        lang.setAttribute("aria-label", "Language");
        lang.append(new Option("All languages", ""),
          ...langs.map((c) => new Option(LANG_LABELS[c] || c.toUpperCase(), c)));
        if (!langs.includes(prefs.lang)) prefs.lang = "";
        lang.value = prefs.lang;
        filters.append(lang);
        CATEGORIES.forEach((c) => {
          const chip = el("button", "fp-chip", { type: "button", textContent: c.label });
          chip.setAttribute("aria-pressed", String(prefs.cats.has(c.id)));
          chip.addEventListener("click", () => {
            prefs.cats.has(c.id) ? prefs.cats.delete(c.id) : prefs.cats.add(c.id);
            chip.setAttribute("aria-pressed", String(prefs.cats.has(c.id)));
            fillList();
          });
          filters.append(chip);
        });

        // Font list
        const list = el("div", "fp-list");
        list.setAttribute("role", "listbox");
        list.addEventListener("mouseleave", unpreview);

        const sampleText = () => prefs.text.trim() || DEFAULT_SAMPLE;
        const matches = (f) =>
          (!prefs.lang || (f.langs || []).includes(prefs.lang)) &&
          (!prefs.cats.size || prefs.cats.has(f.category));

        function fillList() {
          list.innerHTML = "";
          const cur = map()[orig] || "";
          const items = [
            { value: "", label: `Original (${orig})`, font: orig, pinned: true },
            ...(cur && !isLocal(cur) ? [{ value: cur, label: `${cur} (Google)`, font: cur, pinned: true }] : []),
            ...LOCAL_FONTS.filter(matches).map((f) => ({ value: f.name, label: f.name, font: f.name })),
          ];
          items.forEach((it) => {
            const r = el("button", "fp-row", { type: "button" });
            r.setAttribute("role", "option");
            const selected = it.value === cur;
            r.setAttribute("aria-selected", String(selected));
            r.classList.toggle("is-current", selected);
            r.classList.toggle("is-pinned", !!it.pinned);
            const s = el("span", "fp-sample", { textContent: sampleText() });
            s.dir = "auto";
            s.style.fontFamily = `"${it.font}"`;
            r.append(el("span", "fp-name", { textContent: it.label }), s);
            r.addEventListener("mouseenter", () => preview(it.font));
            r.addEventListener("focus", () => preview(it.font));
            r.addEventListener("click", () => {
              closeMenu(false);
              showGoogle(false);
              setBtn(it.font, it.label);
              choose(it.value);
            });
            list.appendChild(r);
          });
          if (!items.some((i) => !i.pinned)) {
            list.appendChild(el("p", "fp-empty", {
              textContent: LOCAL_FONTS.length ? "No fonts match these filters." : "No fonts added yet.",
            }));
          }
        }
        fillList();

        // Arrow keys move between fonts
        list.addEventListener("keydown", (e) => {
          if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
          e.preventDefault();
          const rows = [...list.querySelectorAll(".fp-row")];
          const i = rows.indexOf(document.activeElement);
          rows[Math.max(0, Math.min(rows.length - 1, i + (e.key === "ArrowDown" ? 1 : -1)))]?.focus();
        });

        txt.addEventListener("input", () => {
          prefs.text = txt.value;
          list.querySelectorAll(".fp-sample").forEach((s) => { s.textContent = sampleText(); });
        });
        size.addEventListener("input", () => {
          const v = Math.max(10, Math.min(96, Number(size.value) || 28));
          prefs.size = v;
          p.style.setProperty("--fp-size", `${v}px`);
        });
        lang.addEventListener("change", () => { prefs.lang = lang.value; fillList(); });

        // Footer: Google font by name
        const foot = el("div", "fp-foot");
        const g = el("button", "fp-google", { type: "button", textContent: "Use a Google font by name…" });
        g.addEventListener("click", () => { closeMenu(); showGoogle(true); gInput.focus(); });
        foot.append(g);

        p.append(top, filters, list, foot);
        return p;
      }

      // ----- Google font name box (only after choosing "Google Fonts…") -----
      const gInput = el("input", "", { type: "text", placeholder: "Google font name" });
      gInput.setAttribute("list", "gf-list");
      const showGoogle = (on) => { gInput.hidden = !on; gInput.style.display = on ? "" : "none"; };
      showGoogle(false);

      const status = el("span", "font-status");

      async function choose(fam) {
        status.textContent = "";
        if (fam && fam !== orig) {
          try { await ensureLoaded(fam); }
          catch { status.textContent = "Couldn't load this font. Check the name."; apply(); return; }
          map()[orig] = fam;
        } else delete map()[orig];
        const shown = map()[orig] || orig;
        show(shown);
        setBtn(shown, map()[orig] ? shown : `Original (${orig})`);
        await apply();
        badge();
        onChange(map());
      }

      gInput.addEventListener("keydown", (e) => {
        if (e.key !== "Enter") return;
        e.preventDefault();
        if (gInput.value.trim()) choose(gInput.value.trim());
      });

      const dd = el("div", "font-dd");
      dd.append(btn);
      row.append(sample, dd, gInput, status);
      body.appendChild(row);
    });
  }

  if (!document.getElementById("gf-list")) {
    const dl = document.createElement("datalist");
    dl.id = "gf-list";
    dl.innerHTML = SUGGESTED.map((n) => `<option value="${n}">`).join("");
    document.body.appendChild(dl);
  }

  // Call after every redraw. Rebuilds the list only if the set of fonts changed.
  function sync(force = false) {
    const k = collectFonts(getSvgs(), isLocked).join("|");
    if (force || k !== key) { key = k; render(); }
    badge();
    return apply();
  }

  sync(true);
  return {
    sync, apply, setOpen,
    destroy: () => {
      closeOpenPicker?.();
      if (dropdown) { host.replaceChildren(); host.remove(); }
      else { toggle.remove(); body.remove(); }
    },
  };
}