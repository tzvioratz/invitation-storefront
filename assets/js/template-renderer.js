//template-renderer.js

import { discoverFields, applyWording } from "./field-discovery.js";

import { applyExtraLines, applyRemovedFields, reflowPages } from "./line-manager.js";

import { findLocalFont } from "./font-picker.js";

import { applyArtworkColors, recordTemplateColors } from "./artwork-color.js";

import { applyTextSpacing } from "./text-spacing.js";

import { applyRsvp } from "./rsvp.js";

import { clearSafeArea } from "./safe-area.js";



const cache = new Map();

const SVG_CACHE_NAME = "invitation-templates-v1";

const refreshing = new Map();



const DISABLE_SVG_CACHE = false;

const fontLoadCache = new Map();

const fontStylesheetCache = new Map();



let svgCachePromise = null;



function getSvgCache() {

    if (!("caches" in window)) {

        return Promise.resolve(null);

    }



    if (!svgCachePromise) {

        svgCachePromise = caches.open(SVG_CACHE_NAME)

            .catch(error => {

                console.warn("SVG cache unavailable:", error);

                svgCachePromise = null;

                return null;

            });

    }



    return svgCachePromise;

}



// --------------------------------------------------

// LOAD TEMPLATE PAGE

// --------------------------------------------------





export async function loadPage(page) {



    const totalStart = performance.now();

    const url = new URL("../../" + page.file, import.meta.url).href;



    // 1. Retrieve SVG source from cache or network.

    const sourceStart = performance.now();



    const source = await getTemplateSource(url, page);



    console.log(

        page.file, "SOURCE RETRIEVAL:",

        (performance.now() - sourceStart).toFixed(0), "ms"

    );



    const wrapper = document.createElement("div");



    wrapper.className =

        "invitation-page " +

        (page.type === "svg" ? "svg-page" : "html-page");



    if (page.type === "svg") {



        // 2. Parse SVG.

        const parseStart = performance.now();



        const doc = new DOMParser().parseFromString(

            source,

            "image/svg+xml"

        );



        if (doc.querySelector("parsererror")) {

            throw new Error(`Invalid SVG: ${page.file}`);

        }



        const svg = doc.documentElement;



        if (svg.tagName.toLowerCase() !== "svg") {

            throw new Error(`Template is not an SVG: ${page.file}`);

        }



        console.log(

            page.file, "SVG PARSING:",

            (performance.now() - parseStart).toFixed(0), "ms"

        );



        // 3. Load fonts.

        const fontStart = performance.now();



        await loadSvgFonts(svg, url);



        console.log(

            page.file, "FONT LOADING:",

            (performance.now() - fontStart).toFixed(0), "ms"

        );



        // 4. Import SVG into the document.

        const importStart = performance.now();



        wrapper.appendChild(document.importNode(svg, true));

        // Which template page this is, so fonts can be changed per page (font-picker.js).
        wrapper.firstElementChild.setAttribute("data-page-file", page.file);

                // Tell CSS the page's real shape (e.g. 396 / 612 for 5.5 x 8.5).

        const vb = wrapper.firstElementChild.viewBox?.baseVal;

        if (vb && vb.width > 0 && vb.height > 0) {

            wrapper.style.setProperty("--page-ratio", `${vb.width} / ${vb.height}`);

        }



        console.log(

            page.file, "SVG IMPORT:",

            (performance.now() - importStart).toFixed(0), "ms"

        );



    } else {



        const doc = new DOMParser().parseFromString(

            source,

            "text/html"

        );



        const body = doc.body;



        [...body.childNodes].forEach(n =>

            wrapper.appendChild(document.importNode(n, true))

        );



        const styles = [...doc.querySelectorAll("style")];



        styles.forEach(s =>

            wrapper.prepend(document.importNode(s, true))

        );

    }



    console.log(

        page.file, "LOAD PAGE TOTAL:",

        (performance.now() - totalStart).toFixed(0), "ms"

    );



    return wrapper;

}









