// assets/js/draft-store.js
const PREFIX = 'invStudio.';
const MAX_AGE = 30 * 24 * 60 * 60 * 1000;

const read = (k) => {
  try {
    const o = JSON.parse(localStorage.getItem(PREFIX + k));
    if (o && Date.now() - o.savedAt < MAX_AGE) return o;
  } catch {}
  return null;
};
const write = (k, v) => {
  try { localStorage.setItem(PREFIX + k, JSON.stringify({ ...v, savedAt: Date.now() })); } catch {}
};

export function initDraft({ templateId, root, getState, applyState, bannerHost }) {
  const ownKey = 'tpl.' + templateId;
  const own = read(ownKey);
  const shared = read('shared');
  let armed = false;
  let timer;

  const save = () => {
    if (!armed) return;
    const s = getState();

    const blank =
      !Object.keys(s.fields || {}).length &&
      !(s.extraLines || []).length &&
      !(s.removedFields || []).length &&
      !Object.keys(s.styles || {}).length;

    if (blank) localStorage.removeItem(PREFIX + ownKey);
    else write(ownKey, s);

    const prev = read('shared') || { fields: {}, contact: {} };
    const fields = { ...prev.fields };
    for (const [k, v] of Object.entries(s.fields || {})) if (v) fields[k] = v;
    write('shared', { fields, contact: s.contact || prev.contact, qty: s.qty });
  };
    
  const schedule = () => { clearTimeout(timer); timer = setTimeout(save, 400); };

  root.addEventListener('input', schedule);
  root.addEventListener('change', schedule);
  root.addEventListener('draft:changed', schedule);
  addEventListener('pagehide', save);
  document.addEventListener('visibilitychange', () => { if (document.hidden) save(); });

  const banner = (text, buttons) => {
    const el = document.createElement('div');
    el.className = 'draft-banner';
    el.append(text + ' ');
    buttons.forEach(([label, fn]) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = label;
      b.onclick = async () => { await fn(); el.remove(); armed = true; };
      el.append(b);
    });
    bannerHost.prepend(el);
  };

  (async () => {
    if (own) {
      banner('Restore your previous edits?', [
        ['Restore', () => applyState(own, { valuesOnly: false })],
        ['Start fresh', () => localStorage.removeItem(PREFIX + ownKey)],
      ]);
    } else if (shared && Object.keys(shared.fields || {}).length) {
      await applyState(shared, { valuesOnly: true });
      armed = true; // typing is saved right away, the banner is just a notice
      banner('Filled from your last invitation.', [
        ['Undo', () => applyState({ reset: true }, { valuesOnly: true })],
        ['Keep', () => {}],
      ]);
    } else {
      armed = true;
    }
  })();

  // call this after a successful order so nothing gets re-saved by pagehide
    return {
    clear() {
      armed = false;
      clearTimeout(timer);
      Object.keys(localStorage).filter(k => k.startsWith(PREFIX)).forEach(k => localStorage.removeItem(k));
    },
    reset() {
      clearTimeout(timer);
      Object.keys(localStorage).filter(k => k.startsWith(PREFIX)).forEach(k => localStorage.removeItem(k));
      bannerHost.querySelectorAll('.draft-banner').forEach(el => el.remove());
      armed = true; // keep autosaving whatever they type next
    }
  };
}