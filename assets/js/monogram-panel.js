/* monogram-panel.js — the monogram controls, shared by the editor and the print page.
 *
 * One uploaded file can appear on several pages, each with its own position and size.
 * "Behind the text" and opacity apply to every page.
 *
 * Built for hosts that rebuild their preview <svg> on every redraw (the editor does), so it
 * never holds on to an svg. The host:
 *   - calls renderMonogram(svg, mono, pageIndex) for every page SVG it draws
 *   - calls panel.attach() at the end of every redraw, so the drag handles land on the new SVG
 *
 * mountMonogramPanel(container, {
 *   getSvg,         // () => the live (large) preview <svg> right now
 *   getMono,        // () => current mono object or null (host owns the state)
 *   setMono,        // (mono|null) => void
 *   getPage,        // () => index of the page currently shown, or -1 when the current view can't carry
 *                   //    a monogram (add-on pages, HTML pages): the add/remove button is then hidden
 *   getPageLabel,   // (index) => label for a page, e.g. "Response card"
 *   redraw,         // () => full redraw of the host's preview (must end by calling panel.attach())
 *   onChange,       // optional, light: called while dragging/resizing/fading (e.g. refresh thumbnails)
 *   allowUpload,    // false on the print page: no new files
 * }) → { attach, destroy }
 */
import {
  newMonogram, readMonogramFile, renderMonogram, initMonogramDrag, monogramOverlaps,
  placementOf, placementPages, hasPlacements, addPlacement, removePlacement,
} from './monogram.js';

export function mountMonogramPanel(container, {
  getSvg, getMono, setMono, getPage = () => 0, getPageLabel = (i) => `Page ${i + 1}`,
  redraw, onChange = () => {}, allowUpload = true,
}) {
  container.classList.add('monogram-panel');
  container.innerHTML = `
    <div class="monogram-upload"${allowUpload ? '' : ' hidden'}>
      <label>Upload a monogram (PNG or SVG)
        <input type="file" accept=".png,.svg,image/png,image/svg+xml">
      </label>
    </div>
    <div class="monogram-msg" role="status"></div>
    <div class="monogram-controls" hidden>
      <p class="monogram-pages"></p>
      <button type="button" class="monogram-here"></button>
      <p class="monogram-hint">Drag the monogram on the preview to move it. Drag the round handle to resize.</p>
      <label><input type="checkbox" class="monogram-behind"> Place behind the text (all pages)</label>
      <label>Opacity <input type="range" class="monogram-opacity" min="10" max="100" step="5"></label>
      <button type="button" class="monogram-remove">Remove monogram</button>
    </div>`;

  const fileInput = container.querySelector('input[type=file]');
  const msg = container.querySelector('.monogram-msg');
  const controls = container.querySelector('.monogram-controls');
  const pagesLine = container.querySelector('.monogram-pages');
  const hereBtn = container.querySelector('.monogram-here');
  const hint = container.querySelector('.monogram-hint');
  const behind = container.querySelector('.monogram-behind');
  const opacity = container.querySelector('.monogram-opacity');
  const removeBtn = container.querySelector('.monogram-remove');

  let drag = null;
  let lowRes = false;
  let notice = '';

  const doRedraw = redraw || (() => { renderMonogram(getSvg(), getMono(), getPage()); attach(); });

  function showMessages() {
    const parts = [];
    if (notice) parts.push(notice);
    if (lowRes && getMono()) parts.push('This image is small and may print blurry. A larger PNG (900 px or more) or an SVG is better.');
    const svg = getSvg();
    if (drag && svg && monogramOverlaps(svg).length) {
      parts.push('The monogram overlaps some wording. Move it, or tick "Place behind the text".');
    }
    msg.textContent = parts.join(' ');
  }

  // Call at the end of every redraw of the host's preview.
  function attach() {
    if (drag) { drag.destroy(); drag = null; }
    const m = getMono();
    const svg = getSvg();
    const page = getPage();
    const usable = page >= 0;
    const here = usable && !!placementOf(m, page);

    controls.hidden = !m;
    if (m) {
      const pages = placementPages(m);
      pagesLine.textContent = pages.length
        ? 'Shown on: ' + pages.map(getPageLabel).join(', ') + '.'
        : 'Not shown on any page yet.';
      hereBtn.textContent = here ? 'Remove from this page' : 'Add to this page';
      hereBtn.hidden = !usable;
      hint.hidden = !here;
      behind.checked = !!m.behind;
      opacity.value = Math.round((m.opacity ?? 1) * 100);
    }
    if (here && svg) {
      drag = initMonogramDrag(svg, getMono, getPage, (mm) => {
        setMono(mm);
        showMessages();
        onChange(mm);
      });
    }
    showMessages();
  }

  fileInput.addEventListener('change', async () => {
    const file = fileInput.files[0];
    if (!file) return;
    notice = 'Reading file…';
    showMessages();
    try {
      const r = await readMonogramFile(file);
      lowRes = r.lowRes;
      notice = '';
      const old = getMono();
      const next = newMonogram({ ...r, page: getPage() });
      if (old) { // replacing the file keeps where it was placed
        next.behind = old.behind;
        next.opacity = old.opacity;
        if (hasPlacements(old)) next.pages = JSON.parse(JSON.stringify(old.pages));
      }
      setMono(next);
      doRedraw();
    } catch (err) {
      notice = err.message || 'Could not use that file.';
      fileInput.value = '';
      showMessages();
    }
  });

  hereBtn.addEventListener('click', () => {
    const m = getMono(); if (!m) return;
    if (placementOf(m, getPage())) removePlacement(m, getPage());
    else addPlacement(m, getPage());
    setMono(m);
    doRedraw();
  });

  behind.addEventListener('change', () => {
    const m = getMono(); if (!m) return;
    m.behind = behind.checked;
    setMono(m);
    doRedraw();
  });

  opacity.addEventListener('input', () => {
    const m = getMono(); if (!m) return;
    m.opacity = Number(opacity.value) / 100;
    setMono(m);
    const svg = getSvg();
    if (svg && getPage() >= 0) renderMonogram(svg, m, getPage());
    onChange(m);
  });

  removeBtn.addEventListener('click', () => {
    lowRes = false;
    notice = '';
    fileInput.value = '';
    setMono(null);
    doRedraw();
  });

  attach();
  return {
    attach,
    destroy() {
      if (drag) drag.destroy();
      container.innerHTML = '';
    },
  };
}