export async function loadSvgFonts(svg, templateUrl) {



    const declarations = [

        ...svg.querySelectorAll(

            "[data-font-family][data-font-provider][data-font-source]"

        )

    ];



    const fonts = new Map();



    declarations.forEach(el => {



        const family = el.getAttribute("data-font-family")?.trim();

        const provider = el.getAttribute("data-font-provider")?.trim().toLowerCase();

        const source = el.getAttribute("data-font-source")?.trim();

        const weight = el.getAttribute("data-font-weight")?.trim() || "400";

        const style = el.getAttribute("data-font-style")?.trim() || "normal";



        if (!family || !provider || !source) {

            console.warn("Incomplete SVG font declaration:", el);

            return;

        }



        const key = [

            provider,

            family,

            source,

            weight,

            style

        ].join("|");



        fonts.set(key, { family, provider, source, weight, style });

    });



    const results = await Promise.allSettled(

        [...fonts.values()].map(font => loadFont(font, templateUrl))

    );



    results.forEach((result, index) => {

        if (result.status === "rejected") {

            console.warn(

                "Could not load SVG font:",

                [...fonts.values()][index],

                result.reason

            );

        }

    });



}





async function loadFont(font, templateUrl) {



    const key = [

        font.provider,

        font.family,

        font.source,

        font.weight,

        font.style

    ].join("|");



    if (!fontLoadCache.has(key)) {



        const promise = (async () => {



            if (font.provider === "google") {



                // Your own copy first; Google only if you don't host every style it asks for.

                if (!(await loadGoogleFromLocal(font, templateUrl))) {

                    await loadGoogleStylesheet(font.source);

                }



            } else if (

                font.provider === "url" ||

                font.provider === "local"

            ) {



                await loadDirectFont(font, templateUrl);



            } else {



                throw new Error(

                    `Unsupported font provider: ${font.provider}`

                );

            }



            const descriptor =

                `${font.style} ${font.weight} 16px "${font.family.replace(/["\\]/g, "\\$&")}"`;



            await document.fonts.load(descriptor, "אבג ABC");



        })();



        fontLoadCache.set(key, promise);



        promise.catch(() => {

            fontLoadCache.delete(key);

        });

    }



    return fontLoadCache.get(key);

}





// --------------------------------------------------

// GOOGLE FONTS

// --------------------------------------------------



async function loadGoogleStylesheet(source) {



    const start = performance.now();



    const url = new URL(source);



    if (

        url.protocol !== "https:" ||

        url.hostname !== "fonts.googleapis.com"

    ) {

        throw new Error("Invalid Google Fonts stylesheet URL.");

    }



    if (!fontStylesheetCache.has(source)) {



        const promise = new Promise((resolve, reject) => {



            const link = document.createElement("link");



            link.rel = "stylesheet";

            link.href = source;



            link.onload = resolve;



            link.onerror = () => {

                link.remove();

                reject(new Error("Google Fonts stylesheet failed to load."));

            };



            document.head.appendChild(link);

        });



        fontStylesheetCache.set(source, promise);



        promise.catch(() => {

            fontStylesheetCache.delete(source);

        });

    }



    await fontStylesheetCache.get(source);



    console.log(

        "GOOGLE STYLESHEET:",

        (performance.now() - start).toFixed(0),

        "ms"

    );

}

// The weights/styles a Google Fonts URL asks for, for one family.

// [] = family not in the URL, null = can't tell (weight range or another axis such as wdth).

