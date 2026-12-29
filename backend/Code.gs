/**
 * Private order receiver. Deploy as Web App executing as the owner.
 * Script Properties required:
 *   ORDERS_SPREADSHEET_ID = ID of PRIVATE spreadsheet
 *   CATALOG_SPREADSHEET_ID = spreadsheet containing trusted Invitations + Options tabs
 *   CATALOG_INVITATIONS_GID is not needed; use tab name "Invitations"
 * Never publish the Orders spreadsheet.
 */
const ORDERS_TAB = "Orders";
const INVITATIONS_TAB = "Invitations";
const NOTIFY_EMAIL = "tzvioratz@gmail.com";   // where new-order emails go

const ORDER_HEADERS = [
  "Reference",
  "Created",
  "Invitation ID",
  "Invitation",
  "Customer",
  "Email",
  "Phone",
  "Quantity",
  "Format",
  "Paper",
  "Font",
  "Color",
  "Design",
  "Wording JSON",
  "Notes",
  "Estimated Order Total",
  "Base Charge",
  "Unit Price",
  "Format Adjustment",
  "Paper Adjustment",
  "Customization Fee",
  "Intermediate Premium",
  "Adjusted Unit Price",
  "Effective Price Per Invitation",  
  "Add-ons JSON",
  "Add-on Total",
  "customFields",
  "Add-ons JSON",
  "Add-on Total",
  "customFields",
  "Field Styles JSON",
  "DesignBaseFees",
  "Extra Lines JSON",
  "Removed Fields JSON",
  "Monogram JSON",
  "Font Map JSON",
  "Mix JSON",
  "RSVP JSON"
];


const ADDONS_TAB = "AddOns";
const ADDON_DESIGNS_TAB = "AddOnDesigns";

const ADDON_HEADERS = [
  "id",
  "title",
  "description",
  "active",
  "availableInvitationIds",
  "quantityMinimum",
  "quantityMaximum",
  "quantityStep",
  "defaultQuantity",
  "baseCharge",
  "quantityPricing",
  "sortOrder",
  "customFields"
];

const ADDON_DESIGN_HEADERS = [
  "id",
  "addOnId",
  "title",
  "active",
  "pages",
  "priceAdjustmentType",
  "priceAdjustment",
  "sortOrder"
];

function doGet(e) {
  if (e && e.parameter && e.parameter.action === 'monogram') return handleMonogramGet_(e);
  if (e && e.parameter && e.parameter.action === 'live') return handleLiveGet_(e);
  if (e && e.parameter && e.parameter.action === 'rsvpEvent') return handleRsvpEventGet_(e);
  if (e && e.parameter && e.parameter.action === 'rsvpCheck') return handleRsvpCheck_(e);
  if (e && e.parameter && e.parameter.action === 'rsvpDefaults') return handleRsvpDefaultsGet_();
}

function doPost(e) {
  try {
    const order = JSON.parse(
      (e && e.postData && e.postData.contents) || "{}"
    );

    if (order.action === 'monogramUpload') return handleMonogramUpload_(order);
    if (order.action === 'liveCreate') return handleLiveCreate_(order);
    if (order.action === 'liveSave') return handleLiveSave_(order);
    if (order.action === 'orderList') return handleOrderList_(order);
    if (order.action === 'orderSave') return handleOrderSave_(order);
    if (order.action === 'rsvpSubmit') return handleRsvpSubmit_(order);
    if (order.action === 'rsvpList') return handleRsvpList_(order);
    if (order.action === 'rsvpHostDelete') return handleRsvpHostDelete_(order);
    if (order.action === 'rsvpHostAdd') return handleRsvpHostAdd_(order);
    if (order.action === 'rsvpAdminGet') return handleRsvpAdminGet_(order);
    if (order.action === 'rsvpAdminSave') return handleRsvpAdminSave_(order);

    const validated = validateOrder_(order);

    const ss = SpreadsheetApp.openById(
      requiredProp_("ORDERS_SPREADSHEET_ID")
    );

    const sheet =
      ss.getSheetByName(ORDERS_TAB) ||
      ss.insertSheet(ORDERS_TAB);

    ensureOrderHeaders_(sheet);

    const reference =
      "INV-" +
      Utilities.formatDate(
        new Date(),
        Session.getScriptTimeZone(),
        "yyyyMMdd"
      ) +
      "-" +
      Utilities.getUuid().slice(0, 8).toUpperCase();

    const p = validated.pricing;

    var monogramJson = validateMonogram_(order.monogram);   // '' when there is none

    const row = [
      reference,
      new Date(),
      validated.invitation.id,
      validated.invitation.title,
      validated.customer.name,
      validated.customer.email,
      validated.customer.phone,
      validated.quantity,
      validated.selection.format,
      validated.selection.paper,
      "",//validated.selection.font,
      "",//validated.selection.color,
      validated.selection.design,
      JSON.stringify(validated.wording),
      validated.customer.notes,

      // Pricing
      p.orderTotal,
      p.baseCharge,
      p.unitPrice,
      p.formatAdjustment,
      p.paperAdjustment,
      p.customizationFee,
      p.intermediatePremium,
      p.adjustedUnitPrice,
      p.effectiveUnitPrice,
      JSON.stringify(validated.addOns),
      p.addOnTotal,                       // 26 Add-on Total
      "",                                 // 27 customFields
      JSON.stringify(validated.addOns),   // 28 Add-ons JSON
      p.addOnTotal,                       // 29 Add-on Total
      "",                                 // 30 customFields
      JSON.stringify(validated.fieldStyles), // 31 Field Styles JSON
       p.designBaseFee,                          // 32 DesignBaseFees
      JSON.stringify(validated.extraLines),     // 33 Extra Lines JSON
      JSON.stringify(validated.removedFields),   // 34 Removed Fields JSON
      monogramJson,
      JSON.stringify(order.fontMap || {}),
      validated.mix ? JSON.stringify(validated.mix) : "",    // Mix JSON
      validated.rsvp ? JSON.stringify(validated.rsvp) : ""   // RSVP JSON (what the customer set on the editor)
    ];

    const created = new Date();
    

    sheet.appendRow(row);

    // The customer's online RSVP page, made now so their link works right away.
    // A problem here (e.g. the name was taken meanwhile) never fails the order: it's in the email.
    let rsvp = null;
    if (validated.rsvp) {
      try {
        const r = rsvpSaveEvent_(Object.assign({}, validated.rsvp, {
          reference: reference, customer: validated.customer.name, status: "open"
        }), true);
        rsvp = { slug: r.event.slug, token: r.token };
      } catch (err) {
        rsvp = { slug: validated.rsvp.slug, error: err.message };
      }
    }

    // The order is already saved; a mail problem must not fail it.
    try {
      sendOrderEmail_(sheet, row, { reference, validated, p, order, monogramJson, rsvp });
    } catch (err) {
      console.error("Order email failed:", err);
    }
    SpreadsheetApp.flush();

    const savedRow = sheet.getLastRow();

    if (sheet.getRange(savedRow, 1).getValue() !== reference) {
      throw new Error("Save verification failed.");
    }

    return json_({
      success: true,
      reference: reference,
      rsvp: rsvp,
      pricing: {
  invitationTotal: p.invitationTotal,
  addOnTotal: p.addOnTotal,
  orderTotal: p.orderTotal,
  effectiveUnitPrice: p.effectiveUnitPrice
}
    });

  } catch (err) {
  console.error("ORDER ERROR:", err.stack || err);

  return json_({
    success: false,
    error: err.message,
    details: err.stack || String(err)
  });
}
}

function sendOrderEmail_(sheet, row, info) {
  const { reference, validated, p, order, monogramJson, rsvp } = info;
  const site = RSVP_SITE_URL.replace(/\/+$/, "");
  const rsvpLine = !rsvp ? "None"
    : rsvp.error ? "NOT SET UP: " + rsvp.error + " (link name: " + rsvp.slug + "). Set it up on the print page."
    : "Guests: " + site + "/rsvp/" + rsvp.slug + "\nHost page: " + site + "/rsvp-host/?e=" + rsvp.slug + "&t=" + rsvp.token;
  const tz = Session.getScriptTimeZone();

  // Header + this order, tab-separated: paste straight into the print page.
  const header = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getDisplayValues()[0];
  const tsv = [header, row]
    .map(r => r.map(c => tsvCell_(c, tz)).join("\t"))
    .join("\n");

  const money = n => "$" + Number(n || 0).toFixed(2);
  const fontMap = order.fontMap || {};
  const fonts = Object.keys(fontMap).map(k => k + " → " + fontMap[k]).join(", ") || "Original";
  const addOns = (validated.addOns || [])
    .map(a => (a.title || a.addOnId) + " — " + (a.designTitle || a.designId || "") +
      (a.colorOption ? " — " + a.colorOption : "") + " × " + a.quantity)
    .join("\n") || "None";

  const details = [
    ["Reference", reference],
    ["Customer", validated.customer.name],
    ["Email", validated.customer.email],
    ["Phone", validated.customer.phone],
    ["Invitation", validated.invitation.title],
    ["Quantity", validated.quantity],
    ["Format", validated.selection.format],
    ["Paper", validated.selection.paper],
    ["Design", validated.selection.design],
    ["Fonts", fonts],
    ["Monogram", monogramJson ? "Yes" : "None"],
    ["Add-ons", addOns],
    ["Online RSVP", rsvpLine],
    ["Add-on total", money(p.addOnTotal)],
    ["Order total", money(p.orderTotal)],
    ["Notes", validated.customer.notes || ""]
  ];

  const rowsHtml = details.map(([k, v]) =>
    '<tr><td style="padding:4px 12px 4px 0;color:#777;vertical-align:top">' + escapeHtml_(k) +
    '</td><td style="padding:4px 0;white-space:pre-line">' + escapeHtml_(v) + "</td></tr>"
  ).join("");

  const htmlBody =
    "<h2>New order " + escapeHtml_(reference) + "</h2>" +
    '<table style="border-collapse:collapse;font:14px Arial,sans-serif">' + rowsHtml + "</table>" +
    "<h3>Paste into the print page</h3>" +
    "<p>Copy everything in the box (or open the attached file if the paste doesn't line up):</p>" +
    '<pre style="white-space:pre;overflow:auto;background:#f5f5f5;padding:10px;font:12px monospace">' +
    escapeHtml_(tsv) + "</pre>";

  MailApp.sendEmail({
    to: NOTIFY_EMAIL,
    replyTo: validated.customer.email,   // "Reply" goes to the customer
    subject: "New order " + reference + " — " + validated.customer.name + " (" + validated.invitation.title + ")",
    body: details.map(([k, v]) => k + ": " + v).join("\n") + "\n\nPrint page line:\n" + tsv,
    htmlBody: htmlBody,
    attachments: [Utilities.newBlob(tsv, "text/plain", reference + ".txt")]
  });
}

