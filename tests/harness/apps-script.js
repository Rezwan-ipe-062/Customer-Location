'use strict';

/**
 * Runs the real apps-script/Code.gs inside a vm sandbox with a fake
 * spreadsheet, so the sheet write path can be exercised without deploying
 * anything or touching a real Google Sheet.
 */

const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const CODE_PATH = path.join(__dirname, '..', '..', 'apps-script', 'Code.gs');
const SHEET_NAME = 'Customer Locations';

function colLetter(index) {
  let value = index;
  let out = '';
  while (value > 0) {
    const rest = (value - 1) % 26;
    out = String.fromCharCode(65 + rest) + out;
    value = Math.floor((value - 1) / 26);
  }
  return out;
}

function pad2(value) {
  return value < 10 ? '0' + value : String(value);
}

function createSheet() {
  const rows = [];
  const formats = [];

  function makeRange(row, col, height, width) {
    const rowCount = height || 1;
    const colCount = width || 1;

    return {
      getA1Notation: () => colLetter(col) + row,
      getValues: () => {
        const out = [];
        for (let i = 0; i < rowCount; i += 1) {
          const source = rows[row - 1 + i] || [];
          const line = [];
          for (let j = 0; j < colCount; j += 1) {
            const value = source[col - 1 + j];
            line.push(value === undefined ? '' : value);
          }
          out.push(line);
        }
        return out;
      },
      setValues: (values) => {
        values.forEach((line, i) => {
          const target = row - 1 + i;
          rows[target] = rows[target] || [];
          line.forEach((value, j) => {
            rows[target][col - 1 + j] = value;
          });
        });
      },
      setNumberFormat: (format) => {
        formats.push({ range: colLetter(col) + row, format });
      },
      setFontWeight: () => {},
      setHorizontalAlignment: () => {}
    };
  }

  return {
    rows,
    formats,
    getLastRow: () => rows.length,
    appendRow: (values) => {
      rows.push(values.slice());
    },
    getRange: makeRange,
    getRangeList: (a1s) => ({
      setNumberFormat: (format) => {
        a1s.forEach((ref) => formats.push({ range: ref, format }));
      }
    }),
    setFrozenRows: () => {}
  };
}

/** Builds a sandbox that mimics the Apps Script globals Code.gs relies on. */
function createReceiver() {
  const sheet = createSheet();
  const book = {
    getSheetByName: (name) => (name === SHEET_NAME ? sheet : null),
    insertSheet: () => sheet
  };

  let uuidCount = 0;

  const sandbox = {
    SpreadsheetApp: { openById: () => book },
    ContentService: {
      MimeType: { JSON: 'application/json', JAVASCRIPT: 'application/javascript' },
      createTextOutput: (text) => {
        const out = {
          text,
          mime: '',
          setMimeType(type) {
            out.mime = type;
            return out;
          },
          getContent() {
            return out.text;
          }
        };
        return out;
      }
    },
    LockService: {
      getScriptLock: () => ({
        tryLock: () => true,
        waitLock: () => {},
        releaseLock: () => {}
      })
    },
    Session: { getScriptTimeZone: () => 'Asia/Dhaka' },
    Utilities: {
      formatDate: (value) => {
        const date = value instanceof Date ? value : new Date(value);
        return (
          date.getUTCFullYear() + '-' + pad2(date.getUTCMonth() + 1) + '-' + pad2(date.getUTCDate()) +
          ' ' + pad2(date.getUTCHours()) + ':' + pad2(date.getUTCMinutes()) + ':' + pad2(date.getUTCSeconds())
        );
      },
      getUuid: () => {
        uuidCount += 1;
        return 'uuid-' + uuidCount;
      }
    }
  };

  const code = fs.readFileSync(CODE_PATH, 'utf8');
  vm.createContext(sandbox);
  vm.runInContext(code, sandbox, { filename: 'Code.gs' });

  return {
    sheet,
    sandbox,
    /** Row values as written to the sheet, header included. */
    rows: () => sheet.rows,
    /** Parsed result of doPost. */
    post: (payload) => JSON.parse(
      sandbox.doPost({ postData: { contents: JSON.stringify(payload) } }).getContent()
    ),
    /** Parsed result of a JSONP doGet. */
    get: (params) => {
      const raw = sandbox.doGet({ parameter: params }).getContent();
      const match = /^[A-Za-z_$][\w$]*\((.*)\);$/s.exec(raw);
      return { raw, json: JSON.parse(match ? match[1] : raw) };
    }
  };
}

module.exports = { createReceiver, SHEET_NAME };