function googleStyles(source, family) {

    let url;

    try { url = new URL(source); } catch { return null; }

    const want = family.trim().toLowerCase();

    const entry = url.searchParams.getAll("family")

        .find(f => f.split(":")[0].trim().toLowerCase() === want);

    if (!entry) return [];

    const [, spec] = entry.split(":");

    if (!spec) return [{ weight: "400", style: "normal" }];

    const [axesPart, valuesPart = ""] = spec.split("@");

    const axes = axesPart.split(",").map(a => a.trim());

    if (axes.some(a => a !== "ital" && a !== "wght")) return null;

    const out = [];

    for (const tuple of valuesPart.split(";").filter(Boolean)) {

        const vals = tuple.split(",");

        const get = (axis, def) => { const i = axes.indexOf(axis); return i < 0 ? def : vals[i]; };

        const weight = get("wght", "400");

        if (weight.includes("..")) return null;

        out.push({ weight, style: get("ital", "0") === "1" ? "italic" : "normal" });

    }

    return out.length ? out : [{ weight: "400", style: "normal" }];

}



// Loads a Google-declared font from your own files when you host every style it needs.

// Returns false (so Google is used) if any style is missing or a file fails to load.

async function loadGoogleFromLocal(font, templateUrl) {

    const styles = googleStyles(font.source, font.family);

    if (!styles) return false;



    const wanted = new Map();

    [...styles, { weight: font.weight, style: font.style }]

        .forEach(s => wanted.set(`${s.weight}|${s.style}`, s));



    const files = [...wanted.values()].map(s => ({ ...s, local: findLocalFont(font.family, s.weight, s.style) }));

    if (files.some(f => !f.local)) return false;



    try {

        await Promise.all(files.map(f => loadDirectFont({

            family: font.family,                                   // the name the template's text uses

            provider: "local",

            source: new URL(f.local.file, document.baseURI).href,  // LOCAL_FONTS paths are relative to the page

            weight: String(f.weight),

            style: f.style

        }, templateUrl)));

        console.log("Using local font instead of Google:", font.family, files.map(f => f.local.name).join(", "));

        return true;

    } catch (error) {

        console.warn("Local font failed, using Google instead:", font.family, error);

        return false;

    }

}



// --------------------------------------------------

// DIRECT / LOCALLY HOSTED FONTS

// --------------------------------------------------



async function loadDirectFont(font, templateUrl) {



    const url = new URL(font.source, templateUrl);



    if (font.provider === "local" && url.origin !== location.origin) {

        throw new Error("Local fonts must be hosted on this website.");

    }



    if (url.protocol !== "https:" && url.protocol !== "http:") {

        throw new Error("Invalid font URL protocol.");

    }



    if (font.provider === "url" && url.protocol !== "https:") {

        throw new Error("External font URLs must use HTTPS.");

    }



    // Check whether this exact font face is already registered.

    const existing = [...document.fonts].find(face =>

        face.family === font.family &&

        face.weight === font.weight &&

        face.style === font.style

    );



    if (existing) {

        await existing.load();

        return;

    }



    const face = new FontFace(

        font.family,

        `url("${url.href}")`,

        {

            weight: font.weight,

            style: font.style

        }

    );



    await face.load();



    document.fonts.add(face);

}



// --------------------------------------------------

// RENDER INVITATION

// --------------------------------------------------



