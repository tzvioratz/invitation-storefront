// font-picker.js  (only dependency: ensureGoogleFont)
import { ensureGoogleFont } from "./template-renderer.js";

export const LOCAL_FONTS = [
  // { name: "My Font", file: "../assets/fonts/my-font.woff2" },
];
const SUGGESTED = ["Heebo", "Assistant", "Rubik", "Alef", "Secular One", "Suez One",
  "Miriam Libre", "Noto Serif Hebrew", "Cormorant Garamond", "Great Vibes", "Lora"];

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
    body.innerHTML = "";
    const fonts = collectFonts(getSvgs(), isLocked);
    if (dropdown) host.hidden = !fonts.length; // nothing to change: hide the whole option

    fonts.forEach((orig) => {
      const cur = map()[orig] || orig;
      const row = document.createElement("div");
      row.className = "font-row";

      const sample = document.createElement("span");
      sample.className = "font-sample";
      const show = (f) => { sample.textContent = `${f} אבג`; sample.style.fontFamily = `"${f}"`; };
      show(cur);

      // ----- custom dropdown -----
      const items = [
        { value: "", label: `Original (${orig})`, font: orig },
        ...LOCAL_FONTS.map((f) => ({ value: f.name, label: f.name, font: f.name })),
        ...(cur !== orig && !isLocal(cur) ? [{ value: cur, label: `${cur} (Google)`, font: cur }] : []),
        { value: "__google", label: "Google Fonts…", font: null },
      ];

      const dd = document.createElement("div");
      dd.className = "font-dd";
      const btn = Object.assign(document.createElement("button"), { type: "button", className: "font-dd-btn" });
      btn.setAttribute("aria-haspopup", "listbox");
      const setBtn = (font, text) => {
        btn.textContent = text + " ▾";
        btn.style.fontFamily = font ? `"${font}"` : "";
      };
      setBtn(cur === orig ? orig : cur, cur === orig ? `Original (${orig})` : cur);

      const menu = document.createElement("div");
      menu.className = "font-dd-menu";
      menu.setAttribute("role", "listbox");
      menu.hidden = true;

      // hover preview: shows the font on the card without saving it
      let seq = 0;
      const preview = async (fam) => {
        const mine = ++seq;
        await ensureLoaded(fam).catch(() => {});
        if (mine !== seq) return;
        applyFontMap(getSvgs(), { ...map(), [orig]: fam }, isLocked);
      };
      const unpreview = () => { seq++; apply(); };

      const outside = (e) => { if (!dd.contains(e.target)) closeMenu(); };
      const onKey = (e) => { if (e.key === "Escape") { closeMenu(); btn.focus(); } };
      function closeMenu(restore = true) {
        menu.hidden = true;
        document.removeEventListener("pointerdown", outside);
        document.removeEventListener("keydown", onKey);
        if (restore) unpreview(); else seq++;
      }
      function openMenu() {
        menu.hidden = false;
        document.addEventListener("pointerdown", outside);
        document.addEventListener("keydown", onKey);
      }
      btn.addEventListener("click", () => (menu.hidden ? openMenu() : closeMenu()));

      items.forEach((it) => {
        const b = Object.assign(document.createElement("button"), { type: "button", className: "font-dd-item" });
        b.setAttribute("role", "option");
        b.textContent = it.label;
        if (it.font) b.style.fontFamily = `"${it.font}"`;
        if (it.font) {
          b.addEventListener("mouseenter", () => preview(it.font));
          b.addEventListener("focus", () => preview(it.font));
        }
        b.addEventListener("mouseleave", unpreview);
        b.addEventListener("click", () => {
          closeMenu(false);
          if (it.value === "__google") { showGoogle(true); gInput.focus(); return; }
          showGoogle(false);
          setBtn(it.font, it.label);
          choose(it.value);
        });
        menu.appendChild(b);
      });
      dd.append(btn, menu);

      // ----- Google font name box (only after choosing "Google Fonts…") -----
      const gInput = document.createElement("input");
      gInput.type = "text";
      gInput.placeholder = "Google font name";
      gInput.setAttribute("list", "gf-list");
      const showGoogle = (on) => { gInput.hidden = !on; gInput.style.display = on ? "" : "none"; };
      showGoogle(false);

      const status = document.createElement("span");
      status.className = "font-status";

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
      if (dropdown) { host.replaceChildren(); host.remove(); }
      else { toggle.remove(); body.remove(); }
    },
  };
}