// One cell for the print page's TSV parser: quote it if it holds tabs, newlines or starts with a quote.
function tsvCell_(value, tz) {
  if (value instanceof Date) value = Utilities.formatDate(value, tz, "yyyy-MM-dd HH:mm");
  const s = value == null ? "" : String(value);
  return /[\t\r\n]/.test(s) || s.charAt(0) === '"'
    ? '"' + s.replace(/"/g, '""') + '"'
    : s;
}

function escapeHtml_(s) {
  return String(s == null ? "" : s).replace(/[&<>"']/g, c =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
}
function validateOrder_(o) {
  if (!o || typeof o !== "object") {
    throw new Error("Invalid order.");
  }

  // Load private catalog
  const catalog = SpreadsheetApp.openById(
    requiredProp_("CATALOG_SPREADSHEET_ID")
  );

  const sheet = catalog.getSheetByName(INVITATIONS_TAB);

  if (!sheet || sheet.getLastRow() < 2) {
    throw new Error("Invitation catalog is unavailable.");
  }

  const values = sheet.getDataRange().getValues();
  const headers = values.shift().map(String);

  const records = values.map(row =>
    Object.fromEntries(headers.map((h, i) => [h, row[i]]))
  );

  // Mix & Match: the English side of one design with the Hebrew side of another.
  // It's priced (and its options checked) as the pricier of the two, which the site
  // sends as invitationId. Check that it really is.
  const mix = validateMix_(o.mix, records);

  if (mix && String(o.invitationId) !== mix.baseId) {
    throw new Error(
      "This Mix & Match is now priced as a different design. Please reload the page and try again."
    );
  }

  const inv = records.find(r =>
    String(r.id) === String(o.invitationId) &&
    /^(true|1|yes)$/i.test(String(r.active))
  );

  if (!inv) {
    throw new Error("Invitation is unavailable.");
  }

  // Parse catalog JSON fields
  const pages = parseCatalog_(inv.pages, []);
  const formats = parseCatalog_(inv.formats, []);
  const papers = parseCatalog_(inv.papers, []);
  const designs = parseCatalog_(inv.designOptions, []);

  const formatPapers = parseCatalog_(inv.formatPapers, {}, "formatPapers");
  const formatAdjustments = parseCatalog_(inv.formatAdjustments, {});
  const paperAdjustments = parseCatalog_(inv.paperAdjustments, {});
  const customizationFees = parseCatalog_(inv.customizationFees, {});
  const designBaseFees = parseCatalog_(inv.designBaseFees, {});

  const standardQuantities = parseCatalog_(
    inv.standardQuantities,
    []
  ).map(Number);

  const intermediateQuantities = parseCatalog_(
    inv.intermediateQuantities,
    []
  ).map(Number);

  const selection = o.selection || {};

  // Validate selected options
  [
    ["format", formats],
    ["paper", papersForFormat_(formatPapers, papers, selection.format)],
    ["design", designs]
  ].forEach(([key, allowed]) => {
    if (!allowed.length || !allowed.includes(selection[key])) {
      throw new Error("Unsupported " + key + ".");
    }
  });

  // Validate configured quantities
  if (!standardQuantities.length) {
    throw new Error("Invitation has no standard quantities configured.");
  }

  const allQuantities = [
    ...standardQuantities,
    ...intermediateQuantities
  ];

  if (
    allQuantities.some(q => !Number.isInteger(q) || q <= 0) ||
    new Set(allQuantities).size !== allQuantities.length
  ) {
    throw new Error("Invalid quantity configuration in catalog.");
  }

  // Validate the selected quantity
  const quantity = Number(o.quantity);

  if (
    !Number.isInteger(quantity) ||
    !allQuantities.includes(quantity)
  ) {
    throw new Error("Please select one of the available quantities.");
  }

  // Get pricing values from the PRIVATE catalog
  const baseCharge = catalogNumber_(inv.baseCharge, "Base Charge");
  const unitPrice = catalogNumber_(inv.unitPrice, "Unit Price");
  const intermediatePremium = catalogNumber_(
    inv.intermediatePremium,
    "Intermediate Premium"
  );

  if (
    baseCharge < 0 ||
    unitPrice < 0 ||
    intermediatePremium < 0
  ) {
    throw new Error("Invalid pricing configuration in catalog.");
  }

  const formatAdjustment = catalogNumber_(
    formatAdjustments[selection.format] ?? 0,
    "Format Adjustment"
  );

  const paperAdjustment = catalogNumber_(
    paperPriceFor_(formatPapers, paperAdjustments, selection.format, selection.paper),
    "Paper Adjustment"
  );

  const customizationFee = catalogNumber_(
    customizationFees[selection.design] ?? 0,
    "Customization Fee"
  );

    const designBaseFee = catalogNumber_(
    designBaseFees[selection.design] ?? 0,
    "Design Base Fee"
  );


  const adjustedUnitPrice =
    unitPrice +
    formatAdjustment +
    paperAdjustment +
    customizationFee;

  if (adjustedUnitPrice < 0) {
    throw new Error("The selected options produce an invalid unit price.");
  }

  // Validate intermediate quantity pricing against the next
  // higher standard quantity using the selected options.
  let appliedIntermediatePremium = 0;

  if (intermediateQuantities.includes(quantity)) {
    const nextStandard = standardQuantities
      .filter(q => q > quantity)
      .sort((a, b) => a - b)[0];

    if (!nextStandard) {
      throw new Error(
        "Intermediate quantity " + quantity +
        " needs a higher standard quantity."
      );
    }

    if (
      intermediatePremium >=
      (nextStandard - quantity) * adjustedUnitPrice
    ) {
      throw new Error(
        "The price for " + quantity +
        " invitations must be less than the price for " +
        nextStandard + " invitations."
      );
    }

    appliedIntermediatePremium = intermediatePremium;
  }

// Calculate invitation total.
const invitationTotal = Math.max(
  0,
  baseCharge +
  designBaseFee +
  quantity * adjustedUnitPrice +
  appliedIntermediatePremium
);

// Validate and calculate add-ons using the private catalog.
const addOnPricing = validateAddOns_(
  o.addOns,
  inv.id,
  catalog
);

const addOnTotal = addOnPricing.total;

// Combined order total.
const orderTotal = invitationTotal + addOnTotal;

const effectiveUnitPrice = orderTotal / quantity;

  // Validate customer
  const customer = o.customer || {};

  const name = String(customer.name || "").trim();
  const email = String(customer.email || "").trim();

  if (
    !name ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
  ) {
    throw new Error("Valid customer name and email are required.");
  }

  // Validate wording
  const wording = o.wording || {};

  if (!Array.isArray(pages) || !pages.length) {
    throw new Error("Invitation has no page definitions.");
  }

  // Every page that will be used: the design's own, plus a pairing's swapped-in sides.
  pages.concat(mix ? mix.pages : []).forEach(page => {
    const file = String(page.file || "");

    // templates/<folder>/<file> or deeper, e.g. templates/wedding/style-2/english.svg
    if (!/^templates\/(?:[A-Za-z0-9_-]+\/)+[A-Za-z0-9_.-]+\.(html|svg)$/i.test(file)) {
      throw new Error("Invalid template path.");
    }

    if (!["html", "svg"].includes(String(page.type))) {
      throw new Error("Invalid page type.");
    }
  });

  Object.keys(wording).forEach(key => {
    if (!/^[A-Za-z0-9_-]{1,80}$/.test(key)) {
      throw new Error("Invalid wording field ID.");
    }

    if (
      typeof wording[key] !== "string" ||
      wording[key].length > 2000
    ) {
      throw new Error("Invalid wording value.");
    }
  });
  const fieldStyles = validateFieldStyles_(o.fieldStyles);
  const extraLines = validateExtraLines_(o.extraLines);
  const removedFields = validateRemovedFields_(o.removedFields);
  const rsvp = rsvpOrderDetails_(o.rsvp);
  return {
    invitation: {
      id: inv.id,
      title: mix ? mix.title : inv.title
    },

    mix: mix ? { english: mix.english, hebrew: mix.hebrew } : null,

    selection: selection,
    wording: wording,
    fieldStyles: fieldStyles,
    extraLines: extraLines,
    removedFields: removedFields,
    rsvp: rsvp,
    quantity: quantity,

    customer: {
      name: name,
      email: email,
      phone: String(customer.phone || "").slice(0, 80),
      notes: String(customer.notes || "").slice(0, 3000)
    },

    addOns: addOnPricing.items,

    pricing: {
  baseCharge: baseCharge,
  unitPrice: unitPrice,
  formatAdjustment: formatAdjustment,
  paperAdjustment: paperAdjustment,
  customizationFee: customizationFee,
  designBaseFee: designBaseFee,
  intermediatePremium: appliedIntermediatePremium,
  adjustedUnitPrice: adjustedUnitPrice,
  invitationTotal: invitationTotal,
  addOnTotal: addOnTotal,
  orderTotal: orderTotal,
  effectiveUnitPrice: effectiveUnitPrice
}
  };
}


// Ensures the Orders sheet has the current headers.
// Existing order rows are preserved.
function ensureOrderHeaders_(sheet) {
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(ORDER_HEADERS);
  } else {
    sheet.getRange(1, 1, 1, ORDER_HEADERS.length)
      .setValues([ORDER_HEADERS]);
  }

  sheet.setFrozenRows(1);
  sheet.getRange("B:B")
  .setNumberFormat("MM/dd/yyyy hh:mm AM/PM");

sheet.getRange("P:X")
  .setNumberFormat("$#,##0.00");

sheet.getRange("Z:Z").setNumberFormat("$#,##0.00");

sheet.getRange("AF:AF").setNumberFormat("$#,##0.00");
}


// Parse a JSON catalog field.
function parseCatalog_(value, fallback, fieldName = "Unknown field") {
  if (value === null || value === undefined || value === "") {
    return fallback;
  }

  if (typeof value !== "string") {
    return value;
  }

  const text = value.trim();

  if (!text) return fallback;

  try {
    return JSON.parse(text);
  } catch (err) {
    throw new Error(
      `Invalid JSON in AddOns column "${fieldName}". ` +
      `Value: "${text.substring(0, 200)}". ` +
      `JSON error: ${err.message}`
    );
  }
}

// The papers a format offers (first = default). Same rules as papersFor() in pricing.js.
function papersForFormat_(formatPapers, papers, format) {
  const entry = formatPapers && formatPapers[format];
  const names = Array.isArray(entry) ? entry
    : entry && typeof entry === "object" ? Object.keys(entry)
    : [];
  return names.length ? names.map(String) : papers;
}

// A paper's price in a format. Same rules as paperAdjustmentFor() in pricing.js.
function paperPriceFor_(formatPapers, paperAdjustments, format, paper) {
  const entry = formatPapers && formatPapers[format];
  if (entry && !Array.isArray(entry) && typeof entry === "object" &&
      Object.prototype.hasOwnProperty.call(entry, paper)) {
    return entry[paper];
  }
  return paperAdjustments[paper] ?? 0;
}

// Read a numeric catalog price safely.
function catalogNumber_(value, label) {
  const number = Number(value);

  if (!Number.isFinite(number)) {
    throw new Error("Invalid " + label + " in catalog.");
  }

  return number;
}

// Validates per-field color / font / size overrides from the editor.
// Shape: { fieldId: { color: "#rrggbb", fontFamily: "Heebo", fontSize: 36 } }
// Anything invalid is rejected; unknown properties are dropped.
function validateFieldStyles_(raw) {
  if (raw == null) return {};

  if (typeof raw !== "object" || Array.isArray(raw)) {
    throw new Error("Invalid field styles.");
  }

  const ids = Object.keys(raw);

  if (ids.length > 400) {
    throw new Error("Too many styled fields.");
  }

  const clean = {};

  ids.forEach(id => {
    if (!/^[A-Za-z0-9_-]{1,80}$/.test(id)) {
      throw new Error("Invalid styled field ID.");
    }

    const s = raw[id];

    if (!s || typeof s !== "object" || Array.isArray(s)) {
      throw new Error("Invalid style for field " + id + ".");
    }

    const out = {};

    if (s.color != null && s.color !== "") {
      if (
        typeof s.color !== "string" ||
        !/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(s.color)
      ) {
        throw new Error("Invalid color for field " + id + ".");
      }
      out.color = s.color.toLowerCase();
    }

    if (s.fontFamily != null && s.fontFamily !== "") {
      if (
        typeof s.fontFamily !== "string" ||
        !/^[A-Za-z0-9 _-]{1,60}$/.test(s.fontFamily)
      ) {
        throw new Error("Invalid font for field " + id + ".");
      }
      out.fontFamily = s.fontFamily;
    }

    if (s.fontSize != null && s.fontSize !== "") {
      const size = Number(s.fontSize);

      if (!Number.isFinite(size) || size < 6 || size > 200) {
        throw new Error("Invalid font size for field " + id + ".");
      }
      out.fontSize = Math.round(size * 10) / 10;
    }

    ["letterSpacing", "wordSpacing"].forEach(key => {
      if (s[key] == null || s[key] === "") return;
      const n = Number(s[key]);
      if (!Number.isFinite(n) || n < -0.5 || n > 2) {
        throw new Error("Invalid spacing for field " + id + ".");
      }
      out[key] = Math.round(n * 1000) / 1000;
    });
    
        if (s.lineSpacing != null && s.lineSpacing !== "") {
      const ls = Number(s.lineSpacing);
      if (!Number.isFinite(ls) || ls < 0.5 || ls > 2) throw new Error("Invalid line spacing.");
      out.lineSpacing = Math.round(ls * 100) / 100;
    }
    
    // Room above / below the line (Advanced → Room, and the Text style menu).
    ["spaceBefore", "spaceAfter"].forEach(key => {
      if (s[key] == null || s[key] === "") return;
      const n = Number(s[key]);
      if (!Number.isFinite(n) || n < -50 || n > 200) {
        throw new Error("Invalid line spacing for field " + id + ".");
      }
      if (n) out[key] = Math.round(n * 10) / 10;
    });

    // Letter case (Advanced → Case, and the wording pop-up).
    if (s.textCase != null && s.textCase !== "") {
      if (!["upper", "lower", "title"].includes(s.textCase)) {
        throw new Error("Invalid letter case for field " + id + ".");
      }
      out.textCase = s.textCase;
    }

    if (Object.keys(out).length) clean[id] = out;
  });

  return clean;
}
// Lines the customer added: [{ id: "card2_extra1", ref: "card2_date", position: "below" }]
function validateExtraLines_(raw) {
  if (raw == null) return [];
  if (!Array.isArray(raw)) throw new Error("Invalid added lines.");
  if (raw.length > 60) throw new Error("Too many added lines.");

  const ID = /^[A-Za-z0-9_-]{1,80}$/;
  const EXTRA = /_extra\d+$/;
  const seen = new Set();

  return raw.map(line => {
    if (!line || typeof line !== "object" || Array.isArray(line)) {
      throw new Error("Invalid added line.");
    }

    const id = String(line.id || "");
    const ref = String(line.ref || "");

    // Added line IDs must look like card2_extra1 so they can never
    // overwrite a template field.
    if (!ID.test(id) || !EXTRA.test(id) || seen.has(id)) {
      throw new Error("Invalid added line ID.");
    }

    if (!ID.test(ref)) throw new Error("Invalid added line anchor.");

    // An added line may be anchored to a template line, or to an
    // EARLIER added line.
    if (EXTRA.test(ref) && !seen.has(ref)) {
      throw new Error("Invalid added line anchor.");
    }

    if (line.position !== "above" && line.position !== "below") {
      throw new Error("Invalid added line position.");
    }

    seen.add(id);
    return { id: id, ref: ref, position: line.position };
  });
}

// Template lines the customer removed: ["card2_venue", "card2_cityState"]
function validateRemovedFields_(raw) {
  if (raw == null) return [];
  if (!Array.isArray(raw)) throw new Error("Invalid removed lines.");
  if (raw.length > 200) throw new Error("Too many removed lines.");

  const seen = new Set();

  raw.forEach(id => {
    if (
      typeof id !== "string" ||
      !/^[A-Za-z0-9_-]{1,80}$/.test(id) ||
      /_extra\d+$/.test(id)          // removed added lines are deleted, not listed
    ) {
      throw new Error("Invalid removed line ID.");
    }
    seen.add(id);
  });

  return Array.from(seen);
}

/*******************************************************
 * INVITATION STUDIO - BACKEND INITIALIZATION
 *
 * Run setupInvitationStudioBackend() once.
 *
 * Matches the existing backend Code.gs exactly.
 *******************************************************/


function setupInvitationStudioBackend() {
  const props = PropertiesService.getScriptProperties();

  // Prevent accidentally creating duplicate spreadsheets.
  const existingOrders = props.getProperty("ORDERS_SPREADSHEET_ID");
  const existingCatalog = props.getProperty("CATALOG_SPREADSHEET_ID");

  if (existingOrders || existingCatalog) {
    throw new Error(
      "Backend spreadsheet properties already exist. " +
      "Check Script Properties before running setup again."
    );
  }

  // ==========================================
  // 1. CREATE CATALOG SPREADSHEET
  // ==========================================

  const catalog = SpreadsheetApp.create(
    "Invitation Studio - Catalog"
  );

  const invitationsSheet = catalog.getSheets()[0];
  invitationsSheet.setName("Invitations");

  const invitationHeaders = [
    "id",
    "title",
    "active",
    "description",
    "occasion",
    "style",
    "pages",
    "formats",
    "papers",
    "fonts",
    "colors",
    "designOptions",
    "formatAdjustments",
    "paperAdjustments",
    "customizationFees",
    "baseCharge",
    "unitPrice",
    "intermediatePremium",
    "standardQuantities",
    "intermediateQuantities"
  ];

  invitationsSheet
    .getRange(1, 1, 1, invitationHeaders.length)
    .setValues([invitationHeaders]);

  formatHeader_(invitationsSheet, invitationHeaders.length);

  invitationsSheet.setFrozenRows(1);

  invitationsSheet.setColumnWidths(1, invitationHeaders.length, 160);
  invitationsSheet.setColumnWidth(4, 300);
  invitationsSheet.setColumnWidth(7, 350);
  invitationsSheet.setColumnWidth(12, 250);
  invitationsSheet.setColumnWidth(13, 220);
  invitationsSheet.setColumnWidth(14, 220);
  invitationsSheet.setColumnWidth(15, 220);

  // Currency columns
  ["P:P", "Q:Q", "R:R"].forEach(range => {
    invitationsSheet.getRange(range).setNumberFormat("$#,##0.00");
  });

  // ==========================================
  // 2. CREATE OPTIONS TAB
  // ==========================================

  const optionsSheet = catalog.insertSheet("Options");

  const optionHeaders = [
    "type",
    "name",
    "adjustment",
    "active",
    "sortOrder"
  ];

  optionsSheet
    .getRange(1, 1, 1, optionHeaders.length)
    .setValues([optionHeaders]);

  formatHeader_(optionsSheet, optionHeaders.length);

  optionsSheet.setFrozenRows(1);
  optionsSheet.setColumnWidths(1, optionHeaders.length, 160);
  optionsSheet.getRange("C:C").setNumberFormat("$#,##0.00");

  // ==========================================
  // 3. CREATE PRIVATE ORDERS SPREADSHEET
  // ==========================================

  const orders = SpreadsheetApp.create(
    "Invitation Studio - Private Orders"
  );

  const ordersSheet = orders.getSheets()[0];
  ordersSheet.setName("Orders");

  ordersSheet
    .getRange(1, 1, 1, ORDER_HEADERS.length)
    .setValues([ORDER_HEADERS]);

  formatHeader_(ordersSheet, ORDER_HEADERS.length);

  ordersSheet.setFrozenRows(1);

  const widths = [
    220, 160, 130, 180, 180, 220, 130, 90,
    130, 130, 130, 130, 150, 350, 250, 160,
    120, 120, 140, 140, 150, 150, 150, 170
  ];

  widths.forEach((width, index) => {
    ordersSheet.setColumnWidth(index + 1, width);
  });

  ordersSheet.getRange("B:B")
    .setNumberFormat("MM/dd/yyyy hh:mm AM/PM");

  ordersSheet.getRange("P:X")
    .setNumberFormat("$#,##0.00");

  // ==========================================
  // 4. SAVE SPREADSHEET IDS
  // ==========================================

  props.setProperties({
    CATALOG_SPREADSHEET_ID: catalog.getId(),
    ORDERS_SPREADSHEET_ID: orders.getId()
  });

  // ==========================================
  // 5. LOG RESULTS
  // ==========================================

  Logger.log("INVITATION STUDIO BACKEND CREATED");

  Logger.log("CATALOG:");
  Logger.log(catalog.getUrl());

  Logger.log("PRIVATE ORDERS:");
  Logger.log(orders.getUrl());

Logger.log("Backend setup completed successfully!");

Logger.log("CATALOG SPREADSHEET:");
Logger.log(catalog.getUrl());

Logger.log("PRIVATE ORDERS SPREADSHEET:");
Logger.log(orders.getUrl());

Logger.log("Both spreadsheet IDs saved in Script Properties.");
}


// ==========================================
// SHARED HEADER FORMATTING
// ==========================================

function formatHeader_(sheet, columnCount) {
  sheet.getRange(1, 1, 1, columnCount)
    .setFontWeight("bold")
    .setFontColor("#ffffff")
    .setBackground("#1e293b")
    .setWrap(true);

  sheet.setRowHeight(1, 40);
}


function populateInvitationCatalog() {
  const catalogId = requiredProp_("CATALOG_SPREADSHEET_ID");
  const ss = SpreadsheetApp.openById(catalogId);

  const invitationsSheet = ss.getSheetByName("Invitations");
  const optionsSheet = ss.getSheetByName("Options");

  if (!invitationsSheet || !optionsSheet) {
    throw new Error("Catalog tabs are missing. Run backend setup first.");
  }

  // Do not accidentally overwrite existing invitation records.
  if (invitationsSheet.getLastRow() > 1) {
    throw new Error(
      "The Invitations tab already contains records. " +
      "Import cancelled to protect existing data."
    );
  }

  if (optionsSheet.getLastRow() > 1) {
    throw new Error(
      "The Options tab already contains records. " +
      "Import cancelled to protect existing data."
    );
  }

  const standardQuantities = [50, 100, 150];
  const intermediateQuantities = [75, 125];

  const pricing = {
    baseCharge: 50,
    unitPrice: 1.50,
    intermediatePremium: 5
  };

  // Helper for constructing invitation records.
  function invitation(data) {
    return {
      id: data.id,
      title: data.title,
      active: true,
      description: data.description,
      occasion: data.occasion.join(";"),
      style: data.style.join(";"),
      pages: JSON.stringify(data.pages),
      formats: JSON.stringify(data.formats),
      papers: JSON.stringify(data.papers),
      fonts: JSON.stringify(data.fonts),
      colors: JSON.stringify(data.colors),
      designOptions: JSON.stringify(data.designOptions),
      formatAdjustments: JSON.stringify(data.formatAdjustments),
      paperAdjustments: JSON.stringify(data.paperAdjustments),
      customizationFees: JSON.stringify(data.customizationFees),

      baseCharge: pricing.baseCharge,
      unitPrice: pricing.unitPrice,
      intermediatePremium: pricing.intermediatePremium,
      standardQuantities: JSON.stringify(standardQuantities),
      intermediateQuantities: JSON.stringify(intermediateQuantities)
    };
  }

  // ==========================================
  // INVITATION DEFINITIONS
  // ==========================================

  const invitations = [

    invitation({
      id: "classic-arch",
      title: "The Classic Arch",
      description:
        "A timeless formal invitation with a softly arched frame and restrained botanical details.",

      occasion: ["Wedding", "Anniversary"],
      style: ["Classic", "Elegant"],

      pages: [
        {
          label: "Front",
          file: "templates/classic-arch/front.svg",
          type: "svg"
        }
      ],

      formats: ["Flat 5x7"],
      papers: ["Smooth Matte", "Cotton"],
      fonts: ["Cormorant", "Garamond"],
      colors: ["Navy", "Sage"],
      designOptions: ["Gold accent", "No accent"],

      formatAdjustments: {
        "Flat 5x7": 0
      },

      paperAdjustments: {
        "Smooth Matte": 0,
        "Cotton": 0.35
      },

      customizationFees: {}
    }),

    invitation({
      id: "garden-celebration",
      title: "Garden Celebration",
      description:
        "A romantic garden-inspired folded invitation with a coordinating interior.",

      occasion: ["Wedding", "Bris", "Kiddush"],
      style: ["Floral", "Elegant"],

      pages: [
        {
          label: "Front",
          file: "templates/garden-celebration/front.svg",
          type: "svg"
        },
        {
          label: "Inside Left",
          file: "templates/garden-celebration/inside-left.html",
          type: "html"
        },
        {
          label: "Inside Right",
          file: "templates/garden-celebration/inside-right.svg",
          type: "svg"
        },
        {
          label: "Back",
          file: "templates/garden-celebration/back.svg",
          type: "svg"
        }
      ],

      formats: ["Folded 5x7"],
      papers: ["Smooth Matte", "Linen"],
      fonts: ["Cormorant", "DM Sans"],
      colors: ["Sage", "Navy"],
      designOptions: ["Botanical border", "Simple border"],

      formatAdjustments: {
        "Folded 5x7": 0
      },

      paperAdjustments: {
        "Smooth Matte": 0,
        "Linen": 0.45
      },

      customizationFees: {}
    }),

    invitation({
      id: "modern-moment",
      title: "Modern Moment",
      description:
        "Crisp typography and generous space for a contemporary celebration.",

      occasion: ["Bar Mitzvah", "Birthday", "Kiddush"],
      style: ["Modern", "Minimalist"],

      pages: [
        {
          label: "Front",
          file: "templates/modern-moment/front.html",
          type: "html"
        },
        {
          label: "Back",
          file: "templates/modern-moment/back.html",
          type: "html"
        }
      ],

      formats: ["Flat 5x7", "Flat 4x6"],
      papers: ["Smooth Matte"],
      fonts: ["DM Sans", "Cormorant"],
      colors: ["Navy", "Terracotta"],
      designOptions: ["Rule line", "No rule line"],

      formatAdjustments: {
        "Flat 5x7": 0,
        "Flat 4x6": -0.15
      },

      paperAdjustments: {
        "Smooth Matte": 0
      },

      customizationFees: {}
    }),

    invitation({
      id: "heritage-fold",
      title: "Heritage Fold",
      description:
        "A formal four-panel folded design inspired by traditional engraved stationery.",

      occasion: ["Bar Mitzvah", "Bris", "Kiddush"],
      style: ["Traditional", "Classic"],

      pages: [
        {
          label: "Front",
          file: "templates/heritage-fold/front.svg",
          type: "svg"
        },
        {
          label: "Inside Left",
          file: "templates/heritage-fold/inside-left.svg",
          type: "svg"
        },
        {
          label: "Inside Right",
          file: "templates/heritage-fold/inside-right.svg",
          type: "svg"
        },
        {
          label: "Back",
          file: "templates/heritage-fold/back.svg",
          type: "svg"
        }
      ],

      formats: ["Folded 5x7"],
      papers: ["Cotton", "Linen"],
      fonts: ["Cormorant"],
      colors: ["Navy", "Burgundy"],
      designOptions: ["Ornament", "No ornament"],

      formatAdjustments: {
        "Folded 5x7": 0
      },

      paperAdjustments: {
        "Cotton": 0.50,
        "Linen": 0.30
      },

      customizationFees: {}
    }),

    invitation({
      id: "test-invite",
      title: "test invite",
      description: "testing testing 123",

      occasion: ["Wedding"],
      style: ["Traditional", "Classic", "Minimalist"],

      pages: [
        {
          label: "Side 1",
          file: "templates/test-invite/Side-1.svg",
          type: "svg"
        },
        {
          label: "Side 2",
          file: "templates/test-invite/Side-2.svg",
          type: "svg"
        }
      ],

      formats: ["Flat 5x7", "Flat 4x6"],
      papers: ["Smooth Matte", "Cotton", "Linen"],
      fonts: ["Cormorant", "Garamond", "DM Sans"],
      colors: ["Navy", "Sage", "Terracotta", "Burgundy"],
      designOptions: ["Gold accent", "No accent"],

      formatAdjustments: {
        "Flat 5x7": 0,
        "Flat 4x6": 0
      },

      paperAdjustments: {
        "Smooth Matte": 0,
        "Cotton": 0,
        "Linen": 0
      },

      customizationFees: {}
    })

  ];

  // ==========================================
  // WRITE INVITATIONS TAB
  // ==========================================

  const invitationHeaders = [
    "id",
    "title",
    "active",
    "description",
    "occasion",
    "style",
    "pages",
    "formats",
    "papers",
    "fonts",
    "colors",
    "designOptions",
    "formatAdjustments",
    "paperAdjustments",
    "customizationFees",
    "baseCharge",
    "unitPrice",
    "intermediatePremium",
    "standardQuantities",
    "intermediateQuantities"
  ];

  invitationsSheet.clearContents();

  invitationsSheet
    .getRange(1, 1, 1, invitationHeaders.length)
    .setValues([invitationHeaders]);

  const invitationRows = invitations.map(record =>
    invitationHeaders.map(header => record[header] ?? "")
  );

  invitationsSheet
    .getRange(2, 1, invitationRows.length, invitationHeaders.length)
    .setValues(invitationRows);

  // ==========================================
  // WRITE OPTIONS TAB
  // ==========================================

  const optionHeaders = ["optionType", "optionValue"];

  const optionGroups = {
    occasions: [
      "Wedding",
      "Bar Mitzvah",
      "Birthday",
      "Anniversary",
      "Bris",
      "Kiddush"
    ],

    styles: [
      "Modern",
      "Traditional",
      "Classic",
      "Elegant",
      "Minimalist",
      "Floral"
    ],

    formats: [
      "Flat 5x7",
      "Flat 4x6",
      "Folded 5x7"
    ],

    papers: [
      "Smooth Matte",
      "Cotton",
      "Linen"
    ],

    fonts: [
      "Cormorant",
      "Garamond",
      "DM Sans"
    ],

    colors: [
      "Navy",
      "Sage",
      "Terracotta",
      "Burgundy"
    ]
  };

  const optionRows = [];

  Object.entries(optionGroups).forEach(([type, values]) => {
    values.forEach(value => {
      optionRows.push([type, value]);
    });
  });

  optionsSheet.clearContents();

  optionsSheet
    .getRange(1, 1, 1, optionHeaders.length)
    .setValues([optionHeaders]);

  optionsSheet
    .getRange(2, 1, optionRows.length, optionHeaders.length)
    .setValues(optionRows);

  // ==========================================
  // FORMATTING
  // ==========================================

  formatHeader_(invitationsSheet, invitationHeaders.length);
  formatHeader_(optionsSheet, optionHeaders.length);

  invitationsSheet.setFrozenRows(1);
  optionsSheet.setFrozenRows(1);

  invitationsSheet.setColumnWidths(1, invitationHeaders.length, 160);
  invitationsSheet.setColumnWidth(4, 350);
  invitationsSheet.setColumnWidth(7, 450);
  invitationsSheet.setColumnWidth(12, 250);
  invitationsSheet.setColumnWidth(13, 220);
  invitationsSheet.setColumnWidth(14, 220);
  invitationsSheet.setColumnWidth(15, 220);

  invitationsSheet.getRange("P:R")
    .setNumberFormat("$#,##0.00");

  optionsSheet.setColumnWidth(1, 150);
  optionsSheet.setColumnWidth(2, 200);

  SpreadsheetApp.flush();

  Logger.log("CATALOG POPULATED SUCCESSFULLY");
  Logger.log("Catalog URL: " + ss.getUrl());
  Logger.log("Invitations imported: " + invitations.length);
  Logger.log("Options imported: " + optionRows.length);
}

function requiredProp_(key) {
  const value = PropertiesService
    .getScriptProperties()
    .getProperty(key);

  if (!value) {
    throw new Error("Missing Script Property: " + key);
  }

  return value;
}

function json_(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}


/**
 * Creates the add-on catalog tabs if they don't exist.
 *
 * Safe to run multiple times.
 * Does not overwrite existing catalog records.
 */
function setupAddOnCatalogTabs() {

  const catalogId = requiredProp_("CATALOG_SPREADSHEET_ID");

  const ss = SpreadsheetApp.openById(catalogId);

  // ==========================================
  // ADDONS TAB
  // ==========================================

  let addonsSheet = ss.getSheetByName(ADDONS_TAB);

  if (!addonsSheet) {
    addonsSheet = ss.insertSheet(ADDONS_TAB);
  }

  initializeCatalogTab_(
    addonsSheet,
    ADDON_HEADERS
  );

  addonsSheet.setColumnWidths(
    1,
    ADDON_HEADERS.length,
    160
  );

  addonsSheet.setColumnWidth(3, 300);
  addonsSheet.setColumnWidth(11, 450);

  addonsSheet.getRange("J:J")
    .setNumberFormat("$#,##0.00");

  addonsSheet.getRange("K:K")
    .setWrap(true);


  // ==========================================
  // ADDON DESIGNS TAB
  // ==========================================

  let designsSheet = ss.getSheetByName(ADDON_DESIGNS_TAB);

  if (!designsSheet) {
    designsSheet = ss.insertSheet(ADDON_DESIGNS_TAB);
  }

  initializeCatalogTab_(
    designsSheet,
    ADDON_DESIGN_HEADERS
  );

  designsSheet.setColumnWidths(
    1,
    ADDON_DESIGN_HEADERS.length,
    160
  );

  designsSheet.setColumnWidth(5, 450);

  designsSheet.getRange("E:E")
    .setWrap(true);

  designsSheet.getRange("G:G")
    .setNumberFormat("$#,##0.00");


  SpreadsheetApp.flush();

  Logger.log("Add-on catalog tabs initialized.");
  Logger.log("Catalog: " + ss.getUrl());

}


/**
 * Initialize a catalog tab without overwriting existing records.
 */
function initializeCatalogTab_(sheet, headers) {

  if (sheet.getLastRow() === 0) {

    sheet.getRange(
      1,
      1,
      1,
      headers.length
    ).setValues([headers]);

    formatHeader_(sheet, headers.length);

    sheet.setFrozenRows(1);

    return;
  }

  // Verify existing headers rather than silently replacing them.
  const existing = sheet.getRange(
    1,
    1,
    1,
    headers.length
  ).getValues()[0].map(String);

  const matches = headers.every(
    (header, index) => existing[index] === header
  );

  if (!matches) {
    throw new Error(
      "Unexpected headers in tab '" +
      sheet.getName() +
      "'. Existing data was not changed."
    );
  }

  sheet.setFrozenRows(1);

}


function getCatalogRecords_(ss, tabName) {
  const sheet = ss.getSheetByName(tabName);

  if (!sheet || sheet.getLastRow() < 2) {
    return [];
  }

  const values = sheet.getDataRange().getValues();
  const headers = values.shift().map(h => String(h).trim());

  return values
    .filter(row => row.some(value => value !== ""))
    .map(row =>
      Object.fromEntries(
        headers.map((header, i) => [header, row[i]])
      )
    );
}


function isActive_(value) {
  return /^(true|1|yes)$/i.test(String(value));
}


function validateAddOns_(submittedAddOns, invitationId, catalog) {
  if (submittedAddOns == null) submittedAddOns = [];

  if (!Array.isArray(submittedAddOns)) {
    throw new Error("Invalid add-on selection.");
  }

  if (submittedAddOns.length > 20) {
    throw new Error("Too many add-ons selected.");
  }

  const addonRecords = getCatalogRecords_(catalog, ADDONS_TAB);
  const designRecords = getCatalogRecords_(catalog, ADDON_DESIGNS_TAB);

  const validatedAddOns = [];
  const seenIds = new Set();

  let total = 0;

  for (const submitted of submittedAddOns) {
    const addOnId = String(submitted.addOnId || "").trim();

    if (!addOnId || seenIds.has(addOnId)) {
      throw new Error("Invalid or duplicate add-on.");
    }

    seenIds.add(addOnId);

    const addOn = addonRecords.find(a =>
      String(a.id) === addOnId && isActive_(a.active)
    );

    if (!addOn) {
      throw new Error("An unavailable add-on was selected.");
    }

    // Check whether this add-on is available for the invitation.
const rawAvailableIds = String(
  addOn.availableInvitationIds || ""
).trim();

const availableIds = !rawAvailableIds || rawAvailableIds === "*"
  ? []
  : rawAvailableIds.split(";").map(s => s.trim()).filter(Boolean);

    if (
      Array.isArray(availableIds) &&
      availableIds.length &&
      !availableIds.map(String).includes(String(invitationId))
    ) {
      throw new Error(
        addOn.title + " is not available for this invitation."
      );
    }

    // Validate add-on quantity.
    const quantity = Number(submitted.quantity);

    const min = Number(addOn.quantityMinimum || 1);
    const max = addOn.quantityMaximum === "" ||
                addOn.quantityMaximum == null
      ? Infinity
      : Number(addOn.quantityMaximum);

    const step = Number(addOn.quantityStep || 1);

    if (
      !Number.isInteger(quantity) ||
      !Number.isInteger(min) ||
      !Number.isInteger(step) ||
      step <= 0 ||
      quantity < min ||
      quantity > max ||
      (quantity - min) % step !== 0
    ) {
      throw new Error(
        "Invalid quantity for " + addOn.title + "."
      );
    }

    // Find an active design belonging to this add-on.
    const designId = String(submitted.designId || "").trim();

    const design = designRecords.find(d =>
      String(d.id) === designId &&
      String(d.addOnId) === addOnId &&
      isActive_(d.active)
    );

    if (!design) {
      throw new Error(
        "An unavailable design was selected for " + addOn.title + "."
      );
    }

    // Validate quantity pricing tiers.
const tiers = parseCatalog_(
  addOn.quantityPricing,
  [],
  "quantityPricing"
);
    if (!Array.isArray(tiers) || !tiers.length) {
      throw new Error(
        "Pricing is not configured for " + addOn.title + "."
      );
    }

    const tier = tiers.find(t => {
      const tierMin = Number(t.min);
      const tierMax = t.max === "" || t.max == null
        ? Infinity
        : Number(t.max);

      return quantity >= tierMin && quantity <= tierMax;
    });

    if (!tier) {
      throw new Error(
        "No pricing tier covers the selected quantity for " +
        addOn.title + "."
      );
    }

    const baseCharge = catalogNumber_(
      addOn.baseCharge,
      "Add-on Base Charge"
    );

    const unitPrice = catalogNumber_(
      tier.unitPrice,
      "Add-on Unit Price"
    );

    const adjustment = catalogNumber_(
      String(design.priceAdjustment || 0).replace(/[$,\s]/g, "") || 0,   // "$25.00" typed as text works too
      "Add-on Design Adjustment"
    );

    if (baseCharge < 0 || unitPrice < 0) {
      throw new Error("Invalid add-on pricing configuration.");
    }

    let designTotal = 0;
    // "perOrder" / "perUnit" in any capitalization; blank = perOrder (same as the site).
    const adjustmentType = String(design.priceAdjustmentType || "perOrder").trim().toLowerCase();

    if (adjustmentType === "perorder") {
      designTotal = adjustment;
    } else if (adjustmentType === "perunit") {
      designTotal = adjustment * quantity;
    } else {
      throw new Error(
        "Invalid design pricing configuration for " +
        addOn.title + "."
      );
    }

    // Color option (AddOns tab: colorOptions, colorFees per card, colorBaseFees per order).
    // Same rules as addOnColorOption / addOnColorFees in pricing.js.
    const color = addOnColor_(addOn, submitted.colorOption);
    const colorTotal = color.unitFee * quantity + color.baseFee;

    const addOnTotal = baseCharge +
      (unitPrice * quantity) +
      designTotal +
      colorTotal;

    if (!Number.isFinite(addOnTotal) || addOnTotal < 0) {
      throw new Error("Invalid calculated add-on price.");
    }

    // Validate custom information against catalog definitions.
    const customFields = parseCatalog_(
      addOn.customFields,
      [],
      "customFields"
    );

    const customInfo = submitted.customInfo || {};

    if (
      typeof customInfo !== "object" ||
      Array.isArray(customInfo)
    ) {
      throw new Error("Invalid custom information.");
    }

    const validatedCustomInfo = {};

    if (!Array.isArray(customFields)) {
      throw new Error("Invalid custom field configuration.");
    }

    customFields.forEach(field => {
      const fieldId = String(field.id || "");
      const value = String(customInfo[fieldId] || "").trim();

      if (!/^[A-Za-z0-9_-]{1,80}$/.test(fieldId)) {
        throw new Error("Invalid custom field configuration.");
      }

      if (field.required && !value) {
        throw new Error(
          "Please provide " + field.label + " for " + addOn.title + "."
        );
      }

      if (value.length > 2000) {
        throw new Error("Custom information is too long.");
      }

      validatedCustomInfo[fieldId] = value;
    });

    // Validate add-on wording structure and values.
    const wording = submitted.wording || {};

    if (
      typeof wording !== "object" ||
      Array.isArray(wording)
    ) {
      throw new Error("Invalid add-on wording.");
    }

    const validatedWording = {};

    Object.entries(wording).forEach(([key, value]) => {
      if (
        !/^[A-Za-z0-9_-]{1,80}$/.test(key) ||
        typeof value !== "string" ||
        value.length > 2000
      ) {
        throw new Error("Invalid add-on wording.");
      }

      validatedWording[key] = value;
    });

        const validatedFieldStyles = validateFieldStyles_(submitted.fieldStyles);
    const item = {
      addOnId: addOnId,
      title: String(addOn.title),
      designId: designId,
      designTitle: String(design.title),
      quantity: quantity,
      wording: validatedWording,
      fieldStyles: validatedFieldStyles,      
      customInfo: validatedCustomInfo,
      baseCharge: baseCharge,
      unitPrice: unitPrice,
      quantityTotal: unitPrice * quantity,
      designAdjustmentType: String(design.priceAdjustmentType),
      designAdjustment: adjustment,
      designTotal: designTotal,
      total: addOnTotal
    };

    // The same options as the invitation. Left out when unused, so other add-ons save as before.
    if (color.option) {
      item.colorOption = color.option;
      item.colorUnitFee = color.unitFee;
      item.colorBaseFee = color.baseFee;
      item.colorTotal = colorTotal;
    }
    const extraLines = validateExtraLines_(submitted.extraLines);
    const removedFields = validateRemovedFields_(submitted.removedFields);
    const fontMap = validateFontMap_(submitted.fontMap);
    if (extraLines.length) item.extraLines = extraLines;
    if (removedFields.length) item.removedFields = removedFields;
    if (Object.keys(fontMap).length) item.fontMap = fontMap;

    validatedAddOns.push(item);

    total += addOnTotal;
  }

  return {
    items: validatedAddOns,
    total: total
  };
}

// An add-on's color option and its prices. No colorOptions = no choice and no charge.
// colorOptions: ["Black","Black + One Color"] or "Black;Black + One Color" (the first is the default).
function addOnColor_(addOn, submitted) {
  const raw = String(addOn.colorOptions == null ? "" : addOn.colorOptions).trim();
  const options = !raw ? []
    : raw.charAt(0) === "[" ? parseCatalog_(raw, [], "colorOptions")
    : raw.split(";");
  const list = (Array.isArray(options) ? options : []).map(o => String(o).trim()).filter(Boolean);
  if (!list.length) return { option: "", unitFee: 0, baseFee: 0 };

  const chosen = String(submitted == null ? "" : submitted).trim();
  if (chosen && list.indexOf(chosen) < 0) {
    throw new Error("The color option for " + addOn.title + " is no longer offered. Please choose another.");
  }
  const option = chosen || list[0];

  const price = (column, label) => {
    const map = parseCatalog_(addOn[column], {}, column);
    if (!map || typeof map !== "object" || Array.isArray(map)) {
      throw new Error("Invalid " + column + " for " + addOn.title + ".");
    }
    const n = catalogNumber_(String(map[option] == null ? 0 : map[option]).replace(/[$,\s]/g, "") || 0, label);
    if (n < 0) throw new Error("Invalid " + label + " for " + addOn.title + ".");
    return n;
  };

  return {
    option: option,
    unitFee: price("colorFees", "Add-on Color Fee"),
    baseFee: price("colorBaseFees", "Add-on Color Base Fee")
  };
}

// Font choices: { "Cormorant@templates/x/card.svg": "Heebo" }. "" = the original font.
function validateFontMap_(raw) {
  if (raw == null) return {};
  if (typeof raw !== "object" || Array.isArray(raw)) throw new Error("Invalid font choices.");
  const keys = Object.keys(raw);
  if (keys.length > 100) throw new Error("Too many font choices.");
  const clean = {};
  keys.forEach(k => {
    const v = raw[k];
    if (k.length > 300 || typeof v !== "string" || !/^[A-Za-z0-9 _-]{0,60}$/.test(v)) {
      throw new Error("Invalid font choice.");
    }
    clean[k] = v;
  });
  return clean;
}

function authorizeMonogram() {
  Logger.log('Monogram folder: ' + monoFolder_().getUrl());
}

// ───────────────────────── Mix & Match ─────────────────────────
// Same rules as assets/js/mix.js on the site. Keep the two in step.

// A design's page for one side: labeled "English"/"Hebrew", else english.svg / hebrew.svg.
function mixSidePage_(pages, side) {
  const list = Array.isArray(pages) ? pages : [];
  return list.find(p => String(p.label || "").trim().toLowerCase() === side) ||
    list.find(p => new RegExp("(^|/)" + side + "\\.(svg|html)$", "i").test(String(p.file || ""))) ||
    null;
}

function mixNumber_(value) {
  const n = Number(String(value == null ? "" : value).replace(/[$,\s]/g, ""));
  return Number.isFinite(n) ? n : 0;
}

// A design's price at its first format, paper and design option, at its smallest
// standard quantity. Used only to decide which design a pairing is priced as.
function mixReferencePrice_(inv) {
  const quantities = parseCatalog_(inv.standardQuantities, []).map(Number).filter(q => q > 0);
  if (!quantities.length) return 0;

  const formats = parseCatalog_(inv.formats, []);
  const papers = parseCatalog_(inv.papers, []);
  const designs = parseCatalog_(inv.designOptions, []);
  const formatPapers = parseCatalog_(inv.formatPapers, {});
  const formatAdjustments = parseCatalog_(inv.formatAdjustments, {});
  const paperAdjustments = parseCatalog_(inv.paperAdjustments, {});
  const customizationFees = parseCatalog_(inv.customizationFees, {});
  const designBaseFees = parseCatalog_(inv.designBaseFees, {});

  const format = formats[0];
  const paper = papersForFormat_(formatPapers, papers, format)[0];
  const design = designs[0];

  const unit = mixNumber_(inv.unitPrice) +
    mixNumber_(formatAdjustments[format]) +
    mixNumber_(paperPriceFor_(formatPapers, paperAdjustments, format, paper)) +
    mixNumber_(customizationFees[design]);

  const quantity = Math.min.apply(null, quantities);
  return Math.max(0, mixNumber_(inv.baseCharge) + mixNumber_(designBaseFees[design]) + quantity * unit);
}

// Checks a Mix & Match selection { english, hebrew }. Returns null when the order isn't one.
function validateMix_(raw, records) {
  if (raw == null || raw === "") return null;

  if (typeof raw !== "object" || Array.isArray(raw)) {
    throw new Error("Invalid Mix & Match selection.");
  }

  const find = id => records.find(r => String(r.id) === String(id) && isActive_(r.active));
  const english = find(raw.english);
  const hebrew = find(raw.hebrew);

  if (!english || !hebrew) {
    throw new Error("A design in this Mix & Match is unavailable.");
  }
  if (String(english.id) === String(hebrew.id)) {
    throw new Error("Invalid Mix & Match selection.");
  }

  const occasions = r => String(r.occasion || "").split(";").map(s => s.trim()).filter(Boolean);
  const enPage = mixSidePage_(parseCatalog_(english.pages, []), "english");
  const hePage = mixSidePage_(parseCatalog_(hebrew.pages, []), "hebrew");

  if (!enPage || !hePage || !occasions(english).some(o => occasions(hebrew).includes(o))) {
    throw new Error("These designs can't be mixed.");
  }

  // Equal prices: the English side's design (same as the site).
  const base = mixReferencePrice_(hebrew) > mixReferencePrice_(english) ? hebrew : english;

  return {
    english: String(english.id),
    hebrew: String(hebrew.id),
    baseId: String(base.id),
    title: "Mix & Match: " + english.title + " (English) + " + hebrew.title + " (Hebrew)",
    pages: [enPage, hePage]
  };
}

// ───────────────────────── Live designs (live share links) ─────────────────────────
// Kept in the PRIVATE Orders spreadsheet, tab "LiveDesigns" (made automatically).
// The design itself is the editor's packed design text; the backend only stores it.
// Checks are answered from the script cache, so most of them never read the sheet.

const LIVE_TAB = "LiveDesigns";
const LIVE_HEADERS = ["ID", "Created", "Updated", "Version", "Data"];
const LIVE_DAYS = 30;          // a design is removed this long after its last change
const LIVE_MAX = 45000;        // characters (a sheet cell holds 50,000)
const LIVE_ID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const LIVE_DATA_RE = /^1[zj][A-Za-z0-9_-]+$/;

function liveSheet_() {
  const ss = SpreadsheetApp.openById(requiredProp_("ORDERS_SPREADSHEET_ID"));
  let sheet = ss.getSheetByName(LIVE_TAB);
  if (!sheet) {
    sheet = ss.insertSheet(LIVE_TAB);
    sheet.appendRow(LIVE_HEADERS);
    sheet.setFrozenRows(1);
  }
  return sheet;
}

function liveFind_(sheet, id) {
  const cell = sheet.getRange("A:A").createTextFinder(id).matchEntireCell(true).findNext();
  if (!cell) return null;
  const row = cell.getRow();
  const values = sheet.getRange(row, 1, 1, 5).getValues()[0];
  return { row: row, updated: new Date(values[2]), version: Number(values[3]), data: String(values[4]) };
}

function liveExpired_(updated) {
  return Date.now() - new Date(updated).getTime() > LIVE_DAYS * 24 * 60 * 60 * 1000;
}

function liveData_(data) {
  data = String(data || "");
  if (data.length > LIVE_MAX || !LIVE_DATA_RE.test(data)) {
    throw new Error("This design is too large to share live.");
  }
  return data;
}

function liveCachePut_(id, rec) {
  try {
    CacheService.getScriptCache().put("live:" + id, JSON.stringify({
      version: rec.version, data: rec.data, updated: new Date(rec.updated).getTime()
    }), 21600);
  } catch (err) { /* too big for the cache: the sheet is read instead */ }
}

function liveCacheGet_(id) {
  try {
    const text = CacheService.getScriptCache().get("live:" + id);
    return text ? JSON.parse(text) : null;
  } catch (err) {
    return null;
  }
}

// GET ?action=live&id=…&since=<version>: the design if it changed since that version.
function handleLiveGet_(e) {
  const id = String(e.parameter.id || "");
  if (!LIVE_ID_RE.test(id)) return json_({ ok: false, error: "Invalid link." });
  const since = Number(e.parameter.since) || 0;

  let rec = liveCacheGet_(id);
  if (!rec) {
    rec = liveFind_(liveSheet_(), id);
    if (!rec) return json_({ ok: false, expired: true });
    liveCachePut_(id, rec);
  }
  if (liveExpired_(rec.updated)) return json_({ ok: false, expired: true });
  if (rec.version === since) return json_({ ok: true, changed: false, version: rec.version });
  return json_({ ok: true, changed: true, version: rec.version, data: rec.data });
}

// POST { action: "liveCreate", data }: a new live design. Returns its id.
function handleLiveCreate_(o) {
  const data = liveData_(o.data);
  const sheet = liveSheet_();
  const id = Utilities.getUuid();
  const now = new Date();
  sheet.appendRow([id, now, now, 1, data]);
  liveCachePut_(id, { version: 1, data: data, updated: now });
  if (Math.random() < 0.05) liveCleanup_(sheet);   // now and then: remove expired designs
  return json_({ ok: true, id: id, version: 1 });
}

// POST { action: "liveSave", id, baseVersion, data }. If someone else saved in between,
// nothing is written and their version comes back, so the editor can merge and try again.
function handleLiveSave_(o) {
  const id = String(o.id || "");
  if (!LIVE_ID_RE.test(id)) return json_({ ok: false, error: "Invalid link." });
  const data = liveData_(o.data);

  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const sheet = liveSheet_();
    const rec = liveFind_(sheet, id);
    if (!rec || liveExpired_(rec.updated)) return json_({ ok: false, expired: true });

    if (rec.version !== Number(o.baseVersion)) {
      liveCachePut_(id, rec);
      return json_({ ok: false, conflict: true, version: rec.version, data: rec.data });
    }

    const now = new Date();
    const version = rec.version + 1;
    sheet.getRange(rec.row, 3, 1, 3).setValues([[now, version, data]]);
    liveCachePut_(id, { version: version, data: data, updated: now });
    return json_({ ok: true, version: version });
  } finally {
    lock.releaseLock();
  }
}

function liveCleanup_(sheet) {
  const count = sheet.getLastRow() - 1;
  if (count < 1) return;
  const updated = sheet.getRange(2, 3, count, 1).getValues();
  for (let i = updated.length - 1; i >= 0; i--) {
    if (liveExpired_(updated[i][0])) sheet.deleteRow(i + 2);
  }
}
// ───────────────────────── Print page: open and save orders ─────────────────────────
// Used by the print page's "Load orders from sheet" and "Save changes to sheet" buttons.
// Needs the admin key: Script Property ADMIN_KEY, or MONOGRAM_READ_KEY if ADMIN_KEY isn't set
// (the print page already keeps that key in your browser for monograms).

const ORDER_LIST_MAX = 500;   // newest orders sent to the print page

function checkAdminKey_(key) {
  const props = PropertiesService.getScriptProperties();
  const expected = props.getProperty("ADMIN_KEY") || props.getProperty("MONOGRAM_READ_KEY");
  if (!expected || String(key || "") !== expected) throw new Error("Not authorised.");
}

function ordersSheet_() {
  const ss = SpreadsheetApp.openById(requiredProp_("ORDERS_SPREADSHEET_ID"));
  const sheet = ss.getSheetByName(ORDERS_TAB);
  if (!sheet) throw new Error("The Orders tab was not found.");
  return sheet;
}

// POST { action: "orderList", key } -> { ok, header, rows } (rows oldest first, as shown in the sheet)
function handleOrderList_(o) {
  try {
    checkAdminKey_(o.key);
    const sheet = ordersSheet_();
    const last = sheet.getLastRow(), cols = sheet.getLastColumn();
    if (last < 1) return json_({ ok: true, header: [], rows: [] });

    const header = sheet.getRange(1, 1, 1, cols).getDisplayValues()[0];
    const first = Math.max(2, last - ORDER_LIST_MAX + 1);
    const rows = last >= 2
      ? sheet.getRange(first, 1, last - first + 1, cols).getDisplayValues()
          .filter(r => String(r[0]).trim() !== "")
      : [];
    return json_({ ok: true, header: header, rows: rows });
  } catch (err) {
    return json_({ ok: false, error: err.message });
  }
}

// Same value? Money and numbers compare as numbers ("$1,234.50" = 1234.5); everything else as trimmed text.
function sameCell_(a, b) {
  const sa = String(a == null ? "" : a).trim(), sb = String(b == null ? "" : b).trim();
  if (sa === sb) return true;
  const na = Number(sa.replace(/[$,\s]/g, "")), nb = Number(sb.replace(/[$,\s]/g, ""));
  return sa !== "" && sb !== "" && Number.isFinite(na) && Number.isFinite(nb) && Math.abs(na - nb) < 0.005;
}

// POST { action: "orderSave", key, reference, values: { header: value }, expected: { header: value }, force }
// Writes only the given columns of the row with that Reference, and only cells that changed.
// A header that appears twice (Add-ons JSON, Add-on Total) is written in both places.
// If a cell no longer matches "expected" (someone edited the sheet after the order was loaded),
// nothing is written and the changed columns come back, unless force is true.
function handleOrderSave_(o) {
  try {
    checkAdminKey_(o.key);
    const reference = String(o.reference || "").trim();
    if (!reference) throw new Error("This order has no Reference, so it can't be found in the sheet.");
    const values = o.values;
    if (!values || typeof values !== "object" || Array.isArray(values)) throw new Error("Nothing to save.");
    const expected = (o.expected && typeof o.expected === "object") ? o.expected : {};

    const lock = LockService.getScriptLock();
    lock.waitLock(10000);
    try {
      const sheet = ordersSheet_();
      const cols = sheet.getLastColumn();
      const header = sheet.getRange(1, 1, 1, cols).getDisplayValues()[0].map(h => String(h).trim());
      const refCol = header.indexOf("Reference");
      if (refCol < 0) throw new Error("The Orders tab has no Reference column.");

      const cell = sheet.getRange(2, refCol + 1, Math.max(1, sheet.getLastRow() - 1), 1)
        .createTextFinder(reference).matchEntireCell(true).findNext();
      if (!cell) throw new Error("Order " + reference + " was not found in the sheet.");
      const row = cell.getRow();
      const current = sheet.getRange(row, 1, 1, cols).getDisplayValues()[0];

      const writes = [], unknown = [], conflicts = [];
      Object.keys(values).forEach(name => {
        const indexes = [];
        header.forEach((h, i) => { if (h === name) indexes.push(i); });
        if (!indexes.length) { unknown.push(name); return; }

        const v = values[name];
        if (v !== null && typeof v === "object") throw new Error("Invalid value for " + name + ".");
        if (typeof v === "string" && v.length > 49000) throw new Error(name + " is too long for one cell.");

        indexes.forEach(i => {
          if (Object.prototype.hasOwnProperty.call(expected, name) &&
              !sameCell_(current[i], expected[name]) && conflicts.indexOf(name) < 0) {
            conflicts.push(name);
          }
          if (!sameCell_(current[i], v)) writes.push({ col: i + 1, value: v, name: name });
        });
      });

      if (conflicts.length && !o.force) {
        return json_({ ok: false, conflict: true, columns: conflicts });
      }

      writes.forEach(w => {
        const range = sheet.getRange(row, w.col);
        // Text that could be read as a formula or number is stored as plain text.
        if (typeof w.value === "string" && /^[=+\-@]/.test(w.value)) range.setNumberFormat("@");
        range.setValue(w.value);
      });
      SpreadsheetApp.flush();

      const written = [];
      writes.forEach(w => { if (written.indexOf(w.name) < 0) written.push(w.name); });
      return json_({
        ok: true,
        written: written,
        unknown: unknown,
        header: header,
        row:sheet.getRange(row, 1, 1, cols).getDisplayValues()[0]
      });
    } finally {
      lock.releaseLock();
    }
  } catch (err) {
    return json_({ ok: false, error: err.message });
  }
}

// ───────────────────────── Online RSVP ─────────────────────────
// Guests reply at <site>/rsvp/<slug>. Same rules as assets/js/rsvp.js on the site.
//
// PRIVATE Orders spreadsheet:
//   RsvpEvents  one row per event (slug, host link token, settings…)   made automatically
//   Rsvps       one row per reply                                      made automatically
// Catalog spreadsheet:
//   RsvpPublic  what the RSVP page shows (no guest data, no tokens). Publish it to the web as CSV
//               and put its link in config.js (rsvpEventsCsvUrl): opening an RSVP page then
//               uses no script time at all. Until then, pages ask the script instead.
//
// Quotas: page loads use the published CSV, each reply is one short call, and no emails are sent.
// Hosts see their replies on a private page (rsvp-host) whose link holds the event's Token.

const RSVP_EVENTS_TAB = "RsvpEvents";
const RSVP_REPLIES_TAB = "Rsvps";
const RSVP_PUBLIC_TAB = "RsvpPublic";
// Columns are found by these header names, so their order doesn't matter and extra columns are ignored.
// "Archived": when the event's replies were first moved to the RsvpsArchive tab (see rsvpArchiveOld).
const RSVP_EVENT_HEADERS = ["Slug", "Token", "Created", "Updated", "Order Reference", "Customer",
  "Title", "Date Text", "Deadline", "Status", "Settings JSON", "Archived"];
// "Reply" is the name of the choice the guest picked when the page offers more than yes/no
// (e.g. "Dinner", "Chuppah only", "Can't attend"); "Attending" says whether it counts as coming.
// "Deleted": when the host moved the reply to the trash (blank = not deleted). Restoring clears it.
// "Source": "Host" for replies the host typed in (e.g. mailed-in cards); blank = the guest replied online.
const RSVP_REPLY_HEADERS = ["Created", "Slug", "Name", "Attending", "Guests", "Meal", "Email", "Phone", "Note", "ID", "Answers JSON", "Reply", "Deleted", "Source"];
const RSVP_SITE_URL = "https://simchatations.com";   // same as siteUrl in config.js (links in the order email)
const RSVP_QUESTIONS_TAB = "RsvpQuestions";   // catalog spreadsheet: questions every RSVP page asks
// countsGuests: TRUE on number questions whose answers add up to the reply's guest count
// (e.g. "How many males?" + "How many females?"). Then the page doesn't ask "Number attending".
const RSVP_QUESTION_HEADERS = ["id", "label", "type", "options", "required", "onlyIfAttending", "active", "sortOrder", "countsGuests"];
const RSVP_QUESTION_TYPES = ["text", "long", "choice", "multi", "yesno", "number"];
const RSVP_PUBLIC_HEADERS = ["slug", "title", "dateText", "deadline", "status", "settings"];
const RSVP_SLUG_RE = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const RSVP_RESERVED = ["admin", "manage", "host", "api", "assets", "rsvp", "new", "edit", "test",
  "index", "www", "help", "login", "settings", "yournames", "yourname", "sample", "example"];

function rsvpTab_(ss, name, headers) {
  let sheet = ss.getSheetByName(name);
  if (!sheet) {
    sheet = ss.insertSheet(name);
    sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
    formatHeader_(sheet, headers.length);
    sheet.setFrozenRows(1);
  } else if (sheet.getLastColumn() < headers.length) {
    // An older tab: add the new columns' headers (existing rows are kept).
    sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
    formatHeader_(sheet, headers.length);
  }
  return sheet;
}

const rsvpPrivate_ = () => SpreadsheetApp.openById(requiredProp_("ORDERS_SPREADSHEET_ID"));
const rsvpEventsSheet_ = () => rsvpTab_(rsvpPrivate_(), RSVP_EVENTS_TAB, RSVP_EVENT_HEADERS);
const rsvpRepliesSheet_ = () => rsvpTab_(rsvpPrivate_(), RSVP_REPLIES_TAB, RSVP_REPLY_HEADERS);
// Replies of events with no activity for RSVP_ARCHIVE_DAYS are moved here, so the Rsvps tab stays small.
const RSVP_ARCHIVE_TAB = "RsvpsArchive";
const RSVP_ARCHIVE_DAYS = 120;
const rsvpArchiveSheet_ = () => rsvpTab_(rsvpPrivate_(), RSVP_ARCHIVE_TAB, RSVP_REPLY_HEADERS);
const rsvpPublicSheet_ = () => rsvpTab_(
  SpreadsheetApp.openById(requiredProp_("CATALOG_SPREADSHEET_ID")), RSVP_PUBLIC_TAB, RSVP_PUBLIC_HEADERS);

function rsvpSlug_(value) {
  const slug = String(value || "").trim().toLowerCase();
  if (slug.length < 3 || slug.length > 40 || !RSVP_SLUG_RE.test(slug) || RSVP_RESERVED.indexOf(slug) >= 0) {
    throw new Error("Invalid RSVP link name.");
  }
  return slug;
}

function rsvpSettings_(raw) {
  const o = raw && typeof raw === "object" ? raw : {};
  const max = Math.round(Number(o.maxGuests));
  return {
    maxGuests: isFinite(max) ? Math.min(100, Math.max(0, max)) : 45,
    meals: [],   // the meal question was removed; older events that had meals no longer ask
    askPhone: !!o.askPhone,
    askEmail: !!o.askEmail,
    askNote: o.askNote !== false,
    message: String(o.message || "").slice(0, 3000),   // text at the top of the RSVP page
    after: String(o.after || "").slice(0, 3000),       // text at the bottom (e.g. registry link)
    questions: (Array.isArray(o.questions) ? o.questions : []).map(rsvpQuestion_).filter(Boolean).slice(0, 20),
    skipDefaults: (Array.isArray(o.skipDefaults) ? o.skipDefaults : []).map(rsvpQuestionId_).filter(Boolean).slice(0, 50),
    choices: rsvpChoices_(o.choices)
  };
}

// The event's reply choices: [{ label: "Dinner", kind: "yes" }, { label: "Chuppah only", kind: "other" },
// { label: "Can't attend", kind: "no" }]. kind: "yes" = coming (counted), "other" = not counted,
// "no" = not coming. Empty = the page's plain accept / decline. Same as cleanChoices() in rsvp.js.
function rsvpChoices_(raw) {
  const out = [], seen = [];
  (Array.isArray(raw) ? raw : []).forEach(c => {
    if (!c || typeof c !== "object") return;
    const label = String(c.label || "").trim().replace(/\s+/g, " ").slice(0, 80);
    const kind = ["yes", "other", "no"].indexOf(String(c.kind)) >= 0 ? String(c.kind) : "yes";
    if (!label || seen.indexOf(label.toLowerCase()) >= 0) return;
    seen.push(label.toLowerCase());
    out.push({ label: label, kind: kind });
  });
  return out.slice(0, 8);
}

// Whether a reply counts as coming / other. When the reply is one of the event's stored choices,
// the choice decides (not what the page sent).
function rsvpReplyKind_(o, settings, reply) {
  const choice = (settings.choices || []).filter(c => c.label === reply)[0];
  const attending = choice ? choice.kind === "yes" : (o.attending === true || o.attending === "yes");
  const other = choice ? choice.kind === "other" : (!attending && o.attending === "other");
  return { attending: attending, other: other };
}

// Adds one reply row under the script lock (so it can't land while rsvpArchiveOld rewrites the tab).
function rsvpAppendReply_(row) {
  const safe = v => typeof v === "string" && /^[=+\-@]/.test(v) ? "'" + v : v;
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    rsvpRepliesSheet_().appendRow(row.map(safe));
  } finally {
    lock.releaseLock();
  }
}