export async function renderInvitation({

    invitation,

    wording = {},

    styles = {},

    extraLines = [],

    removedFields = [],

    options = {},

    target,

    size = "large"

}) {



    const totalStart = performance.now();



    target.replaceChildren();

       // 1. Measure SVG loading, parsing, and font loading.

    const pageStart = performance.now();

   

    



const pages = await Promise.all(

    invitation.pages.map(async (page, i) => {



        try {

            const el = await loadPage(page);



            el.dataset.pageIndex = i;

            el.dataset.pageLabel = page.label;



            applyOptions(el, options);



            return { page, element: el };



        } catch (err) {



            const fallback = document.createElement("div");



            fallback.className = "invitation-page template-error";

            fallback.textContent = err.message;



            return { page, element: fallback };

        }

    })

);





    console.log(

        `${invitation.title} - PAGE LOADING:`,

        (performance.now() - pageStart).toFixed(0),

        "ms"

    );



    // 2. Measure field discovery.

    const fieldStart = performance.now();

    

    applyExtraLines(pages, extraLines);

    applyRemovedFields(pages, removedFields);

    const fields = discoverFields(pages);

    // Note the template's own colors before any customer colors are applied.
    if (size !== "thumb") recordTemplateColors(pages);



    console.log(

        `${invitation.title} - FIELD DISCOVERY:`,

        (performance.now() - fieldStart).toFixed(0),

        "ms"

    );



    // 3. Measure applying wording.

    const wordingStart = performance.now();



    applyWording(fields, wording, styles);

    applyRsvp(pages, fields, wording);   // RSVP link name and QR code (rsvp.js)

    applyTextSpacing(pages, styles);

    reflowPages(pages, fields, extraLines, styles);

    applyArtworkColors(pages, styles);



    console.log(

        `${invitation.title} - APPLY WORDING:`,

        (performance.now() - wordingStart).toFixed(0),

        "ms"

    );



    // 4. Build preview.

    if (size === "thumb") {



        const stack = document.createElement("div");

        stack.className = "catalog-page-stack";



        pages.forEach((p, index) => {



            p.element.classList.add("catalog-preview-page");



            p.element.style.setProperty("--page-index", index);

            p.element.style.setProperty("--page-count", pages.length);

            p.element.style.setProperty("--page-offset", `${index * 100}px`);



            stack.appendChild(p.element);

        });



        target.appendChild(stack);



    } else {



        pages.forEach(p => {

            target.appendChild(p.element);

        });

    }



    console.log(

        `${invitation.title} - TOTAL RENDER:`,

        (performance.now() - totalStart).toFixed(0),

        "ms"

    );

    

    if (target.isConnected) centerAnchoredText(target);



    return { pages, fields };

}



// --------------------------------------------------

// OPTIONS

// --------------------------------------------------



function applyOptions(root, options) {



    if (options.color) {

        root.style.setProperty(

            "--invite-color",

            colorValue(options.color)

        );

    }



    if (options.font) {

        root.style.setProperty(

            "--invite-font",

            fontValue(options.font)

        );

    }



    root.querySelectorAll("[data-option]").forEach(el => {



        const key = el.getAttribute("data-option");



        if (options[key] != null) {

            el.textContent = String(options[key]);

        }

    });



    root.dataset.paper = options.paper || "";

    root.dataset.design = options.design || "";

}





function colorValue(v) {



    return {

        Navy: "#26384d",

        Sage: "#788b78",

        Terracotta: "#b76d54",

        Burgundy: "#713b4c"

    }[v] || v;

}





function fontValue(v) {



    return (

        {

            Cormorant: '"Cormorant Garamond",serif',

            Garamond: "Garamond,serif",

            "DM Sans": '"DM Sans",sans-serif'

        }[v] || "serif"

    );

}





// --------------------------------------------------

// UPDATE WORDING

// --------------------------------------------------



export function updateRenderedWording(rendered, values, styles = {}, extraLines = []) {

    applyWording(rendered.fields, values, styles);

    applyRsvp(rendered.pages, rendered.fields, values);

    applyTextSpacing(rendered.pages, styles);

    reflowPages(rendered.pages, rendered.fields, extraLines, styles);

    applyArtworkColors(rendered.pages, styles);

    rendered.pages.forEach(p => { if (p.element.isConnected) centerAnchoredText(p.element); });

}

// google fonts

export async function ensureGoogleFont(family) {

    family = String(family || "").trim();



    if (!family) {

        throw new Error("Font name is required.");

    }



    const url = "https://fonts.googleapis.com/css2?family=" +

        encodeURIComponent(family).replace(/%20/g, "+") +

        "&display=swap";



    await loadGoogleStylesheet(url);



    const loaded = await document.fonts.load(

        `16px "${family.replace(/["\\]/g, "\\$&")}"`,

        "אבג ABC"

    );



    if (!loaded.length) {

        throw new Error(`Font "${family}" could not be found.`);

    }



    return loaded;

}



//cache









