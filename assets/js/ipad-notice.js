// ipad-notice.js
// Small dismissible notice for iPad / iPhone visitors: the preview there
// may not match the printed invitation exactly. Shown once per device.

const KEY = "invStudio.ipadNoticeDismissed";

function isAppleTouchDevice() {
    const ua = navigator.userAgent;
    return /iPad|iPhone|iPod/.test(ua) ||
        (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1); // iPadOS reports as a Mac
}

const CSS = `
.ipad-notice {
  position: fixed;
  left: 50%;
  bottom: 18px;
  transform: translateX(-50%);
  z-index: 9000;
  width: min(440px, calc(100% - 32px));
  background: #fffefa;
  color: #2b2620;
  border: 1px solid #e5dfd4;
  border-left: 4px solid #b49a68;
  border-radius: 10px;
  box-shadow: 0 10px 30px rgba(0,0,0,.18);
  padding: 14px 16px;
  font: 14px/1.5 "DM Sans", system-ui, sans-serif;
  animation: ipadNoticeIn .25s ease;
}
.ipad-notice strong { display: block; margin-bottom: 4px; color: #182638; }
.ipad-notice p { margin: 0 0 12px; color: #5e5a52; }
.ipad-notice button {
  padding: 8px 18px;
  border: 0;
  border-radius: 6px;
  background: #26384d;
  color: #fff;
  font: 600 13px "DM Sans", system-ui, sans-serif;
  cursor: pointer;
}
@keyframes ipadNoticeIn { from { opacity: 0; transform: translate(-50%, 10px); } to { opacity: 1; transform: translate(-50%, 0); } }
@media (prefers-reduced-motion: reduce) { .ipad-notice { animation: none; } }
`;

export function showIpadNotice() {
    if (!isAppleTouchDevice()) return;
    try { if (localStorage.getItem(KEY)) return; } catch { /* storage blocked: show it */ }

    const style = document.createElement("style");
    style.textContent = CSS;
    document.head.append(style);

    const box = document.createElement("div");
    box.className = "ipad-notice";
    box.setAttribute("role", "status");
    box.innerHTML = `
        <strong>Viewing on an iPad or iPhone?</strong>
        <p>Some details, such as letter spacing in Hebrew text, may look slightly different here
        than on your printed invitation. For the most accurate preview, check your design on a computer.</p>
        <button type="button">Got it</button>`;

    box.querySelector("button").addEventListener("click", () => {
        try { localStorage.setItem(KEY, "1"); } catch { /* ignore */ }
        box.remove();
    });

    // Wait a moment so it doesn't appear on top of the tour or the draft prompt.
    setTimeout(() => document.body.append(box), 1500);
}