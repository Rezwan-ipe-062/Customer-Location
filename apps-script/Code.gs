/**
 * Customer Plotting - Google Sheets receiver.
 *
 * Deploy: Extensions -> Apps Script -> paste this file -> Deploy -> New deployment
 * -> Web app -> Execute as: Me, Who has access: Anyone -> copy the /exec URL.
 *
 * The browser never gets sheet access. It only sends one small payload
 * (BP ID, name, coordinates, captured-at, device label, request id) and this
 * script appends it to the "Customer Locations" tab. Retries carry the same
 * Request ID, so a retried upload never duplicates a row.
 */

var SPREADSHEET_ID = '1GRtX1MWnF-4g0PuaoepAxzPIs8ISfGR8RGdPcIMT7Ko';
var SHEET_NAME = 'Customer Locations';
var SCRIPT_VERSION = '1.0.0';

var COLUMNS = [
  'Received At',      // A
  'BP ID',            // B
  'Customer Name',    // C
  'Latitude',         // D
  'Longitude',        // E
  'Accuracy (m)',     // F
  'Map Link',         // G
  'Captured At',      // H
  'Device ID',        // I
  'Device Name',      // J
  'Repeat #',         // K
  'Notes',            // L
  'Request ID'        // M
];

var COL_BP_ID = 2;
var COL_REQUEST_ID = 13;

/** Run once from the editor to create the tab and its header row. */
function setup() {
  var sheet = getSheet_();
  var rows = Math.max(0, sheet.getLastRow() - 1);
  return 'Tab "' + SHEET_NAME + '" is ready (' + rows + ' data row(s)).';
}

/** Health check used by Settings -> Test connection. */
function doGet(e) {
  var params = (e && e.parameter) || {};
  var result;
  try {
    if (params.action === 'ping') {
      result = ping_();
    } else if (params.payload) {
      result = appendEntry_(JSON.parse(params.payload));
    } else if (params.action === 'append') {
      result = appendEntry_(params);
    } else {
      result = ping_();
    }
  } catch (error) {
    result = { ok: false, error: describe_(error) };
  }
  return output_(result, params.callback);
}

function doPost(e) {
  var result;
  try {
    var body = e && e.postData && e.postData.contents ? e.postData.contents : '';
    var payload = body ? JSON.parse(body) : {};
    result = payload && payload.action === 'ping' ? ping_() : appendEntry_(payload);
  } catch (error) {
    result = { ok: false, error: describe_(error) };
  }
  return output_(result, '');
}

/* ------------------------------------------------------------------ helpers */

function describe_(error) {
  if (!error) return 'unknown-error';
  return String(error.message || error).slice(0, 200);
}

function output_(result, callback) {
  var json = JSON.stringify(result);
  var name = String(callback || '');
  if (/^[A-Za-z_$][A-Za-z0-9_$.]{0,63}$/.test(name)) {
    return ContentService
      .createTextOutput(name + '(' + json + ');')
      .setMimeType(ContentService.MimeType.JAVASCRIPT);
  }
  return ContentService
    .createTextOutput(json)
    .setMimeType(ContentService.MimeType.JSON);
}

function ping_() {
  var sheet = getSheet_();
  return {
    ok: true,
    action: 'ping',
    sheet: SHEET_NAME,
    rows: Math.max(0, sheet.getLastRow() - 1),
    version: SCRIPT_VERSION
  };
}

function getSheet_() {
  var book = SpreadsheetApp.openById(SPREADSHEET_ID);
  var sheet = book.getSheetByName(SHEET_NAME);
  if (!sheet) {
    sheet = book.insertSheet(SHEET_NAME);
  }
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(COLUMNS);
    sheet.getRange(1, 1, 1, COLUMNS.length).setFontWeight('bold');
    sheet.setFrozenRows(1);
  }
  return sheet;
}