// ── Extra questions. Same rules as cleanQuestion() in assets/js/rsvp.js. Keep the two in step. ──

const rsvpTruthy_ = v => v === true || /^(true|yes|1|y)$/i.test(String(v == null ? "" : v).trim());

function rsvpQuestionId_(text) {
  return String(text || "").toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 40);
}

// { id, label, type, options, required, onlyIfAttending } or null.
function rsvpQuestion_(q) {
  if (!q || typeof q !== "object") return null;
  const label = String(q.label || "").trim().slice(0, 300);
  const id = rsvpQuestionId_(q.id) || rsvpQuestionId_(label);
  if (!label || !id) return null;
  const t = String(q.type || "").trim().toLowerCase();
  const type = RSVP_QUESTION_TYPES.indexOf(t) >= 0 ? t : "text";
  let options = [];
  if (type === "choice" || type === "multi") {
    const list = Array.isArray(q.options) ? q.options : String(q.options == null ? "" : q.options).split(/[;\n]/);
    list.forEach(x => {
      const v = String(x).trim().slice(0, 100);
      if (v && options.indexOf(v) < 0) options.push(v);
    });
    options = options.slice(0, 20);
    if (!options.length) return null;
  }
  return { id: id, label: label, type: type, options: options,
    required: rsvpTruthy_(q.required), onlyIfAttending: rsvpTruthy_(q.onlyIfAttending),
    countsGuests: type === "number" && rsvpTruthy_(q.countsGuests) };
}