async function getTemplateSource(url, page) {



    // Development mode: always fetch fresh.

    if (DISABLE_SVG_CACHE) {

        const response = await fetch(url, {

            cache: "no-store"

        });



        if (!response.ok) {

            throw new Error(`Could not load template page: ${page.file}`);

        }



        return response.text();

    }



    // Reuse an existing in-memory result.

    if (cache.has(url)) {

        return cache.get(url);

    }



    const promise = (async () => {



        const cacheStorage = await getSvgCache();



        // Try persistent cache first.

        if (cacheStorage) {

            try {

                const cached = await cacheStorage.match(url);



                if (cached) {

                    const cachedText = await cached.text();



                    // Return cached SVG immediately.

                    // Update the cache in the background.

                    refreshTemplate(url, page, cacheStorage);



                    return cachedText;

                }

            } catch (error) {

                console.warn("Could not read SVG cache:", error);

            }

        }



        // No cached version: download it now.

        return await downloadTemplate(url, page, cacheStorage);



    })();



    cache.set(url, promise);



    promise.catch(() => {

        cache.delete(url);

    });



    return promise;

}







// --------------------------------------------------

// BACKGROUND TEMPLATE UPDATE

// --------------------------------------------------



function refreshTemplate(url, page, cacheStorage) {



    // Don't start duplicate background requests.

    if (refreshing.has(url)) {

        return refreshing.get(url);

    }



    const promise = downloadTemplate(url, page, cacheStorage)

        .then(freshText => {



            // Update the in-memory copy too.

            cache.set(url, Promise.resolve(freshText));



            return freshText;



        })

        .catch(error => {

            console.warn(`Background update failed: ${page.file}`, error);

        })

        .finally(() => {

            refreshing.delete(url);

        });



    refreshing.set(url, promise);



    return promise;

}





// --------------------------------------------------

// DOWNLOAD TEMPLATE

// --------------------------------------------------



async function downloadTemplate(url, page, cacheStorage) {



    const response = await fetch(url, {

        cache: "no-cache"

    });



    if (!response.ok) {

        throw new Error(`Could not load template page: ${page.file}`);

    }



    const freshText = await response.text();



    // Save the latest version for the next visit.

    if (cacheStorage) {

        try {

            await cacheStorage.put(

                url,

                new Response(freshText, {

                    headers: {

                        "Content-Type": response.headers.get("Content-Type") || "image/svg+xml"

                    }

                })

            );

        } catch (error) {

            console.warn("Could not update SVG cache:", error);

        }

    }



    return freshText;

}









export async function preloadInvitation(invitation) {



    // Load all pages concurrently instead of one at a time.

    const pages = await Promise.all(

        invitation.pages.map(async (page, index) => {



            const element = await loadPage(page);



            element.dataset.pageIndex = index;

            element.dataset.pageLabel = page.label;



            return {

                page,

                element

            };

        })

    );



    // Discover editable fields while the templates are loaded.

    const fields = discoverFields(pages);



    return {

        pages,

        fields

    };

}

// --------------------------------------------------

// PRELOAD INVITATION TEMPLATES

// --------------------------------------------------





export async function preloadInvitationTemplates(invitations) {



    const pages = invitations.flatMap(invitation =>

        invitation.pages.map(page => ({

            page,

            url: new URL("../../" + page.file, import.meta.url).href

        }))

    );



    // Avoid loading the same template page more than once.

    const uniquePages = [

        ...new Map(pages.map(item => [item.url, item])).values()

    ];



    await Promise.all(

        uniquePages.map(async ({ page, url }) => {



            try {

                // 1. Retrieve and cache the SVG source.

                const source = await getTemplateSource(url, page);



                // 2. Preload fonts used by SVG templates.

                if (page.type === "svg") {



                    const doc = new DOMParser().parseFromString(

                        source,

                        "image/svg+xml"

                    );



                    if (doc.querySelector("parsererror")) {

                        throw new Error(`Invalid SVG: ${page.file}`);

                    }



                    await loadSvgFonts(doc.documentElement, url);

                }



            } catch (error) {

                console.warn(

                    `Could not preload template or fonts for ${page.file}:`,

                    error

                );

            }

        })

    );



    console.log(

        `Preloaded ${uniquePages.length} invitation pages and their fonts.`

    );

}

