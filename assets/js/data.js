import {CONFIG} from "./config.js";
import {loadCSV,parseJSON} from "./csv-loader.js";
const sampleInvitations=[
 {id:"classic-arch",title:"The Classic Arch",description:"A timeless formal invitation with a softly arched frame and restrained botanical details.",active:"TRUE",occasion:"Wedding;Anniversary",style:"Classic;Elegant",pages:'[{"label":"Front","file":"templates/classic-arch/front.svg","type":"svg"}]',formats:'["Flat 5x7"]',papers:'["Smooth Matte","Cotton"]',fonts:'["Cormorant","Garamond"]',colors:'["Navy","Sage"]',designOptions:'["Gold accent","No accent"]',basePrice:"1.85",formatAdjustments:'{"Flat 5x7":0}',paperAdjustments:'{"Smooth Matte":0,"Cotton":0.35}',customizationFees:'{}',quantityMinimum:"25"},
 {id:"garden-celebration",title:"Garden Celebration",description:"A romantic garden-inspired folded invitation with a coordinating interior.",active:"TRUE",occasion:"Wedding;Bris;Kiddush",style:"Floral;Elegant",pages:'[{"label":"Front","file":"templates/garden-celebration/front.svg","type":"svg"},{"label":"Inside Left","file":"templates/garden-celebration/inside-left.html","type":"html"},{"label":"Inside Right","file":"templates/garden-celebration/inside-right.svg","type":"svg"},{"label":"Back","file":"templates/garden-celebration/back.svg","type":"svg"}]',formats:'["Folded 5x7"]',papers:'["Smooth Matte","Linen"]',fonts:'["Cormorant","DM Sans"]',colors:'["Sage","Navy"]',designOptions:'["Botanical border","Simple border"]',basePrice:"2.75",formatAdjustments:'{"Folded 5x7":0}',paperAdjustments:'{"Smooth Matte":0,"Linen":0.45}',customizationFees:'{}',quantityMinimum:"25"},
 {id:"modern-moment",title:"Modern Moment",description:"Crisp typography and generous space for a contemporary celebration.",active:"TRUE",occasion:"Bar Mitzvah;Birthday;Kiddush",style:"Modern;Minimalist",pages:'[{"label":"Front","file":"templates/modern-moment/front.html","type":"html"},{"label":"Back","file":"templates/modern-moment/back.html","type":"html"}]',formats:'["Flat 5x7","Flat 4x6"]',papers:'["Smooth Matte"]',fonts:'["DM Sans","Cormorant"]',colors:'["Navy","Terracotta"]',designOptions:'["Rule line","No rule line"]',basePrice:"1.55",formatAdjustments:'{"Flat 5x7":0,"Flat 4x6":-0.15}',paperAdjustments:'{"Smooth Matte":0}',customizationFees:'{}',quantityMinimum:"25"},
 {id:"heritage-fold",title:"Heritage Fold",description:"A formal four-panel folded design inspired by traditional engraved stationery.",active:"TRUE",occasion:"Bar Mitzvah;Bris;Kiddush",style:"Traditional;Classic",pages:'[{"label":"Front","file":"templates/heritage-fold/front.svg","type":"svg"},{"label":"Inside Left","file":"templates/heritage-fold/inside-left.svg","type":"svg"},{"label":"Inside Right","file":"templates/heritage-fold/inside-right.svg","type":"svg"},{"label":"Back","file":"templates/heritage-fold/back.svg","type":"svg"}]',formats:'["Folded 5x7"]',papers:'["Cotton","Linen","Test"]',fonts:'["Cormorant"]',colors:'["Navy","Burgundy"]',designOptions:'["Ornament","No ornament"]',basePrice:"3.10",formatAdjustments:'{"Folded 5x7":0}',paperAdjustments:'{"Cotton":0.0,"Linen":0.3,"Test":0.5}',customizationFees:'{}',quantityMinimum:"25"},
 {id:"test-invite",title:"test invite",description:"testing testing 123",active:"TRUE",occasion:"Wedding",style:"Traditional;Classic;Minimalist",pages:'[{"label":"Side 1","file":"templates/test-invite/Side-1.svg","type":"svg"},{"label":"Side 2","file":"templates/test-invite/Side-2.svg","type":"svg"}]',formats:'["Flat 5x7","Flat 4x6"]',papers:'["Smooth Matte","Cotton","Linen"]',fonts:'["Cormorant","Garamond","DM Sans"]',colors:'["Navy","Sage","Terracotta","Burgundy"]',designOptions:'["Gold accent","No accent"]',basePrice:"1.85",formatAdjustments:'{"Flat 5x7":0,"Flat 4x6":0}',paperAdjustments:'{"Smooth Matte":0,"Cotton":0,"Linen":0}',customizationFees:'{}',quantityMinimum:"25"},

];
const sampleOptions={occasions:["Wedding","Bar Mitzvah","Birthday","Anniversary","Bris","Kiddush"],styles:["Modern","Traditional","Classic","Elegant","Minimalist","Floral"],formats:["Flat 5x7","Flat 4x6","Folded 5x7"],papers:["Smooth Matte","Cotton","Linen"],fonts:["Cormorant","Garamond","DM Sans"],colors:["Navy","Sage","Terracotta","Burgundy"]};