/** Keeps user text as text: strips control chars and refuses formula prefixes. */
function asText_(value, maxLength) {
  var text = String(value === null || value === undefined ? '' : value)
    .replace(/[\u0000-\u001f\u007f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLength || 200);
  return text;
}

function looksLikeFormula_(text) {
  return /^[=+\-@]/.test(String(text || ''));
}

function number_(value) {
  if (value === null || value === undefined || value === '') return null;
  var parsed = Number(value);
  return isFinite(parsed) ? parsed : null;
}

function stamp_(value) {
  var tz = Session.getScriptTimeZone() || 'Asia/Dhaka';
  var date = value ? new Date(value) : new Date();
  if (isNaN(date.getTime())) date = new Date();
  return Utilities.formatDate(date, tz, 'yyyy-MM-dd HH:mm:ss');
}

function appendEntry_(input) {
  var payload = input && typeof input === 'object' && !Array.isArray(input) ? input : {};

  var bpId = asText_(payload.bpId, 32).toUpperCase();
  var customerName = asText_(payload.customerName || payload.name, 60);
  var lat = number_(payload.lat);
  var lng = number_(payload.lng);
  var accuracy = number_(payload.accuracy);
  var capturedAt = payload.capturedAt ? stamp_(payload.capturedAt) : '';
  var deviceId = asText_(payload.deviceId, 40);
  var deviceName = asText_(payload.deviceName, 40);
  var requestId = asText_(payload.requestId || payload.id, 64);

  if (!bpId || bpId.replace(/[^A-Z0-9]/g, '').length < 3) {
    return { ok: false, error: 'invalid-bp-id' };
  }
  if (!customerName || customerName.length < 2) {
    return { ok: false, error: 'invalid-customer-name' };
  }
  if (looksLikeFormula_(bpId) || looksLikeFormula_(customerName) ||
      looksLikeFormula_(deviceId) || looksLikeFormula_(deviceName)) {
    return { ok: false, error: 'invalid-characters' };
  }
  if (lat !== null && (lat < -90 || lat > 90)) {
    return { ok: false, error: 'invalid-latitude' };
  }
  if (lng !== null && (lng < -180 || lng > 180)) {
    return { ok: false, error: 'invalid-longitude' };
  }

  var lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) {
    return { ok: false, error: 'busy-retry-later' };
  }

  try {
    var sheet = getSheet_();
    var lastRow = sheet.getLastRow();
    var requestIds = lastRow > 1
      ? sheet.getRange(2, COL_REQUEST_ID, lastRow - 1, 1).getValues()
      : [];

    if (requestId) {
      for (var i = 0; i < requestIds.length; i += 1) {
        if (String(requestIds[i][0]) === requestId) {
          return {
            ok: true,
            duplicate: true,
            row: i + 2,
            sheet: SHEET_NAME,
            rows: Math.max(0, lastRow - 1)
          };
        }
      }
    } else {
      requestId = Utilities.getUuid();
    }

    var repeat = 1;
    if (lastRow > 1) {
      var bpValues = sheet.getRange(2, COL_BP_ID, lastRow - 1, 1).getValues();
      for (var j = 0; j < bpValues.length; j += 1) {
        if (String(bpValues[j][0]).toUpperCase() === bpId) repeat += 1;
      }
    }

    var mapCell = '';
    if (lat !== null && lng !== null) {
      mapCell = '=HYPERLINK("https://maps.google.com/?q=' +
        lat.toFixed(6) + ',' + lng.toFixed(6) + '","Open in Maps")';
    }

    var row = sheet.getLastRow() + 1;
    var values = [
      stamp_(new Date()),
      bpId,
      customerName,
      lat === null ? '' : lat.toFixed(6),
      lng === null ? '' : lng.toFixed(6),
      accuracy === null ? '' : Math.round(accuracy),
      mapCell,
      capturedAt,
      deviceId,
      deviceName,
      repeat,
      '',
      requestId
    ];

    // Force the free-text columns to plain text *before* writing, so a value
    // such as "=IMPORTXML(...)" can never turn into a formula.
    var textCells = [1, 2, 3, 8, 9, 10, 13].map(function (column) {
      return sheet.getRange(row, column).getA1Notation();
    });
    sheet.getRangeList(textCells).setNumberFormat('@');
    sheet.getRange(row, 1, 1, COLUMNS.length).setValues([values]);
    sheet.getRange(row, 4, 1, 2).setHorizontalAlignment('right');

    return {
      ok: true,
      duplicate: false,
      row: row,
      sheet: SHEET_NAME,
      rows: Math.max(0, row - 1)
    };
  } finally {
    lock.releaseLock();
  }
}
