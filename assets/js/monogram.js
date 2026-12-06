/* monogram.js — shared by the editor, the print page and the order review.
 *
 * mono = { src, mime, fileId, aspect, behind, opacity, pages }
 *   pages   { [pageIndex]: { x, y, w } }, one placement per invitation page it appears on
 *   x, y    centre of the monogram, as 0–1 fractions of that page's viewBox
 *   w       width as a fraction of the viewBox width (height follows aspect)
 *   aspect  natural width / height
 *   src     data URI (never saved to the sheet; only fileId is)
 *   behind, opacity apply to every page the monogram is on
 */

export const MONOGRAM_LIMITS = {
  maxBytes: 2 * 1024 * 1024, // keep in sync with MONO_MAX_BYTES in the Apps Script
  maxPx: 1200,               // PNGs are downscaled to this on the longest side
  minPrintPx: 900,           // below this, warn about print quality
  types: ['image/png', 'image/svg+xml'],
};

// Keep identical to MONO_SVG_BAD_ in the Apps Script.
const SVG_BAD = /<script|<foreignObject|<iframe|<embed|<object|<!ENTITY|javascript:|\bon[a-z]+\s*=|(?:xlink:)?href\s*=\s*["']\s*(?:https?:)?\/\//i;

const NS = 'http://www.w3.org/2000/svg';
const XLINK = 'http://www.w3.org/1999/xlink';
const LAYER_ID = 'monogram-layer';
const UI_ID = 'monogram-ui';

/* ───────────── model ───────────── */

const DEFAULT_PLACEMENT = { x: 0.5, y: 0.5, w: 0.3 };
const r4 = (n) => Math.round(n * 10000) / 10000;

export function newMonogram({ src, mime, aspect, page = 0 }) {
  return { src, mime, aspect, fileId: '', behind: true, opacity: 1, pages: { [page]: { ...DEFAULT_PLACEMENT } } };
}

export const placementOf = (m, page) => (m && m.pages && m.pages[page]) || null;

export const placementPages = (m) =>
  m && m.pages ? Object.keys(m.pages).map(Number).filter(Number.isInteger).sort((a, b) => a - b) : [];

export const hasPlacements = (m) => placementPages(m).length > 0;

// New pages start with the same position and size as the first existing one.
export function addPlacement(m, page) {
  if (placementOf(m, page)) return;
  const first = placementOf(m, placementPages(m)[0]);
  m.pages[page] = { ...(first || DEFAULT_PLACEMENT) };
}

export function removePlacement(m, page) {
  delete m.pages[page];
}

// Returns '' when the monogram is on no page (nothing to save).
export function serializeMonogram(m) {
  if (!m || !hasPlacements(m)) return '';
  const pages = {};
  placementPages(m).forEach((i) => {
    const p = m.pages[i];
    pages[i] = { x: r4(p.x), y: r4(p.y), w: r4(p.w) };
  });
  return JSON.stringify({ fileId: m.fileId, aspect: r4(m.aspect), behind: !!m.behind, opacity: r4(m.opacity ?? 1), pages });
}

export function parseMonogram(str) {
  if (!str) return null;
  try {
    const o = typeof str === 'string' ? JSON.parse(str) : str;
    if (!o || !o.fileId) return null;
    let pages = o.pages;
    if (!pages && o.x !== undefined) pages = { [o.page | 0]: { x: o.x, y: o.y, w: o.w } }; // older single-page format
    if (!pages) return null;
    return { src: '', mime: '', behind: true, opacity: 1, aspect: 1, ...o, pages };
  } catch { return null; }
}

/* ───────────── reading + validating an upload ───────────── */

export async function readMonogramFile(file) {
  const { types, maxBytes, maxPx, minPrintPx } = MONOGRAM_LIMITS;
  const mime = file.type || (/\.svg$/i.test(file.name) ? 'image/svg+xml' : '');
  if (!types.includes(mime)) throw new Error('Please upload a PNG or SVG file.');

  if (mime === 'image/svg+xml') {
    if (file.size > maxBytes) throw new Error('That SVG is over 2 MB. Please use a smaller file.');
    const text = await file.text();
    if (SVG_BAD.test(text)) throw new Error('This SVG contains scripts or external links, which are not allowed.');
    return { src: textToDataUri(text, mime), mime, aspect: svgAspect(text), lowRes: false };
  }

  // PNG: re-encode through a canvas (downscales big files, strips anything odd)
  const url = URL.createObjectURL(file);
  try {
    const img = await loadImage(url);
    const nw = img.naturalWidth, nh = img.naturalHeight;
    if (!nw || !nh) throw new Error('Could not read that image.');
    const scale = Math.min(1, maxPx / Math.max(nw, nh));
    const c = document.createElement('canvas');
    c.width = Math.round(nw * scale);
    c.height = Math.round(nh * scale);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    const src = c.toDataURL('image/png');
    if (src.length * 0.75 > maxBytes) throw new Error('That PNG is too large even after resizing. Please use a simpler image.');
    return { src, mime, aspect: nw / nh, lowRes: Math.max(nw, nh) < minPrintPx };
  } finally {
    URL.revokeObjectURL(url);
  }
}

function loadImage(url) {
  return new Promise((res, rej) => {
    const i = new Image();
    i.onload = () => res(i);
    i.onerror = () => rej(new Error('Could not read that image.'));
    i.src = url;
  });
}

function svgAspect(text) {
  const el = new DOMParser().parseFromString(text, 'image/svg+xml').documentElement;
  if (!el || el.nodeName.toLowerCase() !== 'svg') throw new Error('That file is not a valid SVG.');
  const vb = (el.getAttribute('viewBox') || '').trim().split(/[\s,]+/).map(Number);
  if (vb.length === 4 && vb[2] > 0 && vb[3] > 0) return vb[2] / vb[3];
  const w = parseFloat(el.getAttribute('width')), h = parseFloat(el.getAttribute('height'));
  return w > 0 && h > 0 ? w / h : 1;
}

function textToDataUri(text, mime) {
  const bytes = new TextEncoder().encode(text);
  let bin = '';
  bytes.forEach((b) => { bin += String.fromCharCode(b); });
  return `data:${mime};base64,${btoa(bin)}`;
}

/* ───────────── rendering ───────────── */

function viewBoxOf(svg) {
  const vb = svg.viewBox && svg.viewBox.baseVal;
  if (vb && vb.width) return { x: vb.x, y: vb.y, w: vb.width, h: vb.height };
  return { x: 0, y: 0, w: 396, h: 612 };
}

function geom(svg, aspect, p) {
  const vb = viewBoxOf(svg);
  const w = p.w * vb.w;
  const h = w / aspect;
  return { vb, w, h, cx: vb.x + p.x * vb.w, cy: vb.y + p.y * vb.h };
}

// Idempotent: call after every (re)render of a page's SVG, passing that page's index.
// Removes the monogram from the SVG if it has no placement on that page.
export function renderMonogram(svg, m, page = 0) {
  let layer = svg.querySelector('#' + LAYER_ID);
  const p = placementOf(m, page);
  if (!m || !m.src || !p) { if (layer) layer.remove(); return; }

  if (!layer) {
    layer = document.createElementNS(NS, 'g');
    layer.setAttribute('id', LAYER_ID);
    layer.appendChild(document.createElementNS(NS, 'image'));
  }
  const img = layer.firstChild;
  const g = geom(svg, m.aspect, p);
  img.setAttribute('href', m.src);
  img.setAttributeNS(XLINK, 'xlink:href', m.src); // older editors (Illustrator, Inkscape) want this one
  img.setAttribute('x', g.cx - g.w / 2);
  img.setAttribute('y', g.cy - g.h / 2);
  img.setAttribute('width', g.w);
  img.setAttribute('height', g.h);
  img.setAttribute('preserveAspectRatio', 'xMidYMid meet');
  img.setAttribute('opacity', m.opacity ?? 1);
  placeLayer(svg, layer, !!m.behind);
}

function topLevelAncestor(svg, el) {
  while (el && el.parentNode !== svg) el = el.parentNode;
  return el;
}

function placeLayer(svg, layer, behind) {
  const ui = svg.querySelector('#' + UI_ID);
  let before = null;
  if (behind) {
    // Template can mark where text starts with data-monogram-anchor; otherwise use the first data-field.
    const marker = svg.querySelector('[data-monogram-anchor]') || svg.querySelector('[data-field]');
    before = marker ? topLevelAncestor(svg, marker) : null;
  }
  if (!before) before = ui; // "in front": just under the editing handles (or at the end)
  if (before === layer) return;
  if (layer.parentNode === svg && layer.nextElementSibling === before) return; // already right
  if (before) svg.insertBefore(layer, before); else svg.appendChild(layer);
}

// Re-adds the monogram if the template renderer wipes and rebuilds the SVG's children.
export function keepMonogram(svg, getMono, page = 0) {
  let busy = false;
  const mo = new MutationObserver(() => {
    if (busy) return;
    busy = true;
    mo.disconnect();
    renderMonogram(svg, getMono(), page);
    mo.observe(svg, { childList: true });
    busy = false;
  });
  mo.observe(svg, { childList: true });
  return () => mo.disconnect();
}

// Fields whose text box overlaps the monogram (advisory only).
export function monogramOverlaps(svg) {
  const img = svg.querySelector('#' + LAYER_ID + ' image');
  if (!img) return [];
  const a = img.getBoundingClientRect();
  const hit = new Set();
  svg.querySelectorAll('[data-field]').forEach((el) => {
    if (el.closest('#' + LAYER_ID) || el.closest('#' + UI_ID)) return;
    const b = el.getBoundingClientRect();
    if (!b.width || !b.height) return;
    if (a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top) {
      hit.add(el.getAttribute('data-field'));
    }
  });
  return [...hit];
}

// Call on a clone before exporting/printing SVG so the drag handles don't come along.
export function stripMonogramUi(root) {
  root.querySelectorAll('#' + UI_ID).forEach((n) => n.remove());
}

/* ───────────── drag + resize ───────────── */

// Remembered across redraws, so the box doesn't vanish every time the preview re-renders.
let monoSelected = false;

export function initMonogramDrag(svg, getMono, getPage, onChange, opts = {}) {
  // Clicks inside these elements (e.g. the monogram settings panel) keep the box showing.
  const keepSelectedWithin = opts.keepSelectedWithin ?? '#monogramPanel';

  const ui = document.createElementNS(NS, 'g');
  ui.setAttribute('id', UI_ID);
  const box = document.createElementNS(NS, 'rect');
  box.setAttribute('fill', 'rgba(0,0,0,0)');
  box.setAttribute('stroke', '#2a6df4');
  box.setAttribute('stroke-width', '1');
  box.setAttribute('stroke-dasharray', '4 3');
  box.style.cursor = 'move';
  box.style.touchAction = 'none';
  const knob = document.createElementNS(NS, 'circle');
  knob.setAttribute('r', '6');
  knob.setAttribute('fill', '#fff');
  knob.setAttribute('stroke', '#2a6df4');
  knob.setAttribute('stroke-width', '1.5');
  knob.style.cursor = 'nwse-resize';
  knob.style.touchAction = 'none';
  ui.append(box, knob);
  svg.appendChild(ui);

  const place = () => placementOf(getMono(), getPage());
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  let grab = { dx: 0, dy: 0 };

  function setSelected(on) {
    monoSelected = !!on;
    ui.setAttribute('visibility', monoSelected ? 'visible' : 'hidden');
  }

  function update() {
    const m = getMono();
    const p = place();
    if (!m || !p) return;
    const g = geom(svg, m.aspect, p);
    box.setAttribute('x', g.cx - g.w / 2);
    box.setAttribute('y', g.cy - g.h / 2);
    box.setAttribute('width', g.w);
    box.setAttribute('height', g.h);
    knob.setAttribute('cx', g.cx + g.w / 2);
    knob.setAttribute('cy', g.cy + g.h / 2);
    if (svg.lastElementChild !== ui) svg.appendChild(ui);
  }

  function toSvg(evt) {
    const pt = svg.createSVGPoint();
    pt.x = evt.clientX; pt.y = evt.clientY;
    return pt.matrixTransform(svg.getScreenCTM().inverse());
  }

  // Is the pointer over the monogram's area? (Works even when it sits behind the text.)
  function hitsMonogram(evt) {
    const m = getMono();
    const p = place();
    if (!m || !m.src || !p) return false;
    const g = geom(svg, m.aspect, p);
    const pt = toSvg(evt);
    return Math.abs(pt.x - g.cx) <= g.w / 2 && Math.abs(pt.y - g.cy) <= g.h / 2;
  }

  function start(target, onMove) {
    return (e) => {
      const p0 = place();
      if (!p0) return;
      e.preventDefault();
      target.setPointerCapture(e.pointerId);
      const vb = viewBoxOf(svg);
      const pt0 = toSvg(e);
      grab = { dx: (pt0.x - vb.x) / vb.w - p0.x, dy: (pt0.y - vb.y) / vb.h - p0.y };

      const move = (ev) => {
        const m = getMono();
        const p = place();
        if (!m || !p) return;
        onMove(ev, p, m);
        renderMonogram(svg, m, getPage());
        update();
        onChange(m);
      };
      const done = () => {
        target.removeEventListener('pointermove', move);
        target.removeEventListener('pointerup', done);
        target.removeEventListener('pointercancel', done);
      };
      target.addEventListener('pointermove', move);
      target.addEventListener('pointerup', done);
      target.addEventListener('pointercancel', done);
    };
  }

  const startMove = start(box, (ev, p) => {
    const pt = toSvg(ev);
    const vb = viewBoxOf(svg);
    p.x = clamp((pt.x - vb.x) / vb.w - grab.dx, 0, 1);
    p.y = clamp((pt.y - vb.y) / vb.h - grab.dy, 0, 1);
  });

  box.addEventListener('pointerdown', startMove);

  knob.addEventListener('pointerdown', start(knob, (ev, p, m) => {
    const pt = toSvg(ev);
    const g = geom(svg, m.aspect, p);
    p.w = clamp((2 * (pt.x - g.cx)) / g.vb.w, 0.05, 1);
  }));

  // Click on the monogram → show the box (and start dragging right away).
  // Click anywhere else → hide it.
  function onDocPointerDown(e) {
    if (!svg.isConnected) { cleanup(); return; } // this preview was replaced by a redraw
    const t = e.target;
    if (ui.contains(t)) return; // already grabbing the box or knob
    if (svg.contains(t) && hitsMonogram(e)) {
      setSelected(true);
      update();
      startMove(e);
      return;
    }
    if (keepSelectedWithin && t.closest && t.closest(keepSelectedWithin)) return;
    setSelected(false);
  }

  function onKeyDown(e) {
    if (e.key === 'Escape') setSelected(false);
  }

  function cleanup() {
    document.removeEventListener('pointerdown', onDocPointerDown);
    document.removeEventListener('keydown', onKeyDown);
  }

  document.addEventListener('pointerdown', onDocPointerDown);
  document.addEventListener('keydown', onKeyDown);

  setSelected(monoSelected);
  update();

  return {
    update,
    select: () => { setSelected(true); update(); },
    deselect: () => setSelected(false),
    destroy: () => { cleanup(); ui.remove(); },
  };
}

/* ───────────── talking to the Apps Script ───────────── */

const srcCache = new Map();

// Sends the file to the private Drive folder; sets and returns m.fileId.
export async function uploadMonogram(m, { scriptUrl }) {
  const res = await fetch(scriptUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' }, // avoids a CORS preflight
    body: JSON.stringify({ action: 'monogramUpload', mime: m.mime, data: m.src.split(',')[1] }),
  });
  const j = await res.json();
  if (!j.ok) throw new Error(j.error || 'Monogram upload failed.');
  m.fileId = j.fileId;
  return j.fileId;
}