// The every-event questions (RsvpQuestions tab), active ones in sortOrder. Cached 5 minutes.
function rsvpDefaults_() {
  const cache = CacheService.getScriptCache();
  try {
    const hit = cache.get("rsvpq");
    if (hit) return JSON.parse(hit);
  } catch (err) { /* read the sheet */ }

  const ss = SpreadsheetApp.openById(requiredProp_("CATALOG_SPREADSHEET_ID"));
  const isNew = !ss.getSheetByName(RSVP_QUESTIONS_TAB);
  const sheet = rsvpTab_(ss, RSVP_QUESTIONS_TAB, RSVP_QUESTION_HEADERS);   // also adds new columns to an older tab
  if (isNew) {
    // An example to copy (not active, so guests don't see it).
    sheet.appendRow(["dietary", "Any food allergies or dietary needs?", "text", "", "FALSE", "TRUE", "FALSE", 1, "FALSE"]);
  }
  const list = getCatalogRecords_(ss, RSVP_QUESTIONS_TAB)
    .filter(r => r.active === "" || r.active == null || rsvpTruthy_(r.active))
    .map((r, i) => ({ q: rsvpQuestion_(r), order: Number(r.sortOrder) || i + 1000 }))
    .filter(x => x.q)
    .sort((a, b) => a.order - b.order)
    .map(x => x.q);
  try { cache.put("rsvpq", JSON.stringify(list), 300); } catch (err) { /* ignore */ }
  return list;
}

