// editor-state.js
export const editor = {
  invitation: null, rendered: null,
  wording: {}, selection: {}, fieldStyles: {},
  extraLines: [], removedFields: [],
  revealedHidden: new Set(), shrinkBackup: new Map(),
  activePage: 0, activeFieldId: null,
  mono: null,
  availableAddOns: [], selectedAddOns: {},
    monogramPanel: null,   // was the local `let monogramPanel`
draft: null,           // was the local `let draft`
    pickerSlot: null,
    fontSlot: null,
    get styles() { return this.fieldStyles; },
    palette: [],
    presetState: {},   // which wording options are picked (preset-panel.js)
    fontMap: {}
};

// Filled in by editor.js. Modules call hooks.refresh() etc.,
// so they never import each other (no circular imports).
export const hooks = {};


export const invitationId = new URLSearchParams(location.search).get("id");