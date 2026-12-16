// RFC-4180-style CSV parser: quoted commas, escaped quotes and newlines are supported.
export function parseCSV(text) {
  const rows = [];
  let row = [],
    cell = "",
    quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i],
      n = text[i + 1];
    if (quoted) {
      if (c === '"' && n === '"') {
        cell += '"';
        i++;
      } else if (c === '"') {
        quoted = false;
      } else {
        cell += c;
      }
    } else if (c === '"' && cell === "") {
      quoted = true;
    } else if (c === ",") {
      row.push(cell);
      cell = "";
    } else if (c === "\n") {
      row.push(cell.replace(/\r$/, ""));
      rows.push(row);
      row = [];
      cell = "";
    } else {
      cell += c;
    }
  }
  if (cell.length || row.length) {
    row.push(cell.replace(/\r$/, ""));
    rows.push(row);
  }
  if (!rows.length) return [];
  const headers = rows.shift().map((h) => h.trim());
  return rows
    .filter((r) => r.some((v) => v !== ""))
    .map((r) => Object.fromEntries(headers.map((h, i) => [h, (r[i] ?? "").trim()])));
}
// The catalog is remembered in the browser so pages don't wait for Google Sheets.
// A saved copy is used right away and a fresh copy is downloaded for next time.
// Copies older than CSV_MAX_AGE are not used (the page waits for a fresh one instead).
const CSV_PREFIX = "invStudio.csv.";
const CSV_MAX_AGE = 24 * 60 * 60 * 1000; // 1 day

function fetchCSV(url) {
  return fetch(url, { cache: "no-store" }).then((res) => {
    if (!res.ok) throw new Error(`CSV request failed (${res.status}).`);
    return res.text();
  });
}

export async function loadCSV(url) {
  if (!url || url.includes("REPLACE_WITH"))
    throw new Error("Configure the published Google Sheets CSV URL in assets/js/config.js.");

  // Pages can turn the saved copy off with <meta name="catalog-cache" content="off"> (the print page).
  const cacheOff = !!document.querySelector('meta[name="catalog-cache"][content="off"]');

  const key = CSV_PREFIX + url;
  let saved = null;
  try {
    saved = JSON.parse(localStorage.getItem(key));
  } catch {
    /* none saved */
  }
  const usedSaved = !cacheOff && !!saved?.text && Date.now() - saved.at < CSV_MAX_AGE;

  const fresh = fetchCSV(url).then((text) => {
    try {
      localStorage.setItem(key, JSON.stringify({ text, at: Date.now() }));
    } catch {
      /* storage full or blocked */
    }
    // The page was drawn from an older copy and the sheet has changed since: tell it.
    if (usedSaved && text !== saved.text) {
      window.dispatchEvent(new CustomEvent("catalog:updated", { detail: { url } }));
    }
    return text;
  });

  if (usedSaved) {
    fresh.catch(() => {}); // a failed background refresh doesn't matter
    return parseCSV(saved.text);
  }
  return parseCSV(await fresh);
}

// Runs fn once the catalog has changed in the background. Several sheets can change
// at once, so this waits a moment and runs fn only once for all of them.
export function onCatalogUpdate(fn, wait = 300) {
  let timer;
  window.addEventListener("catalog:updated", () => {
    clearTimeout(timer);
    timer = setTimeout(fn, wait);
  });
}

export function parseJSON(value, fallback = []) {
  try {
    return value ? JSON.parse(value) : fallback;
  } catch (e) {
    throw new Error("Invalid JSON in spreadsheet metadata: " + e.message);
  }
}