// What an event asks: every-event questions it hasn't switched off, then its own (ids kept unique).
// Same as eventQuestions() in rsvp.js.
function rsvpEventQuestions_(settings, defaults) {
  const skip = settings.skipDefaults || [];
  const list = defaults.filter(q => skip.indexOf(q.id) < 0).map(q => Object.assign({}, q, { everyEvent: true }));
  const used = list.map(q => q.id);
  (settings.questions || []).forEach(q => {
    let id = q.id, n = 2;
    while (used.indexOf(id) >= 0) id = q.id + "_" + (n++);
    used.push(id);
    list.push(Object.assign({}, q, { id: id }));
  });
  return list;
}

// Checks a reply's answers. Known questions are checked strictly; answers to a question the
// script doesn't know yet (just added to the sheet, cache not refreshed) are kept as plain text.
// lenient: nothing is required (the host typing in a mailed reply).
function rsvpAnswers_(raw, questions, attending, lenient) {
  const given = raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
  const out = {};
  questions.forEach(q => {
    if (q.onlyIfAttending && !attending) return;
    let v = given[q.id];
    if (q.type === "multi") {
      v = (Array.isArray(v) ? v : []).map(String).filter(x => q.options.indexOf(x) >= 0);
      if (q.required && !lenient && !v.length) throw new Error("Please answer: " + q.label);
      if (v.length) out[q.id] = v;
      return;
    }
    v = String(v == null ? "" : v).trim();
    if (!v) {
      if (q.required && !lenient) throw new Error("Please answer: " + q.label);
      return;
    }
    if (q.type === "choice" && q.options.indexOf(v) < 0) throw new Error("Please choose an answer for: " + q.label);
    if (q.type === "yesno" && v !== "Yes" && v !== "No") throw new Error("Please answer yes or no: " + q.label);
    if (q.type === "number") {
      const n = Number(v);
      if (!isFinite(n) || n < 0 || n > 9999) throw new Error("Please enter a number for: " + q.label);
      if (q.countsGuests && n !== Math.floor(n)) throw new Error("Please enter a whole number for: " + q.label);
      v = String(Math.round(n * 100) / 100);
    }
    out[q.id] = v.slice(0, q.type === "long" ? 2000 : 500);
  });
  Object.keys(given).slice(0, 30).forEach(id => {
    if (out[id] !== undefined || questions.some(q => q.id === id)) return;
    if (!/^[a-z0-9_]{1,45}$/.test(id)) return;
    const v = Array.isArray(given[id]) ? given[id].map(String).join(", ") : String(given[id] == null ? "" : given[id]);
    if (v.trim()) out[id] = v.trim().slice(0, 500);
  });
  return out;
}

