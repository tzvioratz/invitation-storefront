/**
 * event-autofill.js  (shared module)
 *
 * A date picker plus time dropdowns that auto-fill every invitation field tagged
 * with `data-autofill` in the SVG templates.
 *
 * Nothing template-specific lives here. Each template says what a field should
 * contain, e.g.
 *
 *   <text data-field="card2_dateline"
 *         data-autofill="{day-en}, the {date-ordinal-words} of {month-en}">
 *   <text data-field="card2_hebdate"  data-autofill="hdate-label-he">
 *   <text data-field="card2_parsha"   data-autofill="parsha-he">
 *   <text data-field="card2_kabalas"  data-autofill="kabalas-en:upper">
 *
 * TIME DROPDOWNS ARE DISCOVERED FROM THE TEMPLATES.
 * Any token that ends in a time format and isn't a date token is a time:
 *
 *   {<name>-en}        "six thirty"
 *   {<name>-num}       "6:30"
 *   {<name>-num-ampm}  "6:30 PM"
 *   {<name>-he}        "שש וחצי"
 *
 * Every different <name> gets one dropdown, and that one dropdown fills every
 * field (on every page) that uses <name>. So {chuppa-num} on the front and
 * {chuppa-he} on the back are both filled from the single "Chuppa" dropdown.
 * A new time needs no code: use e.g. {mincha-num-ampm} and a "Mincha" dropdown
 * appears. Multi-word names work too: {simchas-torah-en} -> "Simchas Torah".
 * Nicer labels for short names live in TIME_LABELS (or pass `timeLabels`).
 *
 * Values go through your existing setField(name, value), so they end up in the
 * normal wording state -> order JSON -> print page. No backend/print changes.
 *
 * Fields that were auto-filled are hidden in the editor (via setFieldHidden).
 */

export const VERSION = 'styles-v8';
const HEBCAL_URL = 'https://cdn.jsdelivr.net/npm/@hebcal/core@5/+esm'; // pin or vendor if you prefer
let hebcalPromise = null;
export function loadHebcal() {
  return (hebcalPromise ??= import(HEBCAL_URL));
}

/** ZIP used for sunset when the customer doesn't enter one. */
export const DEFAULT_ZIP = '21117';
/** Offline fallback for DEFAULT_ZIP (Owings Mills, MD), used if the ZIP lookup fails. Override with the `location` option. */
export const DEFAULT_LOCATION = { name: 'Owings Mills, MD', lat: 39.4154, lon: -76.7797, elevation: 0, tzid: 'America/New_York' };

const zipCache = new Map();
/**
 * US ZIP -> {name, lat, lon, elevation, tzid} via Hebcal's public API (the same data Hebcal uses for candle lighting).
 * Rejects if the ZIP is unknown or the request fails.
 */