// Print page: turns a saved fileId back into a data URI (cached, so reloads cost no script calls).
export async function loadMonogramSrc(m, { scriptUrl, key }) {
  if (m.src) return m.src;
  if (srcCache.has(m.fileId)) return srcCache.get(m.fileId);
  try {
    const s = sessionStorage.getItem('mono:' + m.fileId);
    if (s) { srcCache.set(m.fileId, s); return s; }
  } catch { /* storage unavailable */ }

  const url = `${scriptUrl}?action=monogram&id=${encodeURIComponent(m.fileId)}&key=${encodeURIComponent(key)}`;
  const j = await (await fetch(url)).json();
  if (!j.ok) throw new Error(j.error || 'Could not load the monogram.');
  const src = `data:${j.mime};base64,${j.data}`;
  srcCache.set(m.fileId, src);
  try { sessionStorage.setItem('mono:' + m.fileId, src); } catch { /* too big or unavailable */ }
  return src;
}

// The key lives in the admin's browser only, never in the shipped source.
export function getReadKey() {
  let k = '';
  try { k = localStorage.getItem('monogramKey') || ''; } catch { /* ignore */ }
  if (!k) {
    k = (prompt('Monogram access key (MONOGRAM_READ_KEY from Script Properties):') || '').trim();
    if (k) { try { localStorage.setItem('monogramKey', k); } catch { /* ignore */ } }
  }
  return k;
}