// The event's row as an object (with .row), or null.
// { header: column number } for the RsvpEvents tab. A missing column is added at the end.
function rsvpEventCols_(sheet) {
  const width = Math.max(1, sheet.getLastColumn());
  const header = sheet.getRange(1, 1, 1, width).getValues()[0].map(h => String(h).trim());
  const cols = {};
  RSVP_EVENT_HEADERS.forEach(h => {
    let i = header.indexOf(h);
    if (i < 0) {
      i = header.length;
      header.push(h);
      sheet.getRange(1, i + 1).setValue(h);
    }
    cols[h] = i + 1;
  });
  cols.width = header.length;
  return cols;
}

// The event's row as an object (with .row), or null.
function rsvpFindEvent_(sheet, slug) {
  if (sheet.getLastRow() < 2) return null;
  const cols = rsvpEventCols_(sheet);
  const cell = sheet.getRange(2, cols.Slug, sheet.getLastRow() - 1, 1)
    .createTextFinder(slug).matchEntireCell(true).findNext();
  if (!cell) return null;
  const v = sheet.getRange(cell.getRow(), 1, 1, cols.width).getValues()[0];
  const ev = { row: cell.getRow() };
  RSVP_EVENT_HEADERS.forEach(h => { ev[h] = v[cols[h] - 1]; });
  ev.settings = rsvpSettings_(parseCatalog_(String(ev["Settings JSON"] || ""), {}, "Settings JSON"));
  return ev;
}

