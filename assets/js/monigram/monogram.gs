/* ===== Monogram support — add as a new file next to Code.gs =====
 *
 * WIRING (3 small edits in Code.gs):
 *
 * 1) At the top of doPost, after you parse the request body into `data`:
 *      if (data.action === 'monogramUpload') return handleMonogramUpload_(data);
 *
 * 2) In the order path (validateOrder_ / where the Orders row is built):
 *      var monogramJson = validateMonogram_(data.monogram);   // '' when none
 *    and add 'Monogram JSON' to the END of ORDER_HEADERS, with monogramJson as the last
 *    value in the row. Also type "Monogram JSON" into the next empty header cell of the
 *    existing Orders sheet (older rows just stay blank).
 *
 * 3) Add (or extend) doGet:
 *      function doGet(e) {
 *        if (e && e.parameter && e.parameter.action === 'monogram') return handleMonogramGet_(e);
 *        // ...whatever doGet did before
 *      }
 *
 * SETUP (once):
 *  - Project Settings → Script Properties → add MONOGRAM_READ_KEY = a long random string.
 *    (You paste the same string into the print page once; it is kept in that browser only.)
 *  - Run authorizeMonogram_() from the editor once to grant Drive access and create the folder.
 *  - Deploy → Manage deployments → edit the web app → New version (doGet and the new scope need it).
 */

var MONO_MAX_BYTES = 2 * 1024 * 1024;   // keep in sync with MONOGRAM_LIMITS.maxBytes in monogram.js
var MONO_DAILY_CAP = 150;               // uploads per UTC day, so a stranger can't fill your Drive

// Keep identical to SVG_BAD in monogram.js
var MONO_SVG_BAD_ = /<script|<foreignObject|<iframe|<embed|<object|<!ENTITY|javascript:|\bon[a-z]+\s*=|(?:xlink:)?href\s*=\s*["']\s*(?:https?:)?\/\//i;

function authorizeMonogram_() {
  Logger.log('Monogram folder: ' + monoFolder_().getUrl());
}

function monoJson_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

// Private folder (never shared); created on first use and remembered in Script Properties.
function monoFolder_() {
  var props = PropertiesService.getScriptProperties();
  var id = props.getProperty('MONOGRAM_FOLDER_ID');
  if (id) {
    try { return DriveApp.getFolderById(id); } catch (err) { /* recreate below */ }
  }
  var folder = DriveApp.createFolder('Invitation Monograms');
  props.setProperty('MONOGRAM_FOLDER_ID', folder.getId());
  return folder;
}

function monoInFolder_(fileId) {
  try {
    var folderId = monoFolder_().getId();
    var parents = DriveApp.getFileById(fileId).getParents();
    while (parents.hasNext()) {
      if (parents.next().getId() === folderId) return true;
    }
  } catch (err) { /* not found / no access */ }
  return false;
}

// One property "yyyymmdd:count" instead of a new key per day.
function monoUnderDailyCap_() {
  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    var props = PropertiesService.getScriptProperties();
    var today = Utilities.formatDate(new Date(), 'UTC', 'yyyyMMdd');
    var parts = String(props.getProperty('MONO_COUNT') || '').split(':');
    var count = parts[0] === today ? Number(parts[1]) || 0 : 0;
    if (count >= MONO_DAILY_CAP) return false;
    props.setProperty('MONO_COUNT', today + ':' + (count + 1));
    return true;
  } finally {
    lock.releaseLock();
  }
}

/** POST {action:'monogramUpload', mime, data(base64)} → {ok, fileId} */
function handleMonogramUpload_(data) {
  var mime = String(data.mime || '');
  if (mime !== 'image/png' && mime !== 'image/svg+xml') {
    return monoJson_({ ok: false, error: 'Unsupported file type.' });
  }
  if (!data.data || String(data.data).length > MONO_MAX_BYTES * 1.4) {
    return monoJson_({ ok: false, error: 'File is too large.' });
  }

  var bytes;
  try { bytes = Utilities.base64Decode(String(data.data)); }
  catch (err) { return monoJson_({ ok: false, error: 'Bad file data.' }); }
  if (bytes.length > MONO_MAX_BYTES) return monoJson_({ ok: false, error: 'File is too large.' });

  if (mime === 'image/png') {
    // PNG magic number 89 50 4E 47 (Apps Script bytes are signed)
    var ok = (bytes[0] & 255) === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4E && bytes[3] === 0x47;
    if (!ok) return monoJson_({ ok: false, error: 'That is not a valid PNG.' });
  } else {
    var text = Utilities.newBlob(bytes).getDataAsString('UTF-8');
    if (!/<svg[\s>]/i.test(text) || MONO_SVG_BAD_.test(text)) {
      return monoJson_({ ok: false, error: 'That SVG is not allowed.' });
    }
  }

  if (!monoUnderDailyCap_()) {
    return monoJson_({ ok: false, error: 'Upload limit reached for today. Please try again tomorrow.' });
  }

  var ext = mime === 'image/png' ? 'png' : 'svg';
  var name = 'mono_' + Utilities.formatDate(new Date(), 'UTC', 'yyyyMMdd_HHmmss') + '_' +
             Math.random().toString(36).slice(2, 8) + '.' + ext;
  var file = monoFolder_().createFile(Utilities.newBlob(bytes, mime, name));
  return monoJson_({ ok: true, fileId: file.getId() });
}

/** GET ?action=monogram&id=…&key=… → {ok, mime, data(base64)}  (print page only) */
function handleMonogramGet_(e) {
  var secret = PropertiesService.getScriptProperties().getProperty('MONOGRAM_READ_KEY');
  var key = String((e.parameter && e.parameter.key) || '');
  if (!secret || key !== secret) return monoJson_({ ok: false, error: 'Not authorised.' });

  var id = String((e.parameter && e.parameter.id) || '');
  if (!/^[A-Za-z0-9_-]{10,100}$/.test(id) || !monoInFolder_(id)) {
    return monoJson_({ ok: false, error: 'File not found.' });
  }
  var file = DriveApp.getFileById(id);
  var mime = file.getMimeType();
  if (mime !== 'image/png' && mime !== 'image/svg+xml') {
    return monoJson_({ ok: false, error: 'File not found.' });
  }
  return monoJson_({ ok: true, mime: mime, data: Utilities.base64Encode(file.getBlob().getBytes()) });
}

/** Called while saving an order. Returns cleaned JSON string, or '' for no monogram. Throws on bad data. */
function validateMonogram_(raw) {
  if (!raw) return '';
  var m;
  try { m = typeof raw === 'string' ? JSON.parse(raw) : raw; }
  catch (err) { throw new Error('Bad monogram data.'); }
  if (!m || !m.fileId) return '';
  if (!/^[A-Za-z0-9_-]{10,100}$/.test(String(m.fileId)) || !monoInFolder_(String(m.fileId))) {
    throw new Error('Monogram file not found.');
  }
  function num(v, lo, hi, def) {
    v = Number(v);
    return isFinite(v) ? Math.min(hi, Math.max(lo, v)) : def;
  }
  return JSON.stringify({
    fileId: String(m.fileId),
    page: Math.round(num(m.page, 0, 19, 0)),
    x: num(m.x, 0, 1, 0.5),
    y: num(m.y, 0, 1, 0.5),
    w: num(m.w, 0.03, 1, 0.3),
    aspect: num(m.aspect, 0.05, 20, 1),
    behind: m.behind !== false,
    opacity: num(m.opacity, 0.1, 1, 1)
  });
}