export function lookupZip(zip) {
  if (!zipCache.has(zip)) {
    const p = fetch(`https://www.hebcal.com/shabbat?cfg=json&zip=${encodeURIComponent(zip)}`)
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`))))
      .then((j) => {
        const l = j && j.location;
        if (!l || l.latitude == null || l.longitude == null || !l.tzid) throw new Error('ZIP not found');
        return { name: l.title || l.city || zip, lat: Number(l.latitude), lon: Number(l.longitude), elevation: 0, tzid: l.tzid };
      });
    p.catch(() => zipCache.delete(zip));
    zipCache.set(zip, p);
  }
  return zipCache.get(zip);
}

/** Friendly dropdown labels for short time names. Anything not listed is title-cased from its name. */
export const TIME_LABELS = {
  kabalas: 'Kabalas Ponim',
  chuppa: 'Chuppa',
  simcha: 'Simchas Chosson V’Kalla',
};

/* ───────────── English number words ───────────── */

const ONES = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten',
  'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
const IRREGULAR_ORD = { one: 'first', two: 'second', three: 'third', five: 'fifth', eight: 'eighth', nine: 'ninth', twelve: 'twelfth' };

const below100 = (n) => (n < 20 ? ONES[n] : TENS[Math.floor(n / 10)] + (n % 10 ? '-' + ONES[n % 10] : ''));
const below1000 = (n) => {
  const h = Math.floor(n / 100), r = n % 100;
  return [h ? ONES[h] + ' hundred' : '', r ? below100(r) : ''].filter(Boolean).join(' ');
};
/** 1..9999 -> "two thousand twenty-six" */
export function numberWords(n) {
  const t = Math.floor(n / 1000), r = n % 1000;
  return [t ? ONES[t] + ' thousand' : '', r ? below1000(r) : ''].filter(Boolean).join(' ');
}
/** 1..99 -> "twenty-eighth" */
export function ordinalWords(n) {
  return below100(n).replace(/(\w+)$/, (w) => IRREGULAR_ORD[w] || (w.endsWith('y') ? w.slice(0, -1) + 'ieth' : w + 'th'));
}

/* ───────────── Times ───────────── */

const pad2 = (n) => String(n).padStart(2, '0');
const hour12 = (h) => h % 12 || 12;

/** {h:18,m:30} -> "six thirty" / "six o'clock" / "six oh five" */
export function timeWordsEn({ h, m }) {
  const hw = ONES[hour12(h)];
  if (m === 0) return `${hw} o'clock`;
  return `${hw} ${m < 10 ? 'oh ' + ONES[m] : below100(m)}`;
}
export const timeNum = ({ h, m }) => `${hour12(h)}:${pad2(m)}`;
export const timeNumAmPm = ({ h, m }) => `${timeNum({ h, m })} ${h >= 12 ? 'PM' : 'AM'}`;

const HE_HOURS = ['', 'אחת', 'שתיים', 'שלוש', 'ארבע', 'חמש', 'שש', 'שבע', 'שמונה', 'תשע', 'עשר', 'אחת עשרה', 'שתים עשרה'];
const HE_MIN = { 5: 'חמש', 10: 'עשר', 15: 'רבע', 20: 'עשרים', 25: 'עשרים וחמש', 30: 'חצי' };

/** {h:18,m:30} -> "שש וחצי"; {h:18,m:45} -> "שבע פחות רבע". Minutes must be multiples of 5. */
export function timeWordsHe({ h, m }) {
  const h12 = hour12(h);
  if (m === 0) return HE_HOURS[h12];
  if (m <= 30 && HE_MIN[m]) return `${HE_HOURS[h12]} ו${HE_MIN[m]}`;
  if (m > 30 && HE_MIN[60 - m]) return `${HE_HOURS[(h12 % 12) + 1]} פחות ${HE_MIN[60 - m]}`;
  return timeNum({ h, m }); // odd minute value: fall back to digits
}

/** Minutes since midnight of an instant, as seen in the given IANA time zone. */
function minutesInTz(dt, tzid) {
  const parts = new Intl.DateTimeFormat('en-US', { timeZone: tzid, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(dt);
  const get = (type) => Number(parts.find((p) => p.type === type).value);
  return get('hour') * 60 + get('minute');
}

/* ───────────── Hebrew numerals ───────────── */

const G1 = ['', 'א', 'ב', 'ג', 'ד', 'ה', 'ו', 'ז', 'ח', 'ט'];
const G10 = ['', 'י', 'כ', 'ל', 'מ', 'נ', 'ס', 'ע', 'פ', 'צ'];
const G100 = ['', 'ק', 'ר', 'ש', 'ת'];

/** 28 -> כ״ח, 30 -> ל׳, 786 -> תשפ״ו (pass year % 1000) */
export function gematriya(n) {
  let s = '';
  while (n >= 400) { s += 'ת'; n -= 400; }
  if (n >= 100) { s += G100[Math.floor(n / 100)]; n %= 100; }
  if (n === 15) s += 'טו';
  else if (n === 16) s += 'טז';
  else s += G10[Math.floor(n / 10)] + G1[n % 10];
  return s.length > 1 ? s.slice(0, -1) + '״' + s.slice(-1) : s + '׳';
}

const HE_WEEKDAYS = ['ראשון', 'שני', 'שלישי', 'רביעי', 'חמישי', 'שישי', 'שבת'];

/* ───────────── Token table ───────────── */

const ordinalSuffix = (n) =>
  (n % 100 >= 11 && n % 100 <= 13 ? 'th' : ({ 1: 'st', 2: 'nd', 3: 'rd' }[n % 10] || 'th'));

/** Everything about the secular date that needs no Hebrew calendar (sync). */
export function englishTokens(date) {
  const y = date.getFullYear(), mo = date.getMonth(), d = date.getDate();
  const dayEn = date.toLocaleDateString('en-US', { weekday: 'long' });
  const monthEn = date.toLocaleDateString('en-US', { month: 'long' });
  const ord = ordinalWords(d);
  const yearWords = numberWords(y);
  return {
    'day-en': dayEn,
    'month-en': monthEn,
    'day-num': String(d),
    'day-ordinal': `${d}${ordinalSuffix(d)}`,
    'month-num': String(mo + 1),
    'year': String(y),
    'year-short': pad2(y % 100),
    'date-ordinal-words': ord,
    'year-words': yearWords,
    'date-short': `${monthEn} ${d}, ${y}`,
    'date-en-full': `${dayEn}, the ${ord} of ${monthEn}, ${yearWords}`,
    'day-he': date.getDay() === 6 ? 'שבת קודש' : 'יום ' + HE_WEEKDAYS[date.getDay()],   // includes "יום"
    'dayname-he': date.getDay() === 6 ? 'שבת קודש' : HE_WEEKDAYS[date.getDay()],        // without "יום"
  };
}

/**
 * Date styles the customer can choose from. Each is a template over the tokens above.
 * Add, remove or reorder freely (or pass your own list as `dateStyles` to mountEventPicker).
 * Fields opt in with data-autofill="date-styled" (with weekday) or "date-styled-nodow" (without).
 */
export const DATE_STYLES = [
  { id: 'ordinal',        tpl: '{day-en}, {month-en} {day-ordinal} {year}' },                               // Tuesday, March 26th 2026
  { id: 'the-of',         tpl: '{day-en} the {day-ordinal} of {month-en}, {year}' },                        // Tuesday the 26th of March, 2026
  { id: 'comma-year',     tpl: '{day-en}, {month-en} {day-num}, {year}' },                                  // Tuesday, March 26, 2026
  { id: 'numeric',        tpl: '{day-en}, {month-num}/{day-num}/{year-short}' },                            // Tuesday, 3/26/26
  { id: 'words-full',     tpl: '{day-en} the {date-ordinal-words} of {month-en}, {year-words}' },           // Tuesday the twenty-sixth of March, two thousand twenty-six
  { id: 'month-words',    tpl: '{day-en}, {month-en} {date-ordinal-words}, {year-words}' },                 // Tuesday, March twenty-sixth, two thousand twenty-six
  { id: 'words-no-year',  tpl: '{day-en}, the {date-ordinal-words} of {month-en}' },                        // Tuesday, the twenty-sixth of March
  { id: 'short-no-year',  tpl: '{day-en}, {month-en} {day-ordinal}' },                                      // Tuesday, March 26th
];

/** Render a style template; withDay:false drops the leading weekday ("The 26th of March, 2026"). */
export function renderDateStyle(tpl, tokens, { withDay = true } = {}) {
  const t = withDay ? tpl : tpl.replace(/^\{day-en\}(?:,\s*|\s+)/, '');
  const out = renderTemplate(t, tokens);
  return out && !withDay ? out.charAt(0).toUpperCase() + out.slice(1) : out;
}

/** "six thirty", "6:30", "6:30 PM", "שש וחצי" for every picked time. */
export function timeTokens(times = {}) {
  const out = {};
  for (const [key, t] of Object.entries(times)) {
    if (!t) continue;
    out[`${key}-en`] = timeWordsEn(t);
    out[`${key}-num`] = timeNum(t);
    out[`${key}-num-ampm`] = timeNumAmPm(t);
    out[`${key}-he`] = timeWordsHe(t);
  }
  return out;
}

/**
 * @param {{date: Date, times?: Object<string,{h,m}|null>, sunsetKey?: string|null,
 *          nightfallHour?: number|null, dateStyleTpl?: string|null, location?: object}} input
 *
 * times:     { chuppa: {h:18,m:30}, kabalas: {h:17,m:30}, mincha: null, ... } (any names)
 * sunsetKey: which time decides the Hebrew date (null = no time involved: always the day itself).
 *
 * Sunset rule: if that time is at/after sunset (calculated for `location`), the Hebrew day of month
 * (every h* token) moves to the NEXT Hebrew day, and `hdate-label-he` puts "אור ל" in front of it
 * ("יום שלישי אור לכ״ח סיון תשפ״ו"). The weekday itself always stays the picked day, except
 * Saturday after sunset, which reads "מוצאי שבת קודש כ״ח סיון תשפ״ו".
 * `nightfallHour` (24h) is only a fallback if sunset can't be calculated.
 *
 * @returns {Promise<{tokens: Object<string,string>, hebrewOk: boolean}>}
 */
export async function computeTokens({
  date, times = {}, sunsetKey = 'chuppa',
  nightfallHour = null, dateStyleTpl = null, location = DEFAULT_LOCATION,
}) {
  const tokens = englishTokens(date);
  const y = date.getFullYear(), mo = date.getMonth(), d = date.getDate();
  const styleTpl = dateStyleTpl || DATE_STYLES[0].tpl;
  tokens['date-styled'] = renderDateStyle(styleTpl, tokens) ?? '';
  tokens['date-styled-nodow'] = renderDateStyle(styleTpl, tokens, { withDay: false }) ?? '';

   // Times (whatever names the templates use)
  Object.assign(tokens, timeTokens(times));

    // The Shabbos before the picked day (for an aufruf). If the picked day is Shabbos, the one a week earlier.
  const aufrufDate = new Date(y, mo, d - (((date.getDay() + 1) % 7) || 7));
  tokens['aufruf-date-short'] = englishTokens(aufrufDate)['date-short'];   // "June 20, 2026"
  
  // Hebrew calendar + parsha (needs Hebcal; English tokens above still work if it fails)
  let hebrewOk = true;
  try {
    const { HDate, Sedra, Locale, GeoLocation, Zmanim } = await loadHebcal();

    // Is the deciding time at/after sunset? (null = unknown: that time isn't picked yet)
    const anchor = sunsetKey ? times[sunsetKey] : null;
    let afterSunset = sunsetKey ? null : false;
    if (anchor) {
      try {
        const gloc = new GeoLocation(location.name ?? null, location.lat, location.lon, location.elevation ?? 0, location.tzid);
        const sunset = new Zmanim(gloc, new Date(y, mo, d), false).sunset();
        if (sunset && !Number.isNaN(sunset.getTime())) {
          afterSunset = anchor.h * 60 + anchor.m >= minutesInTz(sunset, location.tzid);
        }
      } catch (err) {
        console.warn('Sunset calculation failed:', err);
      }
      if (afterSunset == null && nightfallHour != null) afterSunset = anchor.h >= nightfallHour;
    }
    const roll = afterSunset === true;

    const mk = (dt, p) => {
      const h = new HDate(dt);
      const hy = h.getFullYear();
      const name = h.getMonthName();
      const monthHe = Locale.gettext(name, 'he-x-NoNikud');
      const monthEnH = Locale.gettext(name, 'ashkenazi');
      const ord = ordinalWords(h.getDate());
      const dayHe = gematriya(h.getDate()), yearHe = gematriya(hy % 1000);
      return {
        [`${p}day-he`]: dayHe,
        [`${p}month-he`]: monthHe,
        [`${p}year-he`]: yearHe,
        [`${p}date-he`]: `${dayHe} ${monthHe} ${yearHe}`,
        [`${p}day-num`]: String(h.getDate()),
        [`${p}month-en`]: monthEnH,
        [`${p}year-num`]: String(hy),
        [`${p}day-ordinal-words`]: ord,
        [`${p}year-words`]: numberWords(hy),
        [`${p}date-en`]: `the ${ord} of ${monthEnH}, ${numberWords(hy)}`,
      };
    };
    // h*  = Hebrew date of the picked day (next day if the deciding time is after sunset)
    // nh* = "night of" date: the Hebrew day that begins that evening (for "אור ל…" / "evening of …")
    Object.assign(tokens, mk(new Date(y, mo, d + (roll ? 1 : 0)), 'h'), mk(new Date(y, mo, d + 1), 'nh'));

    // The weekday never moves: "יום שלישי" / "שבת קודש". Only the Hebrew day of month rolls after sunset,
    // and then "אור ל" is attached to it:
    //   before sunset: יום שלישי כ״ז סיון תשפ״ו      after sunset: יום שלישי אור לכ״ח סיון תשפ״ו
    // Saturday after sunset is Motzei Shabbos instead:  מוצאי שבת קודש כ״ח סיון תשפ״ו
    // hdate-label-he waits for the deciding time, since it depends on sunset.
    const motzei = roll && date.getDay() === 6;
    tokens['hday-label-he'] = motzei ? 'מוצאי שבת קודש' : tokens['day-he'];
    if (afterSunset != null) {
  tokens['hdate-label-he'] = motzei
    ? `מוצאי שבת קודש ${tokens['hdate-he']}`
    : `${tokens['day-he']} ${roll ? 'אור ל' : ''}${tokens['hdate-he']}`;
  // Date only, no weekday (for templates that put the weekday in a separate field):
  //   before sunset: כ״ז אדר תשפ״ד      after sunset: אור לכ״ח אדר תשפ״ד
  tokens['hdate-or-he'] = motzei
    ? tokens['hdate-he']
    : `${roll ? 'אור ל' : ''}${tokens['hdate-he']}`;
}

    const hdDay = new HDate(new Date(y, mo, d)); // parsha = the Shabbos on/after the picked day itself

    try {
      const sedra = new Sedra(hdDay.getFullYear(), false); // false = Diaspora
      if (!sedra.lookup(hdDay).chag) {        // skip when that Shabbos is a Yom Tov reading
        const en = sedra.getString(hdDay, 'ashkenazi');       // "Parshas Matos-Masei"
        const he = sedra.getString(hdDay, 'he-x-NoNikud');    // "פרשת מטות־מסעי"
        const strip = (s) => (/\s/.test(s) ? s.replace(/^\S+\s+/, '') : s);
        Object.assign(tokens, {
          'parsha-en': en, 'parsha-name-en': strip(en),
          'parsha-he': he, 'parsha-name-he': strip(he),
        });
      }
    } catch { /* no parsha for this date; those fields are left alone */ }
        // Aufruf: the Hebrew date and parsha of the Shabbos before the picked day.
    tokens['aufruf-hdate-he'] = mk(aufrufDate, 'a')['adate-he'];   // "כ״ג סיון תשפ״ו"
    try {
      const hdA = new HDate(aufrufDate);
      const sedraA = new Sedra(hdA.getFullYear(), false);
      if (!sedraA.lookup(hdA).chag) {
        const en = sedraA.getString(hdA, 'ashkenazi');
        const he = sedraA.getString(hdA, 'he-x-NoNikud');
        const strip = (s) => (/\s/.test(s) ? s.replace(/^\S+\s+/, '') : s);
        Object.assign(tokens, {
          'aufruf-parsha-en': en, 'aufruf-parsha-name-en': strip(en),
          'aufruf-parsha-he': he, 'aufruf-parsha-name-he': strip(he),
        });
      }
    } catch { /* Yom Tov that week: the aufruf parsha is left alone */ }
  } catch (err) {
    console.warn('Hebrew calendar failed to load:', err);
    hebrewOk = false;
  }
  return { tokens, hebrewOk };
}

/* ───────────── Template rendering ───────────── */

const applyCase = (s, mod) =>
  mod === 'upper' ? s.toUpperCase()
    : mod === 'lower' ? s.toLowerCase()
      : mod === 'title' ? s.replace(/(^|[\s-])(\p{L})/gu, (_, a, b) => a + b.toUpperCase())
        : s;

/**
 * "kabalas-en:upper"  or  "{day-en}, the {date-ordinal-words:title} of {month-en}"
 * Returns null if any token has no value yet (e.g. time not chosen) so the field is left alone.
 */
export function renderTemplate(tpl, tokens) {
  return renderTemplateDetailed(tpl, tokens).value;
}

/** Same as renderTemplate, but also says which tokens had no value. */
export function renderTemplateDetailed(tpl, tokens) {
  const src = tpl.includes('{') ? tpl : `{${tpl.trim()}}`;
  const missing = [];
  const out = src.replace(/\{([\w.-]+)(?::(upper|lower|title))?\}/g, (_, name, mod) => {
    const v = tokens[name];
    if (v == null || v === '') { missing.push(name); return ''; }
    return applyCase(v, mod);
  });
  return { value: missing.length ? null : out, missing };
}

/** Every token that isn't a time. Anything else ending in -en/-num/-num-ampm/-he is a time. */
const DATE_TOKENS = new Set([
  'day-en', 'month-en', 'day-num', 'day-ordinal', 'month-num', 'year', 'year-short', 'date-ordinal-words',
  'year-words', 'date-short', 'date-en-full', 'day-he', 'dayname-he', 'date-styled', 'date-styled-nodow',
  ...['h', 'nh'].flatMap((p) =>
    ['day-he', 'month-he', 'year-he', 'date-he', 'day-num', 'month-en', 'year-num', 'day-ordinal-words', 'year-words', 'date-en']
      .map((x) => p + x)),
  'hday-label-he', 'hdate-label-he', 'hdate-or-he',
  'parsha-en', 'parsha-name-en', 'parsha-he', 'parsha-name-he',
    'aufruf-date-short', 'aufruf-hdate-he',
  'aufruf-parsha-en', 'aufruf-parsha-name-en', 'aufruf-parsha-he', 'aufruf-parsha-name-he',
]);

/** Tokens that depend on the Hebrew date (and so on sunset). */
const isHebrewDateToken = (name) => DATE_TOKENS.has(name) && /^n?h/.test(name);

/** "chuppa-num-ampm" -> "chuppa", "simchas-torah-en" -> "simchas-torah", "day-en" -> null */
export function timeKeyOf(name) {
    if (name.includes('.')) return null; // "aliyah.hdate-he" is a date token for a second date
  if (DATE_TOKENS.has(name)) return null;
  const m = /^(.+?)-(num-ampm|num|en|he)$/.exec(name);
  return m ? m[1] : null;
}

/** Token names used by a data-autofill value (both "{a} {b}" and bare "a:upper" forms). */
export function tokensOf(tpl) {
  const src = String(tpl || '');
  const s = src.includes('{') ? src : `{${src.trim()}}`;
  return [...s.matchAll(/\{([\w.-]+)(?::(?:upper|lower|title))?\}/g)].map((m) => m[1]);
}

const humanize = (key) => key.replace(/[-_]+/g, ' ').replace(/\b[a-z]/g, (c) => c.toUpperCase());

/* ───────────── Splitting a long line ───────────── */

/**
 * Split text at a space into two lines that each fit `max` if possible.
 * Prefers breaking after a comma, then the most even split.
 */
export function splitText(text, max) {
  const s = String(text).trim();
  let best = null;
  for (let i = 1; i < s.length - 1; i++) {
    if (s[i] !== ' ') continue;
    const a = s.slice(0, i).trimEnd(), b = s.slice(i + 1).trimStart();
    if (!a || !b) continue;
    const over = Math.max(0, a.length - max) + Math.max(0, b.length - max);
    const score = over * 10 + Math.abs(a.length - b.length) - (/[,;:]$/.test(a) ? 12 : 0);
    if (!best || score < best.score) best = { a, b, score };
  }
  return best ? [best.a, best.b] : [s, ''];
}

/* ───────────── Picker UI ───────────── */

function timeOptions({ start = '12:00', end = '23:45', step = 15 } = {}) {
  const [sh, sm] = start.split(':').map(Number);
  const [eh, em] = end.split(':').map(Number);
  const out = [];
  for (let t = sh * 60 + sm; t <= eh * 60 + em; t += step) out.push({ h: Math.floor(t / 60), m: t % 60 });
  return out;
}
const parseTime = (v) => (v ? { h: +v.split(':')[0], m: +v.split(':')[1] } : null);

function injectStyles() {
  if (document.getElementById('event-picker-styles')) return;
  const s = document.createElement('style');
  s.id = 'event-picker-styles';
  s.textContent = `
    .event-picker{display:grid;gap:.6rem;padding:1rem;margin:0 0 1rem;border:1px solid var(--border,#ddd);border-radius:10px;background:var(--surface,#fff)}
    .event-picker h3{margin:0;font-size:1rem}
    .event-picker .ep-hint,.event-picker .ep-status{margin:0;font-size:.85rem;opacity:.75}
    .event-picker label{display:grid;gap:.25rem;font-size:.9rem}
    .event-picker input,.event-picker select{font:inherit;padding:.5rem;border:1px solid var(--border,#ccc);border-radius:6px;background:#fff}
    .event-picker .ep-row{display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:.6rem}
    .event-picker .ep-loc summary{list-style:none;cursor:pointer;font-size:.85rem;opacity:.8;display:flex;align-items:center;gap:.35rem;user-select:none}
    .event-picker .ep-loc summary::-webkit-details-marker{display:none}
    .event-picker .ep-loc summary::after{content:"▾";transition:transform .15s}
    .event-picker .ep-loc[open] summary::after{transform:rotate(180deg)}
    .event-picker .ep-loc-body{display:grid;gap:.35rem;margin-top:.5rem}
    .event-picker .ep-loc-note{margin:0;font-size:.8rem;opacity:.7}
    .event-picker .ep-overflow{display:grid;gap:.5rem}
    .event-picker .ep-overflow-row{display:grid;gap:.4rem;padding:.6rem;border:1px solid #e0b25a;background:#fff8e8;border-radius:8px}
    .event-picker .ep-overflow-row p{margin:0;font-size:.85rem}
    .event-picker .ep-overflow-actions{display:flex;flex-wrap:wrap;gap:.4rem}
    .event-picker .ep-overflow-actions button{font:inherit;font-size:.85rem;padding:.35rem .7rem;border:1px solid var(--border,#bbb);border-radius:6px;background:#fff;cursor:pointer}
    .event-picker[hidden],.event-picker [hidden]{display:none!important}`;
  document.head.append(s);
}

/**
 * @param {object} opts
 * @param {HTMLElement} opts.container   where the panel is inserted
 * @param {() => Array<{id:string, template:string, label?:string, maxLength?:number}>} [opts.getTargets]
 *        ALL autofill fields on ALL pages, excluding removed and extra (cloned) lines.
 *        [[id, template], ...] tuples are accepted too.
 * @param {HTMLElement} [opts.previewRoot] fallback if no getTargets: scans it for [data-field][data-autofill]
 * @param {(name:string, value:string)=>void} opts.setField  store ONE value (wording + its input box)
 * @param {(name:string, hidden:boolean)=>void} [opts.setFieldHidden] hide/show a field's input in the editor.
 * @param {() => void} [opts.onApplied] called once after a batch of setField calls (redraw here)
 * @param {object} [opts.actions] optional editor hooks for lines that exceed maxLength:
 *   canSplit(id)->bool, split(id, first, second)->Promise<extraLineId>, unsplit(id, extraLineId)->Promise,
 *   canShrink(id)->bool, shrink(id, value)->bool|void (false = couldn't fully fit), unshrink(id)->void
 * @param {Array} [opts.dateStyles]  defaults to DATE_STYLES
 * @param {object} [opts.timeRanges] per time name: { chuppa: {start:'16:00', end:'23:00', step:15}, ... }
 *        (default 12:00–23:45 every 15 min; step in multiples of 5)
 * @param {object} [opts.timeLabels] per time name: { mincha: 'Mincha', ... } (adds to TIME_LABELS)
 * @param {string} [opts.sunsetKey]  which time decides the Hebrew date. Default 'chuppa';
 *        if a template has no chuppa time, its first time is used.
 * @param {object} [opts.kabalasRange] / chuppaRange / simchaRange  older names, still accepted
 * @param {string} [opts.defaultZip]  ZIP used for sunset when the box is blank; defaults to DEFAULT_ZIP
 * @param {object} [opts.location]  {name, lat, lon, elevation?, tzid} offline fallback if the ZIP lookup fails
 * @param {number|null} [opts.nightfallHour] fallback only, used if sunset can't be calculated (e.g. 20)
 */
export function mountEventPicker({
  container, getTargets, previewRoot, setField, setFieldHidden, onApplied, actions = {},
  dateStyles = DATE_STYLES, timeRanges = {}, timeLabels = {}, sunsetKey = 'chuppa',
  kabalasRange, chuppaRange, simchaRange,
  location = DEFAULT_LOCATION, defaultZip = DEFAULT_ZIP, nightfallHour = null,
}) {
  injectStyles();
  console.info(`event-autofill ${VERSION} loaded`);

  const ranges = { kabalas: kabalasRange, chuppa: chuppaRange, simcha: simchaRange, ...timeRanges };
  const labels = { ...TIME_LABELS, ...timeLabels };
  const labelOf = (key) => labels[key] || humanize(key);

  const el = document.createElement('section');
  el.className = 'event-picker';
  el.hidden = true;

  const timeOpts = (range) =>
    '<option value="">— not set —</option>' +
    timeOptions(range).map((t) => `<option value="${t.h}:${t.m}">${timeNumAmPm(t)}</option>`).join('');

  el.innerHTML = `
    <h3>Date &amp; times</h3>
    <p class="ep-hint">Pick your date and times and we’ll fill in the matching lines for you.</p>
    <label>Date <input type="date" class="ep-date" name="ep-date"></label>
    <label class="ep-style-wrap" hidden>Date style <select class="ep-style" name="ep-style"></select></label>
    <div class="ep-dates" hidden></div>
    <div class="ep-row" hidden></div>
    <details class="ep-loc" hidden>
      <summary>Event location (used for sunset)</summary>
      <div class="ep-loc-body">
        <label>ZIP code <input type="text" class="ep-zip" name="ep-zip" inputmode="numeric" maxlength="5" autocomplete="postal-code" placeholder="${defaultZip}"></label>
        <p class="ep-loc-note">Sunset decides whether the Hebrew date reads “אור ל…” or “יום…”. Leave blank to use ${defaultZip}.</p>
      </div>
    </details>
    <p class="ep-status" aria-live="polite"></p>
    <div class="ep-overflow"></div>`;
  container.append(el);

  const $ = (sel) => el.querySelector(sel);
  const zipIn = $('.ep-zip'), locWrap = $('.ep-loc'), locNote = $('.ep-loc-note'), dateIn = $('.ep-date');
  const styleSel = $('.ep-style'), styleWrap = $('.ep-style-wrap'), timeRow = $('.ep-row');
  const status = $('.ep-status'), overflowBox = $('.ep-overflow');
  const now = new Date();
  dateIn.min = `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())}`;

  // Style dropdown: each option shows the customer's own date in that style.
  dateStyles.forEach((st) => {
    const o = document.createElement('option');
    o.value = st.id;
    styleSel.append(o);
  });
  const pickedDate = () => {
    if (!dateIn.value) return new Date();
    const [y, m, d] = dateIn.value.split('-').map(Number);
    return new Date(y, m - 1, d);
  };
  function updateStyleLabels() {
    const tk = englishTokens(pickedDate());
    dateStyles.forEach((st, i) => {
      styleSel.options[i].textContent = renderDateStyle(st.tpl, tk) ?? st.id;
    });
  }
  updateStyleLabels();

  // ----- Time dropdowns, one per time name the templates use -----
  const slots = new Map();   // time name -> <select>
  let anchorKey = null;      // the time that decides sunset (null = none needed)
    const rememberedTimes = new Map();   // picks kept even while their dropdown is hidden
  const rememberedDates = new Map();

  function buildSlots(keys) {
    const current = [...slots.keys()];
    if (keys.length === current.length && keys.every((k, i) => k === current[i])) return;

    slots.forEach((s, k) => rememberedTimes.set(k, s.value));   // keep picks across rebuilds
    slots.clear();
    timeRow.replaceChildren();

    keys.forEach((key) => {
      const label = document.createElement('label');
      const sel = document.createElement('select');
      sel.className = 'ep-time';
      sel.name = `ep-time-${key}`;   // stable name, so drafts restore the right dropdown
      sel.dataset.timeKey = key;
      sel.innerHTML = timeOpts(ranges[key]);
      if (rememberedTimes.has(key)) sel.value = rememberedTimes.get(key);
      sel.addEventListener('change', apply);
      label.append(`${labelOf(key)} `, sel);
      timeRow.append(label);
      slots.set(key, sel);
    });
    timeRow.hidden = keys.length === 0;
  }
  
    // ----- Extra dates, one per "name." prefix the templates use (e.g. {aliyah.hdate-he}) -----
  const extraDates = new Map();   // date name -> <input type=date>
  const datesRow = $('.ep-dates');
  const dateLabelOf = (name) => labels[name] || `${humanize(name)} date`;
  const parseISO = (v) => { const [y, m, d] = v.split('-').map(Number); return new Date(y, m - 1, d); };

  function buildDates(names) {
    const current = [...extraDates.keys()];
    if (names.length === current.length && names.every((n, i) => n === current[i])) return;

    extraDates.forEach((input, n) => rememberedDates.set(n, input.value));
    extraDates.clear();
    datesRow.replaceChildren();

    names.forEach((name) => {
      const label = document.createElement('label');
      const input = document.createElement('input');
      input.type = 'date';
      input.className = 'ep-date-extra';
      input.name = `ep-date-${name}`;   // stable name, so drafts restore it
      input.min = dateIn.min;
      if (rememberedDates.has(name)) input.value = rememberedDates.get(name);
      input.addEventListener('change', apply);
      label.append(`${dateLabelOf(name)} `, input);
      datesRow.append(label);
      extraDates.set(name, input);
    });
    datesRow.hidden = names.length === 0;
  }

  const normalize = (t) => (Array.isArray(t) ? { id: t[0], template: t[1] } : t);
  let targets = [];
  function refresh() {
    if (getTargets) {
      targets = getTargets().map(normalize);
    } else {
      const seen = new Map();
      previewRoot.querySelectorAll('[data-field][data-autofill]').forEach((n) => {
        const name = n.getAttribute('data-field');
        if (!seen.has(name)) seen.set(name, n.getAttribute('data-autofill'));
      });
      targets = [...seen].map(normalize);
    }

    // Which times, which extra dates, and do any lines need the (main) Hebrew date?
    const keys = [];
    const dateNames = [];
    let hebrewDate = false;
    targets.forEach((t) => tokensOf(t.template).forEach((name) => {
      if (name.includes('.')) {
        const p = name.split('.')[0];
        if (!dateNames.includes(p)) dateNames.push(p);
        return;
      }
      const k = timeKeyOf(name);
      if (k && !keys.includes(k)) keys.push(k);
      if (isHebrewDateToken(name)) hebrewDate = true;
    }));
    buildSlots(keys);
    buildDates(dateNames);

    anchorKey = hebrewDate ? (keys.includes(sunsetKey) ? sunsetKey : (keys[0] ?? null)) : null;
    locWrap.hidden = !anchorKey;   // ZIP only matters when a time decides the Hebrew date

    el.hidden = targets.length === 0; // templates with no tagged fields don't show the panel
    styleWrap.hidden = !targets.some((t) => /date-styled/.test(t.template)); // only if a field uses it
  }

  const waitingFor = (name) => {
    if (name.includes('.')) {
      const p = name.split('.')[0];
      return extraDates.get(p)?.value ? null : `the ${dateLabelOf(p)}`;
    }
    if (!dateIn.value && DATE_TOKENS.has(name)) return 'the date';
    const k = timeKeyOf(name);
    if (k) return `a ${labelOf(k)} time`;
    if ((name === 'hdate-label-he' || name === 'hdate-or-he') && anchorKey) return `a ${labelOf(anchorKey)} time`;
    return null;
  };

  // Which fields we've hidden, so we can show them again when the date is cleared.
  const hiddenIds = new Set();
  function hideField(id, on) {
    if (!setFieldHidden) return;
    setFieldHidden(id, on); // always call: the editor may have re-rendered its panel since last time
    if (on) hiddenIds.add(id); else hiddenIds.delete(id);
  }

  const splits = new Map(); // fieldId -> { extraId, original }
  const shrunk = new Set(); // fieldIds whose font we shrank

  function showOverflow({ t, value, max }) {
    const row = document.createElement('div');
    row.className = 'ep-overflow-row';
    const msg = document.createElement('p');
    msg.textContent = `“${t.label || t.id}” is ${value.length} characters, but this line fits about ${max}. How should we handle it?`;
    const btns = document.createElement('div');
    btns.className = 'ep-overflow-actions';
    const mk = (text, fn) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = text;
      b.addEventListener('click', fn);
      btns.append(b);
      return b;
    };

    if (actions.split && (actions.canSplit ? actions.canSplit(t.id) : true) && /\s/.test(value.trim())) {
      mk('Split onto 2 lines', async () => {
        const [first, second] = splitText(value, max);
        const extraId = await actions.split(t.id, first, second);
        splits.set(t.id, { extraId, original: value });
        hideField(extraId, true); // the second half is autofilled too
        const still = Math.max(first.length, second.length) > max;
        msg.textContent = 'Split onto two lines.' + (still ? ' One line is still long; try shrinking it or a shorter date style.' : '');
        btns.replaceChildren();
        mk('Undo', async () => {
          await actions.unsplit(t.id, extraId);
          splits.delete(t.id);
          hideField(extraId, false);
          setField(t.id, value);
          onApplied?.();
          row.remove();
        });
      });
    }
    if (actions.shrink && (actions.canShrink ? actions.canShrink(t.id) : true)) {
      mk('Shrink text', () => {
        const fits = actions.shrink(t.id, value);
        shrunk.add(t.id);
        msg.textContent = fits === false
          ? 'Shrunk as far as still looks good, so it may be tight. You can also split it or pick a shorter date style.'
          : 'Text shrunk to fit.';
        btns.replaceChildren();
        if (actions.unshrink) mk('Undo', () => { actions.unshrink(t.id); shrunk.delete(t.id); row.remove(); });
      });
    }
    mk('Keep as is', () => row.remove());

    row.append(msg, btns);
    overflowBox.append(row);
  }

  let run = 0;
  async function apply() {
    const mine = ++run;
    refresh(); // pick up added/removed lines (and times, and extra dates) since the last change
    updateStyleLabels();

    // Nothing to fill until at least one date (main or extra) is picked.
    const hasDate = !!dateIn.value || [...extraDates.values()].some((i) => i.value);
    if (!hasDate) {
      status.textContent = '';
      overflowBox.replaceChildren();
      [...hiddenIds].forEach((id) => hideField(id, false)); // nothing is autofilled any more
      return;
    }

    const style = dateStyles.find((st) => st.id === styleSel.value) || dateStyles[0];
    const times = Object.fromEntries([...slots].map(([k, sel]) => [k, parseTime(sel.value)]));

    // Sunset location: the customer's ZIP, else the default ZIP.
    // Only looked up when the main date and its deciding time are both picked.
    let loc = location;
    let locWarn = '';
    const anchorTime = dateIn.value && anchorKey ? times[anchorKey] : null;
    if (anchorTime) {
      const zip = zipIn.value.trim() || defaultZip;
      if (!/^\d{5}$/.test(zip)) {
        locWarn = ` “${zip}” isn’t a 5-digit ZIP code, so sunset used ${location.name}.`;
      } else {
        try {
          loc = await lookupZip(zip);
          locNote.textContent = `Sunset calculated for ${loc.name}.`;
        } catch (err) {
          console.warn('ZIP lookup failed:', err);
          locWarn = ` Couldn’t look up ZIP ${zip}, so sunset used ${location.name}.`;
        }
      }
      if (mine !== run) return;
    }

    // Main date (with times and sunset), then each extra date under its own prefix.
    let tokens = timeTokens(times);
    let hebrewOk = true;
    if (dateIn.value) {
      const r = await computeTokens({
        date: pickedDate(),
        times,
        sunsetKey: anchorKey,
        nightfallHour,
        dateStyleTpl: style.tpl,
        location: loc,
      });
      tokens = r.tokens;
      hebrewOk = r.hebrewOk;
    }
    for (const [name, input] of extraDates) {
      if (!input.value) continue;
      const r = await computeTokens({
        date: parseISO(input.value),
        times: {},
        sunsetKey: null,          // extra dates never add "אור ל"
        dateStyleTpl: style.tpl,
        location: loc,
      });
      for (const [k, v] of Object.entries(r.tokens)) tokens[`${name}.${k}`] = v;
      if (!r.hebrewOk) hebrewOk = false;
    }
    if (mine !== run) return; // a newer change superseded this one

    overflowBox.replaceChildren();
    const overflows = [];
    const skipped = [];
    let filled = 0;
    for (const t of targets) {
      const { value, missing } = renderTemplateDetailed(t.template, tokens);
      if (value == null) { // not filled (yet): keep it editable
        skipped.push({ t, missing });
        hideField(t.id, false);
        continue;
      }
      if (shrunk.has(t.id)) { // a previous shrink no longer applies to the new text
        actions.unshrink?.(t.id);
        shrunk.delete(t.id);
      }
      if (splits.has(t.id)) { // a previous split is now obsolete
        const { extraId } = splits.get(t.id);
        await actions.unsplit?.(t.id, extraId);
        splits.delete(t.id);
        hiddenIds.delete(extraId);
        if (mine !== run) return;
      }
      setField(t.id, value);
      hideField(t.id, true);
      filled++;
      const max = Number(t.maxLength);
      if (Number.isFinite(max) && max > 0 && value.length > max) overflows.push({ t, value, max });
    }
    if (filled || skipped.length) onApplied?.();

    // Why were some lines skipped? Usually: a date or time hasn't been picked yet.
    const waits = new Set();
    let unknown = false;
    let noParsha = false;
    for (const { t, missing } of skipped) {
      for (const name of missing) {
        const base = name.split('.').pop(); // "aliyah.parsha-name-he" -> "parsha-name-he"
        const w = waitingFor(name);
        if (w) waits.add(w);
        else if (/(^|-)parsha-/.test(base)) { if (hebrewOk) noParsha = true; }
        else if (!DATE_TOKENS.has(base)) {
          unknown = true;
          console.warn(`event-autofill: field "${t.id}" uses unknown token "{${name}}" in data-autofill="${t.template}"`);
        }
      }
    }
    let note = `Filled ${filled} line${filled === 1 ? '' : 's'}.`;
    if (waits.size) note += ` Pick ${[...waits].join(' and ')} to fill the rest.`;
    if (noParsha) note += ' There is no regular parsha that week (Yom Tov), so the parsha wording was left unchanged. Please update it yourself.';
    if (!hebrewOk) note += ' The Hebrew calendar couldn’t load, so Hebrew date and parsha lines were skipped.';
    note += locWarn;
    if (unknown) note += ' Some lines have an unrecognised autofill tag (see the browser console).';
    status.textContent = note;
    overflows.forEach(showOverflow);
  }
  [dateIn, styleSel, zipIn].forEach((n) => n.addEventListener('change', apply));
  loadHebcal().catch(() => {}); // warm up
  refresh();

  return {
    refresh,
    apply,
    destroy: () => {
      [...hiddenIds].forEach((id) => hideField(id, false));
      el.remove();
    },
  };
}