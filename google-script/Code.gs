/**
 * Christmas barbecue RSVP: the part that runs in Google.
 *
 * It lives inside a Google Sheet and does two jobs for the website:
 *   - tells the page how many people are already bringing each item (doGet)
 *   - saves a guest's answer (doPost)
 *
 * Nothing is ever blocked: guests just see the counts and choose for themselves.
 *
 * Sheets it uses (setup() creates both):
 *   Items      Category | Item                <- edit this any time
 *   Responses  Time | Name | Coming | Guests | Items | Something else | Note | Presentation
 *              (several items are saved in one cell, separated by "; ")
 */

const ITEMS_SHEET = 'Items';
const RESPONSES_SHEET = 'Responses';
const OTHER = 'Something else';

const STARTER_ITEMS = [
  ['Meat', 'Beef kebabs'],
  ['Meat', 'Goat kebabs'],
  ['Meat', 'Sausages'],
  ['Meat', 'Grilled fish'],
  ['Meat', 'Gizzard'],
  ['Meat', 'Pork ribs or chops'],
  ['Drinks', 'Juice'],
  ['Drinks', 'Malt'],
  ['Drinks', 'Fizzy drinks'],
  ['Drinks', 'Beer'],
  ['Drinks', 'Wine'],
  ['Drinks', 'Sobolo'],
  ['Drinks', 'Spirits and mixers'],
  ['Snacks', 'Plantain chips'],
  ['Snacks', 'Potato crisps'],
  ['Snacks', 'Chin chin'],
  ['Snacks', 'Nuts'],
  ['Snacks', 'Popcorn'],
  ['Snacks', 'Small chops (spring rolls, samosas)'],
  ['Food', 'Jollof rice'],
  ['Food', 'Fried rice'],
  ['Food', 'Waakye'],
  ['Food', 'Banku or kenkey'],
  ['Food', 'Fried yam or plantain'],
  ['Supplies', 'Disposable plates'],
  ['Supplies', 'Disposable cups'],
  ['Supplies', 'Napkins and bin bags'],
  ['Supplies', 'Ice'],
];

/** Run this once, by hand, right after pasting the script. */
function setup() {
  const ss = SpreadsheetApp.getActive();

  let items = ss.getSheetByName(ITEMS_SHEET);
  if (!items) items = ss.insertSheet(ITEMS_SHEET);
  if (items.getLastRow() === 0) {
    items.getRange(1, 1, 1, 2).setValues([['Category', 'Item']]).setFontWeight('bold');
    items.getRange(2, 1, STARTER_ITEMS.length, 2).setValues(STARTER_ITEMS);
    items.setFrozenRows(1);
    items.autoResizeColumns(1, 2);
  }

  let responses = ss.getSheetByName(RESPONSES_SHEET);
  if (!responses) responses = ss.insertSheet(RESPONSES_SHEET);
  if (responses.getLastRow() === 0) {
    responses
      .getRange(1, 1, 1, 8)
      .setValues([['Time', 'Name', 'Coming', 'Guests', 'Items', 'Something else', 'Note', 'Presentation']])
      .setFontWeight('bold');
    responses.setFrozenRows(1);
  }
}

/** The page asks: how many people are bringing each item? */
function doGet() {
  return json_({ ok: true, items: counts_(readResponses_()) });
}