function rsvpDateText_(d) {
  if (d instanceof Date) return Utilities.formatDate(d, Session.getScriptTimeZone(), "yyyy-MM-dd");
  return String(d || "").trim();
}

// What the RSVP page may see.
function rsvpPublic_(ev) {
  return {
    slug: String(ev.Slug),
    title: String(ev.Title || ""),
    dateText: String(ev["Date Text"] || ""),
    deadline: rsvpDateText_(ev.Deadline),
    status: String(ev.Status || "open"),
    settings: ev.settings
  };
}

// Open = status "open" and today is on or before the deadline (in the script's time zone).
function rsvpIsOpen_(pub) {
  if (pub.status !== "open") return false;
  if (!pub.deadline) return true;
  const today = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), "yyyy-MM-dd");
  return today <= pub.deadline;
}

function rsvpCacheGet_(slug) {
  try {
    const t = CacheService.getScriptCache().get("rsvp:" + slug);
    return t ? JSON.parse(t) : null;
  } catch (err) { return null; }
}

function rsvpCachePut_(slug, pub) {
  try { CacheService.getScriptCache().put("rsvp:" + slug, JSON.stringify(pub || { missing: true }), 600); }
  catch (err) { /* ignore */ }
}

// The event's public settings, from the cache when possible. null if there's no such event.
function rsvpLookup_(slug) {
  let pub = rsvpCacheGet_(slug);
  if (!pub) {
    const ev = rsvpFindEvent_(rsvpEventsSheet_(), slug);
    pub = ev ? rsvpPublic_(ev) : null;
    rsvpCachePut_(slug, pub);
  }
  return pub && !pub.missing ? pub : null;
}

// GET ?action=rsvpEvent&slug=…  (used only when the published CSV doesn't have the event yet)
function handleRsvpEventGet_(e) {
  try {
    const pub = rsvpLookup_(rsvpSlug_(e.parameter.slug));
    if (!pub) return json_({ ok: false, missing: true });
    return json_({ ok: true, event: pub, open: rsvpIsOpen_(pub), defaults: rsvpDefaults_() });
  } catch (err) {
    return json_({ ok: false, error: err.message });
  }
}

// GET ?action=rsvpCheck&slug=…  -> { ok, available }
function handleRsvpCheck_(e) {
  try {
    const slug = rsvpSlug_(e.parameter.slug);
    return json_({ ok: true, available: !rsvpLookup_(slug) });
  } catch (err) {
    return json_({ ok: false, error: err.message });
  }
}

// POST { action: "rsvpSubmit", slug, name, attending, guests, meal, email, phone, note, website }
function handleRsvpSubmit_(o) {
  try {
    if (o.website) return json_({ ok: true });   // the hidden field only robots fill in

    const slug = rsvpSlug_(o.slug);
    const pub = rsvpLookup_(slug);
    if (!pub) throw new Error("This RSVP page doesn't exist.");
    if (!rsvpIsOpen_(pub)) throw new Error("RSVPs for this event are closed. Please contact the hosts directly.");
    const s = pub.settings;

    const name = String(o.name || "").trim().replace(/\s+/g, " ").slice(0, 120);
    if (!name) throw new Error("Please enter your name.");

    // "yes" = coming (counted, asked the "if attending" questions); "no" = not coming;
    // "other" = a choice that isn't a meal yes or a no, e.g. "Chuppah only": not counted, no questions.
    const reply = String(o.reply || "").trim().replace(/\s+/g, " ").slice(0, 80);
    const { attending, other } = rsvpReplyKind_(o, s, reply);
    const questions = rsvpEventQuestions_(s, rsvpDefaults_());
    const answers = rsvpAnswers_(o.answers, questions, attending);
    // Headcount questions (countsGuests) replace "Number attending": their answers add up to it.
    const heads = questions.filter(q => q.countsGuests && !(q.onlyIfAttending && !attending));
    let guests = 0, meal = "";
    if (attending) {
      if (heads.length) {
        guests = heads.reduce((n, q) => n + (Number(answers[q.id]) || 0), 0);
        if (guests < 1) throw new Error("Please enter how many will attend.");
      } else {
        guests = s.maxGuests ? Math.round(Number(o.guests)) : 1;
        if (!isFinite(guests) || guests < 1 || (s.maxGuests && guests > s.maxGuests)) {
          throw new Error("Please choose how many will attend.");
        }
      }
      if (s.meals.length) {
        meal = String(o.meal || "");
        if (s.meals.indexOf(meal) < 0) throw new Error("Please choose a meal.");
      }
    }

    const email = s.askEmail ? String(o.email || "").trim().slice(0, 200) : "";
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error("Please check the email address.");
    const phone = s.askPhone ? String(o.phone || "").trim().slice(0, 40) : "";
    const note = s.askNote ? String(o.note || "").trim().slice(0, 1000) : "";

    // Stops double-clicks and resends of the same reply within a minute.
    const cache = CacheService.getScriptCache();
    const dupKey = "rsvpdup:" + slug + ":" + Utilities.base64EncodeWebSafe(
      Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, [name.toLowerCase(), attending, other, reply, guests, meal].join("|")));
    if (cache.get(dupKey)) return json_({ ok: true });
    cache.put(dupKey, "1", 60);

    // (rsvpAppendReply_ stores text that starts with = + - @ as plain text, not a formula.)
    rsvpAppendReply_([
      new Date(), slug, name, attending ? "Yes" : other ? "Other" : "No", guests, meal,
      email, phone, note, Utilities.getUuid().slice(0, 8),
      Object.keys(answers).length ? JSON.stringify(answers) : "",
      reply
    ]);
    return json_({ ok: true });
  } catch (err) {
    return json_({ ok: false, error: err.message });
  }
}

// One event's replies, oldest first. ev: its RsvpEvents row (says whether to look in the archive too).
// Only the Slug column is read in full; then just the block of rows between the event's first and
// last reply (an event's replies come in over a few weeks, so that block is small).
function rsvpReplies_(slug, ev) {
  const tz = Session.getScriptTimeZone();
  const rows = (ev && ev.Archived ? rsvpRowsFor_(rsvpArchiveSheet_(), slug) : [])
    .concat(rsvpRowsFor_(rsvpRepliesSheet_(), slug));
  // A row in both tabs (an archive run stopped halfway) shows once.
  const seen = {};
  return rows.map(r => rsvpReplyObject_(r, tz)).reverse()
    .filter(r => !r.id || !seen[r.id] && (seen[r.id] = true))
    .reverse();
}

function rsvpRowsFor_(sheet, slug) {
  const last = sheet.getLastRow();
  if (last < 2) return [];
  const slugs = sheet.getRange(2, 2, last - 1, 1).getValues();
  let first = -1, end = -1;
  for (let i = 0; i < slugs.length; i++) {
    if (String(slugs[i][0]) === slug) {
      if (first < 0) first = i;
      end = i;
    }
  }
  if (first < 0) return [];
  return sheet.getRange(first + 2, 1, end - first + 1, RSVP_REPLY_HEADERS.length).getValues()
    .filter(r => String(r[1]) === slug);
}

// The row number of one of the event's replies in a tab, or 0.
function rsvpFindReplyRow_(sheet, slug, id) {
  const last = sheet.getLastRow();
  if (last < 2) return 0;
  const idCol = RSVP_REPLY_HEADERS.indexOf("ID") + 1;
  const slugCol = RSVP_REPLY_HEADERS.indexOf("Slug") + 1;
  const cell = sheet.getRange(2, idCol, last - 1, 1)
    .createTextFinder(id).matchEntireCell(true).findAll()
    .filter(c => String(sheet.getRange(c.getRow(), slugCol).getValue()) === slug)[0];
  return cell ? cell.getRow() : 0;
}

// One Rsvps row (array, in RSVP_REPLY_HEADERS order) as the host page sees it.
function rsvpReplyObject_(r, tz) {
  const when = v => v instanceof Date ? Utilities.formatDate(v, tz, "yyyy-MM-dd HH:mm") : String(v == null ? "" : v);
  return {
    id: String(r[9] == null ? "" : r[9]),
    created: when(r[0]),
    name: String(r[2]), attending: String(r[3]) === "Yes", other: String(r[3]) === "Other", guests: Number(r[4]) || 0,
    meal: String(r[5]), email: String(r[6]), phone: String(r[7]), note: String(r[8]),
    answers: rsvpParseAnswers_(r[10]),
    reply: String(r[11] == null ? "" : r[11]),
    deleted: when(r[12]),
    source: String(r[13] == null ? "" : r[13]).trim().toLowerCase()
  };
}

function rsvpParseAnswers_(text) {
  try {
    const a = text ? JSON.parse(String(text)) : {};
    return a && typeof a === "object" && !Array.isArray(a) ? a : {};
  } catch (err) {
    return {};
  }
}

// POST { action: "rsvpList", slug, token }: the host's page.
function handleRsvpList_(o) {
  try {
    const ev = rsvpHostEvent_(o);
    const slug = String(ev.Slug);
    const pub = rsvpPublic_(ev);
    return json_({
      ok: true, event: pub, open: rsvpIsOpen_(pub), replies: rsvpReplies_(slug, ev),
      questions: rsvpEventQuestions_(ev.settings, rsvpDefaults_())
    });
  } catch (err) {
    return json_({ ok: false, error: err.message });
  }
}