// Moves each <line data-follow="field_id"> so it starts right after that field's text.

// LTR text: the line runs to the right of it. RTL text: to the left.

// Optional: data-follow-gap (default 0). Length and height come from the template's own line.

function updateFollowLines(root) {

    root.querySelectorAll("line[data-follow]").forEach(line => {

        const svg = line.ownerSVGElement;

        const target = svg?.querySelector(`[data-field="${CSS.escape(line.dataset.follow)}"]`);

        const text = target?.closest("text");

        if (!text) return;



        // Remember the template's original length and height above the baseline, once.

        const x1 = parseFloat(line.getAttribute("x1")), x2 = parseFloat(line.getAttribute("x2"));

        const y1 = parseFloat(line.getAttribute("y1"));

        if (!line.hasAttribute("data-follow-length")) line.dataset.followLength = Math.abs(x2 - x1);

        if (!line.hasAttribute("data-follow-dy")) line.dataset.followDy = y1 - parseFloat(text.getAttribute("y"));



        // Hide the line when its text is empty or the line was removed.

        if (target.closest("[data-line-removed]") || !target.textContent.trim()) {

            line.setAttribute("display", "none");

            return;

        }

        line.removeAttribute("display");



        let box;

        try { box = target.getBBox(); } catch { return; }

        if (!box.width) return; // not rendered yet



        const gap = parseFloat(line.dataset.followGap || "0");

        const length = parseFloat(line.dataset.followLength);

        const y = parseFloat(text.getAttribute("y")) + parseFloat(line.dataset.followDy);

        const rtl = getComputedStyle(text).direction === "rtl";

        const start = rtl ? box.x - gap : box.x + box.width + gap;

        const end = rtl ? start - length : start + length;



        // Follows any reflow move or scale applied to the text.

        const a = line.getCTM(), b = target.getCTM();

        const m = a && b ? a.inverse().multiply(b) : new DOMMatrix();

        const p1 = new DOMPoint(start, y).matrixTransform(m);

        const p2 = new DOMPoint(end, y).matrixTransform(m);



        line.setAttribute("x1", p1.x);

        line.setAttribute("y1", p1.y);

        line.setAttribute("x2", p2.x);

        line.setAttribute("y2", p2.y);

    });

}

// Apple WebKit (every browser on iPad/iPhone, plus Safari on Mac) draws

// right-to-left SVG text backwards when it has letter-spacing.

// On those browsers only, drop the spacing from RTL text so it reads correctly.

const WEBKIT_RTL_SPACING_BUG = (() => {

    const ua = navigator.userAgent;

    const isIOS = /iPad|iPhone|iPod/.test(ua) ||

        (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1); // iPadOS reports as a Mac

    const isMacSafari = /Safari/.test(ua) && !/Chrome|Chromium|CriOS|Edg|OPR|Firefox|FxiOS/.test(ua);

    return isIOS || isMacSafari;

})();



function dropRtlLetterSpacing(root) {

    if (!WEBKIT_RTL_SPACING_BUG) return;

    root.querySelectorAll("text, tspan, textPath").forEach(el => {

        const cs = getComputedStyle(el);

        if (cs.direction !== "rtl") return;

        if (!parseFloat(cs.letterSpacing)) return; // "normal" or 0

        el.style.letterSpacing = "0px";

    });

}



// Lighter / bolder than the font itself: data-weight-adjust="-3…3" on a line (set from its
// style, field-discovery.js). Bolder = an outline in the text's own colour, which thickens every
// stroke; lighter = an outline in the paper's colour, which trims the letters' edges. Both stay
// vector, so they print sharp. Width per step, in em (scales with each line's size):
const WEIGHT_STEP = { bolder: 0.014, lighter: 0.006 };

