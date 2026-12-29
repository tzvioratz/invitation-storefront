//pricing.js

export function getQuantityOptions(invitation) {
  const standard = invitation.standardQuantities || [];
  const intermediate = invitation.intermediateQuantities || [];

  return [...new Set([...standard, ...intermediate])]
    .map(Number)
    .filter(q => Number.isInteger(q) && q > 0)
    .sort((a, b) => a - b);
}

export function isIntermediateQuantity(invitation, quantity) {
  return (invitation.intermediateQuantities || [])
    .map(Number)
    .includes(Number(quantity));
}

// ---------------------------------------------------------------------------
// Papers per format (formatPapers column). Keep in step with papersForFormat_ /
// paperPriceFor_ in Code.gs, which checks and prices orders the same way.
//
//   formatPapers: {"Flat 5.5x8.5":  {"100lb": 0, "80lb": -0.05},
//                  "Folded 5.5x8.5": {"80lb": 0, "100lb": 0.20}}
// The first paper listed for a format is its default. A format can also list just names
// (["100lb","80lb"]); those papers then use their price in paperAdjustments.
// Formats not listed use "papers" and "paperAdjustments" as before.
// ---------------------------------------------------------------------------

export function papersFor(invitation, format) {
  const entry = invitation?.formatPapers?.[format];
  const names = Array.isArray(entry) ? entry
    : entry && typeof entry === "object" ? Object.keys(entry)
    : [];
  return names.length ? names : (invitation?.papers || []);
}

export function paperAdjustmentFor(invitation, format, paper) {
  const entry = invitation?.formatPapers?.[format];
  if (entry && !Array.isArray(entry) && typeof entry === "object" &&
      Object.prototype.hasOwnProperty.call(entry, paper)) {
    return Number(entry[paper]) || 0;
  }
  return Number(invitation?.paperAdjustments?.[paper] ?? 0) || 0;
}

// The paper a format ends up with: the current one if the format offers it, else its default.
export function paperAfterFormatChange(invitation, format, currentPaper) {
  const papers = papersFor(invitation, format);
  return papers.includes(currentPaper) ? currentPaper : (papers[0] || currentPaper);
}

export function getAdjustedUnitPrice(invitation, selection = {}) {
  const format = Number(
    invitation.formatAdjustments?.[selection.format] ?? 0
  );

  const paper = paperAdjustmentFor(invitation, selection.format, selection.paper);

  const custom = Number(
    invitation.customizationFees?.[selection.design] ?? 0
  );

  return Number(invitation.unitPrice || 0) + format + paper + custom;
}

export function calculateEstimate(invitation, selection, quantity) {
  const qty = Number(quantity);

  if (!Number.isInteger(qty) || qty <= 0) {
    return 0;
  }

  const baseCharge = Number(invitation.baseCharge || 0);
const designBaseFee = Number(invitation.designBaseFees?.[selection.design] ?? 0 );
  const unitPrice = getAdjustedUnitPrice(invitation, selection);

  const premium = isIntermediateQuantity(invitation, qty)
    ? Number(invitation.intermediatePremium || 0)
    : 0;

  return Math.max(0, baseCharge +designBaseFee+ qty * unitPrice + premium);
}

export function calculateEffectiveUnitPrice(invitation, selection, quantity) {
  const qty = Number(quantity);
  if (!Number.isInteger(qty) || qty <= 0) return 0;

  return calculateEstimate(invitation, selection, qty) / qty;
}

function adjustmentBounds(map) {
  const values = Object.values(map || {})
    .map(Number)
    .filter(Number.isFinite);

  // 0 covers options that have no entry in the map
  return {
    min: Math.min(0, ...values),
    max: Math.max(0, ...values)
  };
}

export function getPriceRange(invitation) {
  const quantities = getQuantityOptions(invitation);
  if (!quantities.length) return null;

  // Format + paper together, since each format can have its own papers and prices.
  const formats = invitation.formats?.length ? invitation.formats : [undefined];
  const fp = formats.flatMap((fmt) => {
    const f = Number(invitation.formatAdjustments?.[fmt] ?? 0) || 0;
    const papers = papersFor(invitation, fmt);
    return (papers.length ? papers : [undefined]).map((pp) => f + paperAdjustmentFor(invitation, fmt, pp));
  });
  const c = adjustmentBounds(invitation.customizationFees);
  const d = adjustmentBounds(invitation.designBaseFees);

  const base = Number(invitation.baseCharge || 0);
  const unit = Number(invitation.unitPrice || 0);
  const premium = Number(invitation.intermediatePremium || 0);

  const perInvitation = (q, adj, flat) => {
    const extra = isIntermediateQuantity(invitation, q) ? premium : 0;
    return Math.max(0, base + flat + q * (unit + adj) + extra) / q;
  };

  const minAdj = Math.min(...fp) + c.min;
  const maxAdj = Math.max(...fp) + c.max;

  return {
    min: Math.min(...quantities.map(q => perInvitation(q, minAdj, d.min))),
    max: Math.max(...quantities.map(q => perInvitation(q, maxAdj, d.max)))
  };
}

