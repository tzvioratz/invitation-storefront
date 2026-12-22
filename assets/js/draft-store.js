

// assets/js/draft-store.js



const PREFIX = 'invStudio.';

const MAX_AGE = 30 * 24 * 60 * 60 * 1000;



const CSS = `

.draft-overlay {

  position: fixed;

  inset: 0;

  z-index: 11000;

  background: rgba(20,16,10,.62);

  display: flex;

  align-items: center;

  justify-content: center;

  padding: 16px;

  animation: draftFade .2s ease;

}



.draft-modal {

  width: min(400px, 100%);

  background: #fff;

  color: #2b2620;

  border-radius: 14px;

  padding: 25px 24px 20px;

  box-shadow: 0 12px 40px rgba(0,0,0,.3);

  font: 15px/1.5 system-ui,sans-serif;

  animation: draftSlide .2s ease;

}



.draft-modal h2 {

  margin: 0 0 8px;

  font: 600 25px/1.2 Georgia,serif;

  color: #28251f;

}



.draft-modal p {

  margin: 0 0 18px;

  color: #6e675e;

}



.draft-modal .draft-info {

  background: #f6f3ed;

  border-radius: 9px;

  padding: 13px 15px;

  margin-bottom: 20px;

}



.draft-info-label {

  display: block;

  font-size: 10px;

  font-weight: 700;

  letter-spacing: 1.2px;

  color: #948776;

  margin-bottom: 4px;

}



.draft-info strong {

  display: block;

  font-size: 14px;

}



.draft-info small {

  display: block;

  color: #81796e;

  font-size: 12px;

  margin-top: 3px;

}



.draft-actions {

  display: flex;

  flex-direction: column;

  gap: 9px;

}



.draft-actions button {

  width: 100%;

  padding: 11px 16px;

  border-radius: 8px;

  font: 600 14px system-ui,sans-serif;

  cursor: pointer;

  border: 1px solid #cfc7ba;

  background: #fff;

  color: #2b2620;

}



.draft-actions button.draft-primary {

  background: #28251f;

  color: #fff;

  border-color: #28251f;

}



.draft-actions button:hover {

  opacity: .86;

}



.draft-note {

  text-align: center;

  font-size: 11px;

  color: #a39a8d;

  margin-top: 16px;

}



@keyframes draftFade {

  from { opacity: 0; }

  to { opacity: 1; }

}



@keyframes draftSlide {

  from { opacity: 0; transform: translateY(8px); }

  to { opacity: 1; transform: translateY(0); }

}



@media(prefers-reduced-motion:reduce) {

  .draft-overlay,.draft-modal { animation:none; }

}

`;



const read = (k) => {

  try {

    const o = JSON.parse(localStorage.getItem(PREFIX + k));

    if (o && Date.now() - o.savedAt < MAX_AGE) return o;

  } catch {}

  return null;

};



const write = (k, v) => {

  try {

    localStorage.setItem(

      PREFIX + k,

      JSON.stringify({ ...v, savedAt: Date.now() })

    );

  } catch {}

};



const remove = (k) => {

  try { localStorage.removeItem(PREFIX + k); } catch {}

};



function addCSS() {

  if (document.getElementById('draft-modal-css')) return;



  const style = document.createElement('style');

  style.id = 'draft-modal-css';

  style.textContent = CSS;

  document.head.appendChild(style);

}



const CONTROLS = 'input, select, textarea';

const keyOf = (c, i) => c.name || c.id || `#${i}`;

const fire = (c) => {

  c.dispatchEvent(new Event('input', { bubbles: true }));

  c.dispatchEvent(new Event('change', { bubbles: true }));

};



export function collectControls(el) {

  const out = {};

  el?.querySelectorAll(CONTROLS).forEach((c, i) => {

    out[keyOf(c, i)] = c.type === 'checkbox' || c.type === 'radio' ? c.checked : c.value;

  });

  return out;

}



// clear: true sets every control back to empty / first option

export function restoreControls(el, values = {}, { clear = false } = {}) {

  el?.querySelectorAll(CONTROLS).forEach((c, i) => {

    const key = keyOf(c, i);

    if (!clear && !(key in values)) return;

    const v = clear ? null : values[key];

    if (c.type === 'checkbox' || c.type === 'radio') c.checked = !!v;

    else if (c.tagName === 'SELECT' && clear) c.selectedIndex = 0;

    else c.value = clear ? '' : v;

    fire(c);

  });

}