function applyWeightAdjust(root) {
    root.querySelectorAll("[data-weight-applied]").forEach((n) => {
        if (!n.hasAttribute("data-weight-adjust")) clearWeight(n);
    });
    root.querySelectorAll("[data-weight-adjust]").forEach((n) => {
        const level = Math.max(-3, Math.min(3, Math.round(Number(n.getAttribute("data-weight-adjust")) || 0)));
        if (!level || n.closest("[data-line-removed]")) { clearWeight(n); return; }
        clearWeight(n);   // read the text's own colour, not our outline's
        const color = level > 0 ? getComputedStyle(n).fill : paperColor(n.ownerSVGElement);
        n.style.stroke = color && color !== "none" ? color : (level > 0 ? "#000000" : "#ffffff");
        n.style.strokeWidth = `${Math.abs(level) * (level > 0 ? WEIGHT_STEP.bolder : WEIGHT_STEP.lighter)}em`;
        n.style.strokeLinejoin = "round";
        n.style.paintOrder = "normal";   // outline over the letters
        n.setAttribute("data-weight-applied", "1");
    });
}

function clearWeight(n) {
    ["stroke", "stroke-width", "stroke-linejoin", "paint-order"].forEach((p) => n.style.removeProperty(p));
    n.removeAttribute("data-weight-applied");
}

// The page's background colour: a rectangle covering the whole page, else white.
function paperColor(svg) {
    if (!svg) return "#ffffff";
    const vb = svg.viewBox?.baseVal;
    for (const r of svg.querySelectorAll(":scope > rect, :scope > g > rect")) {
        const w = parseFloat(r.getAttribute("width")), h = parseFloat(r.getAttribute("height"));
        const full = vb && vb.width ? w >= vb.width * 0.98 && h >= vb.height * 0.98 : /100%/.test(r.getAttribute("width") || "");
        if (!full) continue;
        const fill = getComputedStyle(r).fill;
        return fill && fill !== "none" && !/url\(/.test(fill) ? fill : "#ffffff";
    }
    return "#ffffff";
}

// Shift each <text> so the tspan marked data-center sits on the text's original x.
// (Lines past the printable area are never changed here: the print page lists them, safe-area.js.)

// Call only on elements that are attached to the document and visible.

export function centerAnchoredText(root) {

    clearSafeArea(root);   // undo any fitting left on a copy by an older version: lines show as set

    applyWeightAdjust(root);   // lighter / bolder lines (an outline; doesn't change their size)

    dropRtlLetterSpacing(root);



    root.querySelectorAll("text").forEach(text => {

        if (text.closest("[data-line-removed]")) return;   

        const anchor = text.querySelector("[data-center]");

        if (!anchor) return;

        if (anchor.closest("[data-line-removed]")) return; 



        // Always start from the template's original x.

        if (!text.hasAttribute("data-orig-x")) {

            text.setAttribute("data-orig-x", text.getAttribute("x"));

        }

        const origX = parseFloat(text.getAttribute("data-orig-x"));

        text.setAttribute("x", origX);



        // Find the character range of the anchor tspan within the whole <text>.

        const walker = document.createTreeWalker(text, NodeFilter.SHOW_TEXT);

        let offset = 0, start = -1, end = -1, node;

        while ((node = walker.nextNode())) {

            if (anchor.contains(node)) {

                if (start < 0) start = offset;

                end = offset + node.data.length;

            }

            offset += node.data.length;

        }

        if (start < 0 || end <= start) return;



        try {

            // Union of the visual extents of the name's characters.

            let minX = Infinity, maxX = -Infinity;

            for (let i = start; i < end; i++) {

                const r = text.getExtentOfChar(i);

                if (!r.width) continue;

                minX = Math.min(minX, r.x);

                maxX = Math.max(maxX, r.x + r.width);

            }

            if (!isFinite(minX)) return;   // not rendered yet / hidden



            const center = (minX + maxX) / 2;

            text.setAttribute("x", origX + (origX - center));

        } catch (e) {

            console.warn("Could not center text:", e);

        }

    });

    updateFollowLines(root);

}
