// Hayat Builder LLC: saves every website lead in a private Google Sheet in your account.
// Paste all of this into a new project on script.google.com, then follow the steps in your admin panel.
const KEY = '__KEY__'; // private: only your website knows it. Do not share this code.
const TAB = 'Website leads';
const HEAD = ['Date', 'Name', 'Phone', 'Status', 'Service', 'Email', 'Details', 'Form', 'Notes', 'Reference'];
const WIDTHS = [160, 160, 140, 130, 190, 210, 380, 130, 280, 150];
const STATUSES = ['Not contacted', 'Contacted'];

function doPost(e) {
  let out;
  try {
    const input = JSON.parse(e.postData.contents);
    if (input.key !== KEY) out = { error: 'key' };
    else {
      const lock = LockService.getScriptLock();
      lock.waitLock(20000);
      try { out = save(input); } finally { lock.releaseLock(); }
    }
  } catch (err) { out = { error: 'failed', detail: String(err).slice(0, 200) }; }
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
}

function doGet() {
  return ContentService.createTextOutput('This works. Copy the address of this page into your admin panel.');
}

// The sheet is made once, the first time the website connects. It is private to this Google account.
function openSheet(connecting) {
  const kept = PropertiesService.getScriptProperties();
  let book = null;
  try { book = SpreadsheetApp.openById(kept.getProperty('sheet')); } catch (err) { /* not made yet, or deleted */ }
  if (!book) {
    if (!connecting) return null;
    book = SpreadsheetApp.create('Hayat Builder website leads');
    kept.setProperty('sheet', book.getId());
  }
  const found = book.getSheetByName(TAB);
  if (found) return { book: book, sheet: found };
  const sheet = book.getSheets()[0].getLastRow() ? book.insertSheet(TAB, 0) : book.getSheets()[0].setName(TAB);
  sheet.getRange(1, 1, 1, HEAD.length).setValues([HEAD]).setFontWeight('bold').setBackground('#09271D').setFontColor('#FFFFFF');
  sheet.setFrozenRows(1);
  WIDTHS.forEach(function (w, i) { sheet.setColumnWidth(i + 1, w); });
  const status = sheet.getRange(2, HEAD.indexOf('Status') + 1, sheet.getMaxRows() - 1, 1);
  const colour = function (text, fill) { return SpreadsheetApp.newConditionalFormatRule().whenTextEqualTo(text).setBackground(fill).setRanges([status]).build(); };
  sheet.setConditionalFormatRules([colour(STATUSES[0], '#FCE8B2'), colour(STATUSES[1], '#B7E1CD')]);
  return { book: book, sheet: sheet };
}

// Everything a visitor typed stays plain text: it never runs as a formula, and phone numbers keep their + and zeros.
function write(sheet, row, col, value) {
  if (!col || !value) return;
  const cell = sheet.getRange(row, col), text = String(value);
  cell.setNumberFormat('@').setVerticalAlignment('top').setWrap(true).setRichTextValue(SpreadsheetApp.newRichTextValue().setText(text).build());
  if (/^[=+\-@]/.test(text) && cell.getFormula()) cell.setValue("'" + text);
}

function save(input) {
  const open = openSheet(input.connect === true);
  if (!open) return { error: 'missing' };
  const sheet = open.sheet;
  // Columns are found by their title, so they can be moved and new ones added.
  const titles = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getDisplayValues()[0];
  const column = function (name) { return titles.indexOf(name) + 1; };
  if (!column('Reference') || !column('Status')) return { error: 'columns' };
  const read = function (name) {
    const count = sheet.getLastRow() - 1;
    return count > 0 && column(name) ? sheet.getRange(2, column(name), count, 1).getDisplayValues().map(function (r) { return r[0]; }) : [];
  };

  const references = read('Reference');
  (input.leads || []).forEach(function (lead) {
    const at = references.indexOf(lead.Reference);
    let row = at + 2;
    if (at < 0) {
      if (!lead.add) return; // the owner deleted this row from the sheet
      row = sheet.getLastRow() + 1;
      if (row > sheet.getMaxRows()) sheet.insertRowsAfter(sheet.getMaxRows(), 100);
      HEAD.forEach(function (name) { if (name !== 'Status') write(sheet, row, column(name), lead[name]); });
      references[row - 2] = lead.Reference;
    } else if (lead.add) return; // already there: the website asked twice
    if (STATUSES.indexOf(lead.Status) < 0) return;
    sheet.getRange(row, column('Status')).setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(STATUSES, true).setAllowInvalid(false).build())
      .setVerticalAlignment('top').setValue(lead.Status);
  });
  SpreadsheetApp.flush();

  const columns = {};
  HEAD.forEach(function (name) { columns[name] = read(name); });
  const rows = columns.Reference.map(function (ref, i) {
    const lead = {};
    ['Date', 'Name', 'Phone', 'Status', 'Service', 'Notes', 'Reference'].forEach(function (name) { lead[name] = String(columns[name][i] || '').slice(0, 300); });
    return lead;
  }).filter(function (lead) { return lead.Name || lead.Reference; });
  const statuses = {};
  rows.forEach(function (lead) { if (lead.Reference) statuses[lead.Reference] = lead.Status; });
  return { ok: true, url: open.book.getUrl(), id: open.book.getId(), statuses: statuses, total: rows.length, latest: rows.slice(-10).reverse() };
}
