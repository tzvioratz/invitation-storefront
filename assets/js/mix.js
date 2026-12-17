// mix.js - Mix & Match: the English side of one design with the Hebrew side of another.
//
// The pairing is priced as the pricier of the two designs (see referencePrice), and that
// design also supplies the options (format, paper, design option), add-ons and any other
// pages (like the envelope). Its English and Hebrew pages are swapped for the chosen ones.
//
// The order backend (Code.gs) uses the same rules: keep the two in step.

import { calculateEstimate, papersFor } from "./pricing.js";

// A design's page for one side: the page labeled "English" / "Hebrew",
// else the page whose file is english.svg / hebrew.svg.
export function sidePage(inv, side) {
    const pages = inv?.pages || [];
    return (
        pages.find((p) => String(p.label || "").trim().toLowerCase() === side) ||
        pages.find((p) => new RegExp(`(^|/)${side}\\.(svg|html)$`, "i").test(String(p.file || ""))) ||
        null
    );
}

// Can this design be used in Mix & Match? (It needs both sides.)
export const isMixable = (inv) => !!(sidePage(inv, "english") && sidePage(inv, "hebrew"));

// A design's price at its first format, paper and design option, at its smallest standard
// quantity. Used only to decide which of two designs is pricier.
export function referencePrice(inv) {
    const quantities = (inv?.standardQuantities || []).map(Number).filter((q) => q > 0);
    if (!quantities.length) return 0;
    const format = inv.formats?.[0];
    const selection = { format, paper: papersFor(inv, format)[0], design: inv.designOptions?.[0] };
    return calculateEstimate(inv, selection, Math.min(...quantities));
}

// The design the pairing is priced as. Equal prices: the English side's design.
export function pricier(english, hebrew) {
    return referencePrice(hebrew) > referencePrice(english) ? hebrew : english;
}

export function mixTitle(english, hebrew) {
    return `Mix & Match: ${english.title} (English) + ${hebrew.title} (Hebrew)`;
}

// The pairing as an invitation the editor and print page can use: the base design with
// its English and Hebrew pages swapped. base = the design it's priced as.
export function mixInvitation(english, hebrew, base = pricier(english, hebrew)) {
    const en = sidePage(english, "english");
    const he = sidePage(hebrew, "hebrew");
    const baseEn = sidePage(base, "english");
    const baseHe = sidePage(base, "hebrew");
    if (!en || !he || !baseEn || !baseHe) return null;

    return {
        ...base,
        pages: base.pages.map((p) => (p === baseEn ? en : p === baseHe ? he : p)),
        title: mixTitle(english, hebrew),
        mix: { english: english.id, hebrew: hebrew.id },
        draftKey: `mix:${english.id}+${hebrew.id}`   // its own saved draft
    };
}

// A pairing from two active designs that share an occasion. The same design on both sides
// is just that design. null if they can't be paired.
export function findMix(invitations, englishId, hebrewId) {
    const find = (id) => invitations.find((i) => i.id === id && i.active);
    const english = find(englishId);
    const hebrew = find(hebrewId);
    if (!english || !hebrew) return null;
    if (english === hebrew) return english;
    if (!english.occasions.some((o) => hebrew.occasions.includes(o))) return null;
    return mixInvitation(english, hebrew);
}

// The invitation a customize link points to: ?id=style-2, or ?en=style-3&he=style-2.
export function invitationFromUrl(data, params = new URLSearchParams(location.search)) {
    const en = params.get("en");
    const he = params.get("he");
    if (en && he) return findMix(data.invitations, en, he);
    const id = params.get("id");
    return data.invitations.find((i) => i.id === id && i.active) || null;
}

export function customizeUrl(englishId, hebrewId) {
    return englishId === hebrewId
        ? `../customize/?id=${encodeURIComponent(englishId)}`
        : `../customize/?en=${encodeURIComponent(englishId)}&he=${encodeURIComponent(hebrewId)}`;
}

export function mixPageUrl(mix, occasion = "") {
    const p = new URLSearchParams();
    if (occasion) p.set("occasion", occasion);
    if (mix?.english) p.set("en", mix.english);
    if (mix?.hebrew) p.set("he", mix.hebrew);
    return `../mix/?${p}`;
}