export function validatePricing(invitation) {
  const standard = (invitation.standardQuantities || []).map(Number).sort((a, b) => a - b);
  const intermediate = (invitation.intermediateQuantities || []).map(Number);
  const unitPrice = Number(invitation.unitPrice || 0);
  const premium = Number(invitation.intermediatePremium || 0);

  if (!standard.length) {
    throw new Error("At least one standard quantity is required.");
  }

  if (standard.some(q => !Number.isInteger(q) || q <= 0)) {
    throw new Error("Standard quantities must be positive whole numbers.");
  }

  if (intermediate.some(q => !Number.isInteger(q) || q <= 0)) {
    throw new Error("Intermediate quantities must be positive whole numbers.");
  }

  if (new Set([...standard, ...intermediate]).size !== standard.length + intermediate.length) {
    throw new Error("Quantity values cannot be duplicated.");
  }

  for (const q of intermediate) {
    const nextStandard = standard.find(s => s > q);

    if (!nextStandard) {
      throw new Error(`Intermediate quantity ${q} needs a higher standard quantity.`);
    }

    if (premium >= (nextStandard - q) * unitPrice) {
      throw new Error(
        `The intermediate price for ${q} invitations must be less than the price at ${nextStandard}.`
      );
    }
  }

  return true;
}

export function money(n) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD"
  }).format(Number(n) || 0);
}

/**
 * Gets the per-unit price for an add-on at a given quantity.
 *
 * quantityPricing example:
 * [
 *   { min: 1, max: 50, unitPrice: 0.50 },
 *   { min: 51, max: 100, unitPrice: 0.40 },
 *   { min: 101, max: null, unitPrice: 0.35 }
 * ]
 */
export function getAddOnUnitPrice(addOn, quantity) {
  const qty = Number(quantity);

  if (!Number.isInteger(qty) || qty <= 0) return 0;

  const pricing = Array.isArray(addOn.quantityPricing)
    ? addOn.quantityPricing
    : [];

  const tier = pricing.find(tier => {
    const min = Number(tier.min);
    const max = tier.max === "" || tier.max == null
      ? Infinity
      : Number(tier.max);

    return qty >= min && qty <= max;
  });

  return Number(tier?.unitPrice ?? 0);
}


// ---------------------------------------------------------------------------
// Add-on color options (AddOns tab). Keep in step with validateAddOns_ in Code.gs.
//   colorOptions:  ["Black", "Black + One Color"]      the first is the default
//   colorFees:     {"Black + One Color": 0.15}          per card
//   colorBaseFees: {"Black + One Color": 25}            flat, per order
// An add-on with no colorOptions has no color choice and no color charge.
// ---------------------------------------------------------------------------

export function addOnColorOptions(addOn) {
  return Array.isArray(addOn?.colorOptions) ? addOn.colorOptions.map(String).filter(Boolean) : [];
}

// The option that applies: the chosen one if the add-on offers it, else its first ("" if none).
export function addOnColorOption(addOn, chosen) {
  const options = addOnColorOptions(addOn);
  return options.includes(chosen) ? chosen : options[0] || "";
}

// { perUnit, flat } for a color option.
export function addOnColorFees(addOn, option) {
  return {
    perUnit: Number(addOn?.colorFees?.[option] ?? 0) || 0,
    flat: Number(addOn?.colorBaseFees?.[option] ?? 0) || 0
  };
}

/**
 * Calculates the price of one selected add-on.
 * colorOption: the add-on's chosen color option (its default when left out).
 */
export function calculateAddOnTotal(addOn, design, quantity, colorOption = "") {
  const qty = Number(quantity);

  if (!Number.isInteger(qty) || qty <= 0) return 0;

  // Fixed charge for selecting the add-on.
  const baseCharge = Number(addOn.baseCharge || 0);

  // Quantity-based price.
  const unitPrice = getAddOnUnitPrice(addOn, qty);
  const quantityTotal = unitPrice * qty;

  // Selected design adjustment.
  const adjustment = Number(design?.priceAdjustment || 0);

  let designTotal = 0;

  // "perOrder" / "perUnit", in any capitalization (addons-data.js lowercases it when loading).
  const type = String(design?.priceAdjustmentType || "").trim().toLowerCase();
  if (type === "perunit") {
    designTotal = adjustment * qty;
  } else if (type === "perorder") {
    designTotal = adjustment;
  }

  // Color option: a charge per card and/or a flat charge per order.
  const fees = addOnColorFees(addOn, addOnColorOption(addOn, colorOption));
  const colorTotal = fees.perUnit * qty + fees.flat;

  return Math.max(0, baseCharge + quantityTotal + designTotal + colorTotal);
}


/**
 * Calculates the combined total of all enabled add-ons.
 */
export function calculateAllAddOnsTotal(addOns, selectedAddOns) {
  let total = 0;

  for (const addOn of addOns) {
    const state = selectedAddOns[addOn.id];

    if (!state?.enabled) continue;

    const design = addOn.designs?.find(
      design => design.id === state.design
    );

    total += calculateAddOnTotal(
      addOn,
      design,
      state.quantity,
      state.colorOption
    );
  }

  return total;
}