function parseNumber(value) {
  if (value === null || value === undefined || value === "") return 0;

  const number = Number(
    String(value).replace(/[$,\s]/g, "")
  );

  return Number.isFinite(number) ? number : 0;
}

// Every paper any format offers (used when the "papers" cell is left blank).
function allPapers(formatPapers) {
  const names = [];
  Object.values(formatPapers || {}).forEach((entry) => {
    (Array.isArray(entry) ? entry : Object.keys(entry || {})).forEach((n) => {
      if (!names.includes(n)) names.push(n);
    });
  });
  return names;
}

function normalizeInvitation(r) {
  const inv = normalizeRow(r);
  if (!inv.papers.length) inv.papers = allPapers(inv.formatPapers);
  return inv;
}

function normalizeRow(r) {
  return {
    ...r,

    active: /^(true|1|yes)$/i.test(r.active),

    occasions: (r.occasion || "").split(";").filter(Boolean),
    styles: (r.style || "").split(";").filter(Boolean),

    pages: parseJSON(r.pages, []),
    formats: parseJSON(r.formats, []),
    papers: parseJSON(r.papers, []),
    fonts: parseJSON(r.fonts, []),
    colors: parseJSON(r.colors, []),
    designOptions: parseJSON(r.designOptions, []),

    formatAdjustments: parseJSON(r.formatAdjustments, {}),
    paperAdjustments: parseJSON(r.paperAdjustments, {}),
    customizationFees: parseJSON(r.customizationFees, {}),
    designBaseFees: parseJSON(r.designBaseFees, {}),

    // Papers (and their prices) per format, first = default. See papersFor() in pricing.js.
    formatPapers: parseJSON(r.formatPapers, {}),

    // New pricing fields from Google Sheets
baseCharge: parseNumber(r.baseCharge),
unitPrice: parseNumber(r.unitPrice),
intermediatePremium: parseNumber(r.intermediatePremium),

standardQuantities: parseJSON(r.standardQuantities, []).map(Number),
intermediateQuantities: parseJSON(r.intermediateQuantities, []).map(Number)
  };
}

export async function getStoreData(){if(CONFIG.sampleMode)return {invitations:sampleInvitations.map(normalizeInvitation),options:sampleOptions};const [i,o]=await Promise.all([loadCSV(CONFIG.sheets.invitations),loadCSV(CONFIG.sheets.options)]);const options={};o.forEach(r=>{options[r.optionType]=options[r.optionType]||[];options[r.optionType].push(r.optionValue)});return {invitations:i.map(normalizeInvitation),options};}
export function getActiveInvitations(data){return data.invitations.filter(i=>i.active);}
export function getInvitation(data,id){return data.invitations.find(i=>i.id===id&&i.active);}