/** The page sends one guest's answer. */
function doPost(e) {
  let data;
  try {
    data = JSON.parse(e.postData.contents);
  } catch (err) {
    return json_({ ok: false, error: 'bad_request' });
  }

  const name = clean_(data.name, 80);
  const coming = ['Yes', 'No', 'Maybe'].indexOf(data.coming) >= 0 ? data.coming : '';
  if (!name || !coming) return json_({ ok: false, error: 'missing' });

  let guests = parseInt(data.guests, 10);
  if (!(guests >= 1 && guests <= 2)) guests = 1;
  // A guest can pick several items. Tidy each one and drop repeats.
  const raw = Array.isArray(data.items) ? data.items : data.item ? [data.item] : [];
  let items = [];
  raw.slice(0, 30).forEach(function (value) {
    const item = clean_(value, 80);
    if (item && items.indexOf(item) < 0) items.push(item);
  });
  let other = clean_(data.other, 120);
  const note = clean_(data.note, 300);
  // Blank unless the guest offered to present; then their topic, or a placeholder.
  let presentation = '';
  if (data.presenting === true) presentation = clean_(data.topic, 150) || 'Yes (topic to be decided)';

  if (coming === 'No') {
    guests = 0;
    items = [];
    other = '';
    presentation = '';
  }
  const hasOther = items.indexOf(OTHER) >= 0;
  if (hasOther && !other) return json_({ ok: false, error: 'missing' });
  if (!hasOther) other = '';

  // One answer at a time, so two answers arriving together can't overwrite each other.
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(20000);
  } catch (err) {
    return json_({ ok: false, error: 'busy' });
  }

  try {
    const sheet = SpreadsheetApp.getActive().getSheetByName(RESPONSES_SHEET);
    // Sheets made before the presentation question existed get the new heading.
    if (sheet.getLastRow() > 0 && sheet.getRange(1, 8).getValue() === '') {
      sheet.getRange(1, 8).setValue('Presentation').setFontWeight('bold');
    }
    const rows = readResponses_();

    const current = counts_(rows);
    const unknown = items.some(function (item) {
      return item !== OTHER && !current.some(function (it) { return it.item === item; });
    });
    if (unknown) return json_({ ok: false, error: 'unknown_item', items: current });

    // The same name answering again replaces the earlier answer.
    const key = name.replace(/^'/, '').trim().toLowerCase();
    let existing = -1;
    rows.forEach(function (r, i) {
      if (String(r[1]).replace(/^'/, '').trim().toLowerCase() === key) existing = i;
    });

    const record = [new Date(), name, coming, guests, items.join('; '), other, note, presentation];
    if (existing >= 0) {
      sheet.getRange(existing + 2, 1, 1, 8).setValues([record]);
    } else {
      sheet.appendRow(record);
    }
    SpreadsheetApp.flush();

    return json_({ ok: true, updated: existing >= 0, items: counts_(readResponses_()) });
  } finally {
    lock.releaseLock();
  }
}

/** Every saved answer, without the header row. */
function readResponses_() {
  const sheet = SpreadsheetApp.getActive().getSheetByName(RESPONSES_SHEET);
  const last = sheet.getLastRow();
  return last > 1 ? sheet.getRange(2, 1, last - 1, 7).getValues() : [];
}

/** Each item with how many guests are bringing it. Names are never sent to the page. */
function counts_(rows) {
  const sheet = SpreadsheetApp.getActive().getSheetByName(ITEMS_SHEET);
  const last = sheet.getLastRow();
  const defs = last > 1 ? sheet.getRange(2, 1, last - 1, 2).getValues() : [];

  const bringing = {};
  rows.forEach(function (r) {
    if (r[2] === 'No' || !r[4]) return;
    String(r[4]).split(';').forEach(function (part) {
      const item = part.trim();
      if (item) bringing[item] = (bringing[item] || 0) + 1;
    });
  });

  return defs
    .filter(function (d) { return String(d[1]).trim() !== ''; })
    .map(function (d) {
      const item = String(d[1]).trim();
      return {
        category: String(d[0]).trim() || 'Other',
        item: item,
        count: bringing[item] || 0,
      };
    });
}

/** Trim, cap the length, and stop text from being read as a spreadsheet formula. */
function clean_(value, max) {
  let text = String(value == null ? '' : value).replace(/\s+/g, ' ').trim().slice(0, max);
  if (/^[=+\-@]/.test(text)) text = "'" + text;
  return text;
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