export function initDraft({



  templateId,



  root,



  getState,



  applyState,



  bannerHost,



  skipPrompt = false   // opened from a share link: load that, don't offer the saved draft



}) {

  const ownKey = 'tpl.' + templateId;



  const own = read(ownKey);

  const shared = read('shared');



  let armed = false;

  let timer;

  let modal = null;

  let lastFocus = null;



  function save() {

    if (!armed) return;



    const s = getState();



    const blank =

      !Object.keys(s.fields || {}).length &&

      !(s.extraLines || []).length &&

      !(s.removedFields || []).length &&

      !Object.keys(s.styles || {}).length &&

      !Object.keys(s.fontMap || {}).length &&
      !s.rsvp &&   // the Online RSVP section (set only once something's filled in)
      !Object.values(s.addOns || {}).some((a) => a && a.enabled);   // an add-on was chosen



    if (blank) remove(ownKey);

    else write(ownKey, s);



    const prev = read('shared') || {

      fields: {},

      contact: {}

    };



    const fields = { ...prev.fields };



    for (const [k, v] of Object.entries(s.fields || {})) {

      if (v) fields[k] = v;

    }



        write('shared', { fields, contact: s.contact || prev.contact, qty: s.qty,

                         picker: s.picker || prev.picker });

  }



  function schedule() {

    clearTimeout(timer);

    timer = setTimeout(save, 400);

  }



  root.addEventListener('input', schedule);

  root.addEventListener('change', schedule);

  root.addEventListener('draft:changed', schedule);



  window.addEventListener('pagehide', save);



  document.addEventListener('visibilitychange', () => {

    if (document.hidden) save();

  });



  function closeModal() {

    if (!modal) return;



    modal.remove();

    modal = null;



    document.removeEventListener('keydown', onKey, true);



    lastFocus?.focus?.();

  }



  function onKey(e) {

    if (e.key === 'Escape') {

      e.preventDefault();

      closeModal();

    }

  }



  function showModal({

    title,

    message,

    buttons,

    note

  }) {

    addCSS();



    lastFocus = document.activeElement;



    const overlay = document.createElement('div');

    overlay.className = 'draft-overlay';



    const dialog = document.createElement('div');

    dialog.className = 'draft-modal';



    dialog.setAttribute('role', 'dialog');

    dialog.setAttribute('aria-modal', 'true');

    dialog.setAttribute('aria-labelledby', 'draft-title');



    const heading = document.createElement('h2');

    heading.id = 'draft-title';

    heading.textContent = title;



    const description = document.createElement('p');

    description.textContent = message;



    const info = document.createElement('div');

    info.className = 'draft-info';



    const label = document.createElement('span');

    label.className = 'draft-info-label';

    label.textContent = 'SAVED ON THIS DEVICE';



    const strong = document.createElement('strong');

    strong.textContent = '';



    const small = document.createElement('small');

    small.textContent = '';



    info.append(label, strong, small);



    const actions = document.createElement('div');

    actions.className = 'draft-actions';



    buttons.forEach(([text, fn], index) => {

      const button = document.createElement('button');

      button.type = 'button';

      button.textContent = text;



      if (index === 0) button.className = 'draft-primary';



      button.addEventListener('click', async () => {

        button.disabled = true;



        try {

          await fn();

          closeModal();

        } catch (err) {

          console.error('Draft action failed:', err);

          button.disabled = false;

        }

      });



      actions.appendChild(button);

    });



    const footer = document.createElement('div');

    footer.className = 'draft-note';

    footer.textContent = note;



    dialog.append(heading, description, info, actions, footer);

    overlay.appendChild(dialog);

    document.body.appendChild(overlay);



    modal = overlay;



    document.addEventListener('keydown', onKey, true);



    // Clicking outside simply dismisses the dialog.

    overlay.addEventListener('click', (e) => {

      if (e.target === overlay) closeModal();

    });



    actions.querySelector('button')?.focus();

  }



  (async () => {



    if (skipPrompt) {

      armed = true;

      return;

    }



    if (own) {

      showModal({

        title: 'Welcome back!',

        message:

          'We found your previously saved invitation edits. Would you like to continue where you left off?',

        buttons: [

          ['Restore my draft', async () => {

            await applyState(own, { valuesOnly: false });

            armed = true;

          }],

          ['Start fresh', () => {

            remove(ownKey);

            armed = true;

          }]

        ],

        note: 'Drafts are saved on this device for up to 30 days.'

      });



    } else if (

      shared &&

      Object.keys(shared.fields || {}).length

    ) {

      showModal({

        title: 'Welcome back!',

        message:

          'We found information from your last invitation. Would you like to use it again?',

        buttons: [

          ['Use previous information', async () => {

            await applyState(shared, { valuesOnly: true });

            armed = true;

          }],

          ['Start without it', async () => {

            await applyState(

              { reset: true },

              { valuesOnly: true }

            );

            armed = true;

          }]

        ],

        note: 'You can change any information before submitting.'

      });



    } else {

      armed = true;

    }

  })();



  return {

    clear() {

      armed = false;

      clearTimeout(timer);



      // Clear this template only.

      remove(ownKey);

    },



    reset() {

      clearTimeout(timer);

      remove(ownKey);

      remove('shared');



      bannerHost?.querySelectorAll('.draft-banner')

        .forEach(el => el.remove());



      closeModal();

      armed = true;

    }

  };

}
