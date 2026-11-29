/* monogram-panel.js — the monogram controls, shared by the editor and the print page.
 *
 * Built for pages that rebuild their preview <svg> on every redraw (the editor does),
 * so it never holds on to an svg. The host:
 *   - renders the monogram into each page SVG it draws:  renderMonogram(svg, mono)  (only on mono.page)
 *   - calls panel.attach() at the end of every redraw, so the drag handles land on the new SVG
 *
 * mountMonogramPanel(container, {
 *   getSvg,        // () => the live (large) preview <svg> right now
 *   getMono,       // () => current mono object or null (host owns the state)
 *   setMono,       // (mono|null) => void
 *   getPage,       // () => index of the page currently shown
 *   redraw,        // () => full redraw of the host's preview (must end by calling panel.attach())
 *   onChange,      // optional, light: called while dragging/resizing/fading (e.g. refresh thumbnails)
 *   allowUpload,   // false on the print page: position / behind / opacity only
 * }) → { attach, destroy }
 */
import {
  newMonogram, readMonogramFile, renderMonogram, initMonogramDrag, monogramOverlaps,
} from './monogram.js';

export function mountMonogramPanel(container, {
  getSvg, getMono, setMono, getPage = () => 0,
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
      <p class="monogram-hint">Drag the monogram on the preview to move it. Drag the round handle to resize.</p>
      <label><input type="checkbox" class="monogram-behind"> Place behind the text</label>
      <label>Opacity <input type="range" class="monogram-opacity" min="10" max="100" step="5"></label>
      <button type="button" class="monogram-movepage" hidden>Move monogram to this page</button>
      <button type="button" class="monogram-remove">Remove monogram</button>
    </div>`;

  const fileInput = container.querySelector('input[type=file]');
  const msg = container.querySelector('.monogram-msg');
  const controls = container.querySelector('.monogram-controls');
  const behind = container.querySelector('.monogram-behind');
  const opacity = container.querySelector('.monogram-opacity');
  const moveBtn = container.querySelector('.monogram-movepage');
  const removeBtn = container.querySelector('.monogram-remove');

  let drag = null;
  let lowRes = false;
  let notice = '';

  const doRedraw = redraw || (() => { renderMonogram(getSvg(), getMono()); attach(); });

  function showMessages() {
    const parts = [];
    if (notice) parts.push(notice);
    if (lowRes && getMono()) parts.push('This image is small and may print blurry. A larger PNG (900 px or more) or an SVG is better.');
    const svg = getSvg();
    const m = getMono();
    if (drag && svg && m && monogramOverlaps(svg).length) {
      parts.push('The monogram overlaps some wording. Move it, or tick "Place behind the text".');
    }
    msg.textContent = parts.join(' ');
  }

  // Call at the end of every redraw of the host's preview.
  function attach() {
    if (drag) { drag.destroy(); drag = null; }
    const m = getMono();
    const svg = getSvg();
    const here = m && m.page === getPage();

    controls.hidden = !m;
    moveBtn.hidden = !(m && !here);
    if (m) {
      behind.checked = !!m.behind;
      opacity.value = Math.round((m.opacity ?? 1) * 100);
    }
    if (here && svg) {
      drag = initMonogramDrag(svg, getMono, (mm) => {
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
      setMono(newMonogram({ ...r, page: getPage() }));
      doRedraw();
    } catch (err) {
      notice = err.message || 'Could not use that file.';
      fileInput.value = '';
      showMessages();
    }
  });

  behind.addEventListener('change', () => {
    const m = getMono(); if (!m) return;
    m.behind = behind.checked;
    setMono(m); doRedraw();
  });

  opacity.addEventListener('input', () => {
    const m = getMono(); if (!m) return;
    m.opacity = Number(opacity.value) / 100;
    setMono(m);
    const svg = getSvg();
    if (svg && m.page === getPage()) renderMonogram(svg, m);
    onChange(m);
  });

  moveBtn.addEventListener('click', () => {
    const m = getMono(); if (!m) return;
    m.page = getPage();
    setMono(m); doRedraw();
  });

  removeBtn.addEventListener('click', () => {
    lowRes = false;
    notice = '';
    fileInput.value = '';
    setMono(null); doRedraw();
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
