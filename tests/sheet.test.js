'use strict';

/**
 * Dry run of the sheet write path: the real apps-script/Code.gs runs against a
 * fake spreadsheet, and the row it produces is inspected column by column.
 * Nothing is deployed and no real sheet is touched.
 */

const test = require('node:test');
const assert = require('node:assert/strict');
const Core = require('../assets/js/core.js');
const { createReceiver } = require('./harness/apps-script.js');

const LAT = 23.8103321;
const LNG = 90.4125181;

function payloadFor(overrides) {
  const entry = Object.assign({
    id: 'REQ-1',
    bpId: 'bp-10245',
    name: 'Rahim Store',
    lat: LAT,
    lng: LNG,
    accuracy: 9.4,
    capturedAt: '2026-12-14T08:15:00.000Z'
  }, overrides || {});

  return Core.buildPayload(entry, {
    deviceId: 'cpa593dfcf4f',
    deviceName: 'Van-2 / Rakib'
  });
}

test('POST writes the coordinates into the Latitude/Longitude columns', () => {
  const receiver = createReceiver();
  const result = receiver.post(payloadFor());

  assert.equal(result.ok, true);
  assert.equal(result.row, 2);

  const rows = receiver.rows();
  assert.equal(rows.length, 2, 'header + one data row');
  assert.deepEqual(Array.from(rows[0], String), [
    'Received At', 'BP ID', 'Customer Name', 'Latitude', 'Longitude', 'Accuracy (m)',
    'Map Link', 'Captured At', 'Device ID', 'Device Name', 'Repeat #', 'Notes', 'Request ID'
  ]);

  const row = rows[1];
  assert.equal(row[1], 'BP-10245');
  assert.equal(row[2], 'Rahim Store');
  assert.equal(row[3], String(LAT.toFixed(6)), 'column D keeps 6 decimals');
  assert.equal(row[4], String(LNG.toFixed(6)), 'column E keeps 6 decimals');
  assert.equal(row[5], 9);
  assert.match(row[6], /^=HYPERLINK\("https:\/\/maps\.google\.com\/\?q=23\.810332,90\.412518","Open in Maps"\)$/);
  assert.equal(row[7], '2026-12-14 08:15:00');
  assert.equal(row[8], 'cpa593dfcf4f');
  assert.equal(row[9], 'Van-2 / Rakib');
  assert.equal(row[10], 1);
  assert.equal(row[12], 'REQ-1');
});

test('the stored latitude/longitude parse back to the device fix', () => {
  const receiver = createReceiver();
  receiver.post(payloadFor());

  const row = receiver.rows()[1];
  const lat = Number(row[3]);
  const lng = Number(row[4]);

  assert.ok(Math.abs(lat - LAT) < 1e-6, 'latitude survives the round trip');
  assert.ok(Math.abs(lng - LNG) < 1e-6, 'longitude survives the round trip');
  assert.ok(lat >= -90 && lat <= 90);
  assert.ok(lng >= -180 && lng <= 180);
});

test('free-text columns are switched to plain text before the row is written', () => {
  const receiver = createReceiver();
  receiver.post(payloadFor());

  const textRanges = receiver.sheet.formats
    .filter((item) => item.format === '@')
    .map((item) => item.range);

  // A2, B2, C2, H2, I2, J2, M2 — never D2/E2, those must stay numeric.
  assert.deepEqual(textRanges, ['A2', 'B2', 'C2', 'H2', 'I2', 'J2', 'M2']);
});

test('JSONP GET answers with the callback wrapped around the same payload', () => {
  const receiver = createReceiver();
  const { raw, json } = receiver.get({
    action: 'append',
    payload: JSON.stringify(payloadFor({ id: 'REQ-2' })),
    callback: 'cpCb123'
  });

  assert.match(raw, /^cpCb123\(\{.*\}\);$/s);
  assert.equal(json.ok, true);
  assert.equal(json.row, 2);
  assert.equal(receiver.rows()[1][3], String(LAT.toFixed(6)));
});

test('a visit without GPS still records, with empty coordinates and no map link', () => {
  const receiver = createReceiver();
  const result = receiver.post(payloadFor({ lat: null, lng: null, accuracy: null }));

  assert.equal(result.ok, true);
  const row = receiver.rows()[1];
  assert.equal(row[3], '');
  assert.equal(row[4], '');
  assert.equal(row[5], '');
  assert.equal(row[6], '');
});

test('a retried upload reuses the Request ID instead of duplicating the row', () => {
  const receiver = createReceiver();
  const payload = payloadFor({ id: 'REQ-SAME' });

  const first = receiver.post(payload);
  const second = receiver.post(payload);

  assert.equal(first.row, 2);
  assert.equal(second.duplicate, true);
  assert.equal(second.row, 2);
  assert.equal(receiver.rows().length, 2, 'still header + one row');
});

test('a bad BP ID is rejected and nothing is written', () => {
  const receiver = createReceiver();
  const result = receiver.post(payloadFor({ bpId: 'x' }));

  assert.equal(result.ok, false);
  assert.equal(result.error, 'invalid-bp-id');
  assert.equal(receiver.rows().length, 0);
});

test('a formula-looking customer name is refused instead of being executed', () => {
  const receiver = createReceiver();
  const result = receiver.post(payloadFor({ name: '=IMPORTXML("http://evil","//x")' }));

  assert.equal(result.ok, false);
  assert.equal(result.error, 'invalid-characters');
  assert.equal(receiver.rows().length, 0);
});

test('ping reports the sheet and row count used by Test connection', () => {
  const receiver = createReceiver();
  receiver.post(payloadFor());

  const { json } = receiver.get({ action: 'ping', callback: 'cb' });
  assert.equal(json.ok, true);
  assert.equal(json.sheet, 'Customer Locations');
  assert.equal(json.rows, 1);
});