// The event a host link (slug + token) belongs to. Throws if the link isn't valid.
function rsvpHostEvent_(o) {
  const slug = rsvpSlug_(o.slug);
  const ev = rsvpFindEvent_(rsvpEventsSheet_(), slug);
  if (!ev || !o.token || String(o.token) !== String(ev.Token)) throw new Error("This link isn't valid.");
  return ev;
}

// POST { action: "rsvpHostDelete", slug, token, id, deleted }: the host moves a reply to the
// trash (deleted: true) or restores it (deleted: false). The row is never removed from the sheet.
function handleRsvpHostDelete_(o) {
  try {
    const ev = rsvpHostEvent_(o);
    const slug = String(ev.Slug);
    const id = String(o.id || "").trim();
    if (!/^[A-Za-z0-9-]{1,40}$/.test(id)) throw new Error("This reply can't be changed.");
    const del = o.deleted !== false;

    const lock = LockService.getScriptLock();
    lock.waitLock(10000);
    try {
      const delCol = RSVP_REPLY_HEADERS.indexOf("Deleted") + 1;
      const tabs = [rsvpRepliesSheet_()].concat(ev.Archived ? [rsvpArchiveSheet_()] : []);
      let sheet = null, row = 0;
      tabs.some(t => { row = rsvpFindReplyRow_(t, slug, id); sheet = t; return row > 0; });
      if (!row) throw new Error("That reply wasn't found. Please refresh.");
      const when = del ? new Date() : "";
      sheet.getRange(row, delCol).setValue(when);
      return json_({
        ok: true,
        deleted: when ? Utilities.formatDate(when, Session.getScriptTimeZone(), "yyyy-MM-dd HH:mm") : ""
      });
    } finally {
      lock.releaseLock();
    }
  } catch (err) {
    return json_({ ok: false, error: err.message });
  }
}

// POST { action: "rsvpHostAdd", slug, token, name, attending ("yes" | "no" | "other"), reply,
//        guests, answers, email, phone, note }: the host types in a reply (mailed card, phone call…).
// Same checks as a guest's reply, except nothing but the name is required, and it works after
// the deadline or when the page is closed.
function handleRsvpHostAdd_(o) {
  try {
    const ev = rsvpHostEvent_(o);
    const slug = String(ev.Slug);
    const s = ev.settings;

    const name = String(o.name || "").trim().replace(/\s+/g, " ").slice(0, 120);
    if (!name) throw new Error("Please enter the guest's name.");

    const reply = String(o.reply || "").trim().replace(/\s+/g, " ").slice(0, 80);
    const { attending, other } = rsvpReplyKind_(o, s, reply);
    const questions = rsvpEventQuestions_(s, rsvpDefaults_());
    const answers = rsvpAnswers_(o.answers, questions, attending, true);

    let guests = 0;
    if (attending) {
      const heads = questions.filter(q => q.countsGuests);
      guests = heads.length
        ? heads.reduce((n, q) => n + (Number(answers[q.id]) || 0), 0)
        : Math.round(Number(o.guests));
      if (!isFinite(guests) || guests < 1) guests = 1;   // not filled in: counts as one
      guests = Math.min(guests, 9999);
    }

    const email = String(o.email || "").trim().slice(0, 200);
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error("Please check the email address.");
    const phone = String(o.phone || "").trim().slice(0, 40);
    const note = String(o.note || "").trim().slice(0, 1000);

    const row = [
      new Date(), slug, name, attending ? "Yes" : other ? "Other" : "No", guests, "",
      email, phone, note, Utilities.getUuid().slice(0, 8),
      Object.keys(answers).length ? JSON.stringify(answers) : "",
      reply, "", "Host"
    ];
    rsvpAppendReply_(row);
    return json_({ ok: true, reply: rsvpReplyObject_(row, Session.getScriptTimeZone()) });
  } catch (err) {
    return json_({ ok: false, error: err.message });
  }
}

// POST { action: "rsvpAdminGet", key, slug }: the print page. Says whether the slug is free,
// or gives the event (with its host token and reply count).
function handleRsvpAdminGet_(o) {
  try {
    checkAdminKey_(o.key);
    const slug = rsvpSlug_(o.slug);
    const ev = rsvpFindEvent_(rsvpEventsSheet_(), slug);
    if (!ev) return json_({ ok: true, exists: false, defaults: rsvpDefaults_() });
    const replies = rsvpReplies_(slug, ev);
    return json_({
      ok: true, exists: true,
      event: rsvpPublic_(ev),
      token: String(ev.Token),
      reference: String(ev["Order Reference"] || ""),
      customer: String(ev.Customer || ""),
      replyCount: replies.filter(r => !r.deleted).length,
      defaults: rsvpDefaults_()
    });
  } catch (err) {
    return json_({ ok: false, error: err.message });
  }
}

// POST { action: "rsvpAdminSave", key, slug, reference, customer, title, dateText,
//        deadline, status, settings }: creates the event, or updates it.
// A slug that belongs to another order is refused.
function handleRsvpAdminSave_(o) {
  try {
    checkAdminKey_(o.key);
    const r = rsvpSaveEvent_(o, false);
    return json_({ ok: true, created: r.created, event: r.event, token: r.token });
  } catch (err) {
    return json_({ ok: false, error: err.message });
  }
}

// Creates or updates an event. o: { slug, reference, customer, title, dateText, deadline, status, settings }.
// forOrder: a new order is creating its page, so a name that's already in use (by any other
// order, or set up by hand) is refused instead of taken over.
function rsvpSaveEvent_(o, forOrder) {
  const slug = rsvpSlug_(o.slug);
  const reference = String(o.reference || "").trim().slice(0, 80);
  const deadline = String(o.deadline || "").trim();
  if (deadline && !/^\d{4}-\d{2}-\d{2}$/.test(deadline)) throw new Error("Invalid deadline.");
  const status = o.status === "closed" ? "closed" : "open";
  const settings = rsvpSettings_(o.settings);
  const now = new Date();

  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const sheet = rsvpEventsSheet_();
    let ev = rsvpFindEvent_(sheet, slug);
    const owner = ev ? String(ev["Order Reference"] || "") : "";
    if (ev && (forOrder ? owner !== reference : owner && reference && owner !== reference)) {
      throw new Error('"' + slug + '" is already used' + (owner ? " by order " + owner : "") + ". Choose another name.");
    }
    const token = ev ? String(ev.Token) : Utilities.getUuid().replace(/-/g, "");
    const values = {
      "Slug": slug,
      "Token": token,
      "Created": ev ? ev.Created : now,
      "Updated": now,
      "Order Reference": reference || owner,
      "Customer": String(o.customer || (ev ? ev.Customer : "")).slice(0, 120),
      "Title": String(o.title || "").slice(0, 200),
      "Date Text": String(o.dateText || "").slice(0, 200),
      "Deadline": deadline,
      "Status": status,
      "Settings JSON": JSON.stringify(settings),
      "Archived": ev ? ev.Archived : ""
    };
    const plain = v => typeof v === "string" && /^[=+\-@]/.test(v) ? "'" + v : v;
    const cols = rsvpEventCols_(sheet);
    sheet.getRange(1, cols.Deadline, sheet.getMaxRows ? sheet.getMaxRows() : 1000, 1)
      .setNumberFormat("@");   // deadline stays text (2027-03-01), not a date
    // Whole row: the event's columns filled in, any other columns left as they were.
    const row = ev ? ev.row : sheet.getLastRow() + 1;
    const current = ev ? sheet.getRange(row, 1, 1, cols.width).getValues()[0] : new Array(cols.width).fill("");
    RSVP_EVENT_HEADERS.forEach(h => { current[cols[h] - 1] = plain(values[h]); });
    sheet.getRange(row, 1, 1, cols.width).setValues([current]);

    ev = rsvpFindEvent_(sheet, slug);
    const pub = rsvpPublic_(ev);
    rsvpPublishRow_(pub);
    rsvpCachePut_(slug, pub);
    return { created: values.Created === now, event: pub, token: token };
  } finally {
    lock.releaseLock();
  }
}

// The RSVP details a customer filled in on the editor (sent with the order), checked. null if none.
function rsvpOrderDetails_(raw) {
  if (raw == null || raw === "") return null;
  if (typeof raw !== "object" || Array.isArray(raw)) throw new Error("Invalid RSVP details.");
  let slug;
  try { slug = rsvpSlug_(raw.slug); }
  catch (err) { throw new Error("Please check the RSVP link name on your card (letters, numbers and hyphens, at least 3)."); }
  const deadline = String(raw.deadline || "").trim();
  return {
    slug: slug,
    title: String(raw.title || "").trim().slice(0, 200),
    dateText: String(raw.dateText || "").trim().slice(0, 200),
    deadline: /^\d{4}-\d{2}-\d{2}$/.test(deadline) ? deadline : "",
    settings: rsvpSettings_(raw.settings)
  };
}

// GET ?action=rsvpDefaults: the questions every RSVP page asks (for the editor).
function handleRsvpDefaultsGet_() {
  try {
    return json_({ ok: true, defaults: rsvpDefaults_() });
  } catch (err) {
    return json_({ ok: false, error: err.message });
  }
}

// Mirrors an event into the RsvpPublic tab (the published CSV).
function rsvpPublishRow_(pub) {
  const sheet = rsvpPublicSheet_();
  const row = [pub.slug, pub.title, pub.dateText, pub.deadline, pub.status, JSON.stringify(pub.settings)]
    .map(v => typeof v === "string" && /^[=+\-@]/.test(v) ? "'" + v : v);
  const cell = sheet.getLastRow() >= 2
    ? sheet.getRange(2, 1, sheet.getLastRow() - 1, 1).createTextFinder(pub.slug).matchEntireCell(true).findNext()
    : null;
  sheet.getRange("D:D").setNumberFormat("@");
  if (cell) sheet.getRange(cell.getRow(), 1, 1, row.length).setValues([row]);
  else sheet.appendRow(row);
}

// ───────────────────────── Archiving old replies ─────────────────────────
// Keeps the Rsvps tab small: replies of events with no activity (no new reply and no change to the
// event) for RSVP_ARCHIVE_DAYS are moved to the RsvpsArchive tab, and the event is marked Archived.
// Hosts still see everything: an archived event's page reads both tabs.
// Run setupRsvpArchive() once to run this every night; or run rsvpArchiveOld() by hand.

function setupRsvpArchive() {
  ScriptApp.getProjectTriggers()
    .filter(t => t.getHandlerFunction() === "rsvpArchiveOld")
    .forEach(t => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger("rsvpArchiveOld").timeBased().everyDays(1).atHour(3).create();
  Logger.log("Old RSVP replies will be archived every night around 3am.");
}

function rsvpArchiveOld() {
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const main = rsvpRepliesSheet_();
    const last = main.getLastRow();
    if (last < 2) return;
    const width = RSVP_REPLY_HEADERS.length;
    const rows = main.getRange(2, 1, last - 1, width).getValues();
    const time = v => v instanceof Date ? v.getTime() : (Date.parse(v) || 0);

    // Each event's newest reply.
    const newest = {};
    rows.forEach(r => {
      const slug = String(r[1]);
      newest[slug] = Math.max(newest[slug] || 0, time(r[0]));
    });

    const cutoff = Date.now() - RSVP_ARCHIVE_DAYS * 24 * 60 * 60 * 1000;
    const events = rsvpEventsSheet_();
    const cols = rsvpEventCols_(events);
    const old = {};
    const now = new Date();
    Object.keys(newest).forEach(slug => {
      if (newest[slug] > cutoff) return;
      const ev = rsvpFindEvent_(events, slug);
      if (ev && time(ev.Updated) > cutoff) return;
      old[slug] = true;
      // Marked first: if the run stops halfway, the host page still finds every reply.
      if (ev && !ev.Archived) events.getRange(ev.row, cols.Archived).setValue(now);
      try { CacheService.getScriptCache().remove("rsvp:" + slug); } catch (err) { /* ignore */ }
    });
    const slugs = Object.keys(old);
    if (!slugs.length) return;

    // Text that looks like a formula stays plain text when written back.
    const safe = r => r.map(v => typeof v === "string" && /^[=+\-@]/.test(v) ? "'" + v : v);
    const move = rows.filter(r => old[String(r[1])]).map(safe);
    const keep = rows.filter(r => !old[String(r[1])]).map(safe);

    const archive = rsvpArchiveSheet_();
    archive.getRange(archive.getLastRow() + 1, 1, move.length, width).setValues(move);

    main.getRange(2, 1, last - 1, width).clearContent();
    if (keep.length) {
      main.getRange(2, 1, keep.length, width).setValues(keep);
      if (last - 1 > keep.length) main.deleteRows(keep.length + 2, last - 1 - keep.length);
    }
    SpreadsheetApp.flush();
    Logger.log("Archived " + move.length + " replies from " + slugs.length + " events: " + slugs.join(", "));
  } finally {
    lock.releaseLock();
  }
}

// The daily host email was removed. If setupRsvpDigest() was ever run, its daily trigger
// still calls this name: it now just removes that trigger.
function rsvpDailyDigest() {
  ScriptApp.getProjectTriggers()
    .filter(t => t.getHandlerFunction() === "rsvpDailyDigest")
    .forEach(t => ScriptApp.deleteTrigger(t));
}