// tour-steps.js - edit this file to change the tour. Nothing else needs touching.
//
// target : CSS selector (or array of fallbacks). Omit for a centered message.
// before : optional function run before the step shows (e.g. open a panel).
// after  : optional function run when leaving the step (undo what before() did).
// Steps whose target isn't on the page (or is hidden) are skipped automatically.

// --- helper: open the first line's "advanced" panel for the steps inside it ---
const ADV_TOGGLE = '#fieldControls .field-label-row > :not(label):not(.field-line-tools)';
let openedByTour = null;

const firstToolsWrap = () =>
  document.querySelector('#fieldControls .field-line-tools')?.closest('.field-control-wrap');

const visible = (el) => !!el && el.getClientRects().length > 0;

function openAdvanced() {
  const wrap = firstToolsWrap();
  const tools = wrap?.querySelector('.field-line-tools');
  if (!wrap || visible(tools)) return;                 // already open (or tools not inside a panel)
  const toggle = wrap.querySelector(ADV_TOGGLE);
  if (toggle) { toggle.click(); openedByTour = toggle; }
}
function closeAdvanced() {
  if (openedByTour && visible(firstToolsWrap()?.querySelector('.field-line-tools'))) openedByTour.click();
  openedByTour = null;
}

export default [
  {
    title: 'Welcome to the editor',
    body: 'A quick tour of everything you can customize. Skip it any time, and reopen it later with the "Take the tour" button.',
  },
  {
    target: '.large-preview-wrap',
    title: 'Live preview',
    body: 'Your invitation updates as you type.',
  },
  {
    target: '#pageThumbs',
    title: 'Pages',
    body: 'Select a page to preview, or use the arrows beside the preview. The arrow button next to the pages hides this strip to give you more room.',
  },
  {
    target: '.preview-zoom-button',
    waitFor: '.preview-zoom-button',
    title: 'Full-screen zoom',
    body: 'Open the invitation full screen, then zoom with the slider, mouse wheel or a pinch, and drag to look closely at the details.',
  },
  {
    target: '.preview-rotate-button',
    waitFor: '.preview-rotate-button',
    title: 'Rotate the preview',
    body: 'Turn the preview a quarter turn at a time. This only changes how you see it on screen, not how it prints.',
  },
  {
    target: '.preview-reset-button',
    waitFor: '.preview-reset-button',
    title: 'Start over',
    body: 'Resets the wording, fonts, colors, lines and monogram back to the original design. You will be asked to confirm first.',
  },
    {
    target: '.preview-share-button',
    waitFor: '.preview-share-button',
    title: 'Share your design',
    body: 'Send a link to family or friends. It opens your design exactly as it is, and any changes they make stay on their own device.',
  },
  {
    target: '#mainQuantityDropdown',
    title: '1. Quantity',
    body: 'Choose how many invitations you need. Each quantity shows the total and the price per invitation.',
  },
  {
    target: '#optionControls',
    title: '2. Invitation options',
    body: 'Choose the card format, paper and design option. Each choice shows how it changes the price, per invitation or per order.',
  },
  {
    target: '.palette-group',
    title: 'Your colors',
    body: 'Pick your colors here. Use "Apply to…" to put a color on the full design, just the artwork, just the text, or just the names. "Original colors" puts everything back the way it was designed.',
  },
  {
    target: '.font-option-group',
    title: 'Text style',
    body: 'Change the fonts, text size and spacing for the whole invitation. Each font is listed by page. Hover over a font to preview it on the card before you choose. To change just one line, use "Advanced" next to that line.',
  },
  {
    target: '#monogramPanel',
    title: 'Monogram',
    body: 'Upload your monogram as a PNG or SVG. Drag it on the preview to move it, drag the round handle to resize it, and choose which pages it appears on.',
  },
  {
    target: '.event-picker',
    waitFor: '.event-picker',
    title: 'Date and times',
    body: 'Pick your date and times once. The English and Hebrew dates, times, day and parsha fill in automatically on the invitation and on any matching cards, like the aufruf card. The ZIP code is used to work out sunset for the Hebrew date.',
  },
  {
    target: '#fieldControls .field-control-wrap',
    waitFor: '#fieldControls [data-field]',
    title: 'Your wording',
    body: 'Type your own wording for each line. Click a field and the matching text is outlined in the preview, so you always know what you are editing.',
  },
    {
    target: '#fieldControls .preset-bar',
    title: 'Ready-made wordings',
    body: 'Click a bar like this to choose a different wording for those lines, such as the opening or a title. Your names carry over, and you can still change any word afterwards. "As designed" puts back the original.',
  },
  {
    target: '#fieldControls .show-more-fields',
    title: 'Filled-in lines',
    body: 'Lines filled in for you, like the dates and parsha, are tucked away here. Open them if you want to change the wording yourself.',
  },
  {
    target: '#fieldControls .hebrew-keyboard-toggle',
    waitFor: '#fieldControls .hebrew-keyboard-toggle',
    title: 'Hebrew keyboard',
    body: 'Tap the keyboard button beside any field to type Hebrew without switching your device keyboard.',
  },
  {
    target: ADV_TOGGLE,
    title: 'Advanced options',
    body: 'Click "Advanced" next to a line to change just that line: its color, font, size, spacing, and the room above and below it.',
  },
  {
    before: openAdvanced,
    after: closeAdvanced,
    target: '#fieldControls .field-advanced:not([hidden])',
    title: 'Line settings',
    body: 'Spacing spreads the letters and words of this line. Room adds space above or below it, and the lines around it move to make space. "Reset to template" puts this line back the way it was designed.',
  },
  {
    before: openAdvanced,
    after: closeAdvanced,
    target: '#fieldControls .field-line-tools',
    title: 'Add or remove lines',
    body: 'Inside Advanced, add a line above or below, or remove a line you do not need. New lines copy the style of the line they came from. Removed lines can be restored from the "Removed lines" box.',
  },
  {
    target: '#addOnControls',
    waitFor: () => { const c = document.querySelector('#addOnControls'); return !!c && (c.querySelector('.addon-card') || c.textContent.trim()); },
    title: '3. Optional add-ons',
    body: 'Add matching cards and other extras. Choose Yes, then pick a quantity and design, and personalize the wording. Dates and times you picked above fill in on these cards too.',
  },
  {
    target: '#orderInvoice',
    waitFor: '#orderInvoice .invoice-item',
    title: 'Order summary',
    body: 'An itemized summary of your invitations, design fee and add-ons. Nothing is paid online.',
  },
  {
    target: '#liveOrderTotal',
    title: 'Current order total',
    body: 'This stays on screen and updates with every change, including add-ons.',
  },
    {
    target: '#liveOrderTotal .live-status',
    title: 'Live sharing',
    body: 'When your design is shared live, this shows "Live" and keeps you updated while changes are saved. Click it to copy the live link again, or to stop sharing on this device.',
  },
  {
    target: '#reviewButton',
    title: 'Review your order',
    body: 'When you are happy, enter your name and email, then review everything. We will email you a proof to approve before anything is printed.',
  },
  {
    title: 'You are all set',
    body: 'Reopen this tour any time with the "Take the tour" button.',
  },
];