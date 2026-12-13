'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const Core = require('../assets/js/core.js');

test('normaliseBpId uppercases, trims and strips junk', () => {
  assert.equal(Core.normaliseBpId('  bp-10245 '), 'BP-10245');
  assert.equal(Core.normaliseBpId('bp 123'), 'BP 123');
  assert.equal(Core.normaliseBpId('bp<script>'), 'BPSCRIPT');
  assert.equal(Core.normaliseBpId('বিপি'), '');
  assert.equal(Core.normaliseBpId(null), '');
  assert.equal(Core.normaliseBpId('x'.repeat(80)).length, Core.BP_MAX);
});

test('normaliseName collapses whitespace and caps length', () => {
  assert.equal(Core.normaliseName('  Rahim   Store '), 'Rahim Store');
  assert.equal(Core.normaliseName('রহিম স্টোর'), 'রহিম স্টোর');
  assert.equal(Core.normaliseName(undefined), '');
  assert.equal(Core.normaliseName('a'.repeat(120)).length, Core.NAME_MAX);
});

test('validateEntry returns translation keys, not sentences', () => {
  const ok = Core.validateEntry('bp-1 ', ' Rahim ');
  assert.equal(ok.ok, true);
  assert.deepEqual(ok.errors, {});
  assert.equal(ok.bpId, 'BP-1');
  assert.equal(ok.name, 'Rahim');

  const missing = Core.validateEntry('', '');
  assert.equal(missing.ok, false);
  assert.equal(missing.errors.bpId, 'bpRequired');
  assert.equal(missing.errors.name, 'nameRequired');

  const short = Core.validateEntry('a1', 'R');
  assert.equal(short.ok, false);
  assert.equal(short.errors.bpId, 'bpShort');
  assert.equal(short.errors.name, 'nameShort');
});

test('geoFixFromPosition rounds and keeps accuracy', () => {
  const fix = Core.geoFixFromPosition({
    coords: { latitude: 23.8103321234, longitude: 90.4125181234, accuracy: 12.4 },
    timestamp: Date.UTC(2026, 11, 14, 6, 0, 0)
  });
  assert.equal(fix.lat, 23.810332);
  assert.equal(fix.lng, 90.412518);
  assert.equal(fix.accuracy, 12);
  assert.equal(fix.at, '2026-12-14T06:00:00.000Z');

  assert.equal(Core.geoFixFromPosition(null), null);
  assert.equal(Core.geoFixFromPosition({ coords: { latitude: 200, longitude: 10 } }), null);
});

test('betterFix prefers the smallest accuracy', () => {
  const a = { lat: 1, lng: 2, accuracy: 40 };
  const b = { lat: 1, lng: 2, accuracy: 8 };
  assert.equal(Core.betterFix(a, b), b);
  assert.equal(Core.betterFix(b, a), b);
  assert.equal(Core.betterFix(null, b), b);
  assert.equal(Core.betterFix(a, null), a);
});

test('accuracyBand maps raw accuracy to a visual band', () => {
  assert.equal(Core.accuracyBand(8, 15, 50), 'good');
  assert.equal(Core.accuracyBand(15, 15, 50), 'good');
  assert.equal(Core.accuracyBand(30, 15, 50), 'warn');
  assert.equal(Core.accuracyBand(90, 15, 50), 'poor');
  assert.equal(Core.accuracyBand(null, 15, 50), 'none');
  assert.equal(Core.accuracyBand(0, 15, 50), 'none');
});

test('formatters render coordinates, accuracy and map links', () => {
  assert.equal(Core.formatAccuracy(12.6), '13 m');
  assert.equal(Core.formatAccuracy(null), '');
  assert.equal(Core.formatCoords(23.810332, 90.412518), '23.810332, 90.412518');
  assert.equal(Core.formatCoords(null, null), '');
  assert.equal(Core.mapLink(23.810332, 90.412518), 'https://maps.google.com/?q=23.810332,90.412518');
  assert.equal(Core.mapLink(undefined, 5), '');
});

test('dayKey uses the local calendar day', () => {
  assert.equal(Core.dayKey(new Date(2026, 11, 14, 23, 59, 0)), '2026-12-14');
  assert.equal(Core.dayKey('2026-12-14T06:00:00.000Z').length, 10);
  assert.equal(Core.dayKey('not-a-date'), '');
  assert.equal(Core.dayKeyForOffset(Date.UTC(2026, 11, 14, 20, 0, 0), 360), '2026-12-15');
});

test('countSameDay matches only the same BP ID on the same local day', () => {
  const today = new Date(2026, 11, 14, 10, 0, 0).toISOString();
  const yesterday = new Date(2026, 11, 13, 10, 0, 0).toISOString();
  const entries = [
    { bpId: 'BP-1', capturedAt: today },
    { bpId: 'bp-1 ', capturedAt: today },
    { bpId: 'BP-1', capturedAt: yesterday },
    { bpId: 'BP-2', capturedAt: today }
  ];

  assert.equal(Core.countSameDay(entries, 'BP-1', '2026-12-14'), 2);
  assert.equal(Core.countSameDay(entries, 'BP-2', '2026-12-14'), 1);
  assert.equal(Core.countSameDay(entries, 'BP-9', '2026-12-14'), 0);
  assert.equal(Core.countSameDay(entries, '', '2026-12-14'), 0);
});

test('summarise counts totals, today and status buckets', () => {
  const today = new Date(2026, 11, 14, 10, 0, 0).toISOString();
  const older = new Date(2026, 11, 1, 10, 0, 0).toISOString();
  const summary = Core.summarise([
    { status: 'saved', capturedAt: today },
    { status: 'pending', capturedAt: today },
    { status: 'failed', capturedAt: older },
    { capturedAt: today }
  ], '2026-12-14');

  assert.deepEqual(summary, { total: 4, today: 3, saved: 1, pending: 2, failed: 1 });
});

test('sortNewestFirst does not mutate the input', () => {
  const input = [
    { id: 'old', capturedAt: '2026-12-01T00:00:00.000Z' },
    { id: 'new', capturedAt: '2026-12-14T00:00:00.000Z' }
  ];
  const sorted = Core.sortNewestFirst(input);
  assert.equal(sorted[0].id, 'new');
  assert.equal(input[0].id, 'old');
});

test('retryDelay backs off exponentially and respects the cap', () => {
  assert.equal(Core.retryDelay(0, 5000), 5000);
  assert.equal(Core.retryDelay(1, 5000), 10000);
  assert.equal(Core.retryDelay(3, 5000), 40000);
  assert.equal(Core.retryDelay(50, 5000, 60000), 60000);
});

test('isAppsScriptUrl accepts only a deployed web app URL', () => {
  const good = 'https://script.google.com/macros/s/AKfycb_x-yZ12/exec';
  assert.equal(Core.isAppsScriptUrl(good), true);
  assert.equal(Core.isAppsScriptUrl('  ' + good + '  '), true);
  assert.equal(Core.isAppsScriptUrl(good + '?a=1'), true);
  assert.equal(Core.isAppsScriptUrl('https://script.google.com/macros/s/AKfycb/exec/'), false);
  assert.equal(Core.isAppsScriptUrl('http://script.google.com/macros/s/AKfycb/exec'), false);
  assert.equal(Core.isAppsScriptUrl('https://evil.example.com/exec'), false);
  assert.equal(Core.isAppsScriptUrl(''), false);
  assert.equal(Core.isAppsScriptUrl(null), false);
});

test('buildPayload normalises the entry and keeps context out of the entry', () => {
  const entry = {
    id: 'req1',
    bpId: ' bp-9 ',
    name: '  Rahim  Store ',
    lat: 23.8103324,
    lng: 90.4125184,
    accuracy: 12.4,
    capturedAt: '2026-12-14T06:00:00.000Z'
  };
  const payload = Core.buildPayload(entry, { deviceId: 'dev1', deviceName: ' Van-2 ' });

  assert.deepEqual(payload, {
    action: 'append',
    requestId: 'req1',
    bpId: 'BP-9',
    customerName: 'Rahim Store',
    lat: 23.810332,
    lng: 90.412518,
    accuracy: 12,
    capturedAt: '2026-12-14T06:00:00.000Z',
    deviceId: 'dev1',
    deviceName: 'Van-2'
  });

  const blank = Core.buildPayload({ id: 'x', bpId: 'BP-1', name: 'A' }, {});
  assert.equal(blank.lat, null);
  assert.equal(blank.lng, null);
  assert.equal(blank.accuracy, null);
});

test('parseResponse understands JSON strings, objects and failures', () => {
  assert.deepEqual(Core.parseResponse({ ok: true, row: 42, sheet: 'Customer Locations', rows: 41 }), {
    ok: true, row: 42, sheet: 'Customer Locations', rows: 41, duplicate: false, error: ''
  });

  assert.deepEqual(Core.parseResponse('{"ok":true,"row":3}'), {
    ok: true, row: 3, sheet: '', rows: null, duplicate: false, error: ''
  });

  assert.equal(Core.parseResponse({ ok: false, error: 'invalid-bp-id' }).ok, false);
  assert.equal(Core.parseResponse({ ok: false, error: 'invalid-bp-id' }).error, 'invalid-bp-id');
  assert.equal(Core.parseResponse('').error, 'empty-response');
  assert.equal(Core.parseResponse('<html>oops</html>').ok, false);
  assert.equal(Core.parseResponse(null).error, 'bad-response');
  assert.equal(Core.parseResponse({ success: true, row: '7' }).row, 7);
});

test('csvCell quotes commas, quotes and newlines', () => {
  assert.equal(Core.csvCell('plain'), 'plain');
  assert.equal(Core.csvCell('a,b'), '"a,b"');
  assert.equal(Core.csvCell('say "hi"'), '"say ""hi"""');
  assert.equal(Core.csvCell('line1\nline2'), '"line1\nline2"');
  assert.equal(Core.csvCell(null), '');
});

test('toCsv writes one header row plus one row per entry', () => {
  const csv = Core.toCsv([
    {
      id: 'req1',
      bpId: 'BP-1',
      name: 'Rahim, Store',
      lat: 23.810332,
      lng: 90.412518,
      accuracy: 12,
      capturedAt: '2026-12-14T06:00:00.000Z',
      deviceId: 'dev1',
      deviceName: 'Van-2',
      repeat: 2,
      status: 'saved',
      row: 9
    }
  ]);
  const lines = csv.split('\r\n');

  assert.equal(lines.length, 2);
  assert.equal(lines[0].split(',').length, Core.CSV_COLUMNS.length);
  assert.match(lines[1], /BP-1/);
  assert.match(lines[1], /"Rahim, Store"/);
  assert.match(lines[1], /https:\/\/maps\.google\.com\/\?q=23\.810332,90\.412518/);
  assert.match(lines[1], /saved/);
  assert.match(lines[1], /req1/);
});

test('toCsv survives a device with no entries', () => {
  const csv = Core.toCsv([]);
  assert.equal(csv, Core.CSV_COLUMNS.join(','));
  assert.equal(Core.toCsv(null), Core.CSV_COLUMNS.join(','));
});

test('geoPermissionView asks for location while permission is undecided', () => {
  const view = Core.geoPermissionView({ supported: true, permission: 'prompt' });
  assert.equal(view.show, true);
  assert.equal(view.state, 'prompt');
  assert.equal(view.tone, 'ask');
  assert.equal(view.titleKey, 'geoAskTitle');
  assert.equal(view.actionKey, 'geoAllow');
  assert.equal(view.needsConsent, false);
  assert.equal(view.autoHelp, false, 'nothing to explain before the prompt is answered');
});

test('geoPermissionView turns red and opens the steps once location is blocked', () => {
  const view = Core.geoPermissionView({ supported: true, permission: 'denied' });
  assert.equal(view.show, true);
  assert.equal(view.state, 'denied');
  assert.equal(view.tone, 'error');
  assert.equal(view.titleKey, 'geoDeniedTitle');
  assert.equal(view.stepsKey, 'geoStepsBrowser');
  assert.equal(view.autoHelp, true, 'the operator must not have to find a "How?" link');
  assert.equal(view.needsConsent, true, 'saving without a pin must be confirmed');
});

test('geoPermissionView separates "phone location off" from "browser blocked"', () => {
  const view = Core.geoPermissionView({ supported: true, permission: 'granted', probe: 'off' });
  assert.equal(view.show, true);
  assert.equal(view.state, 'off');
  assert.equal(view.titleKey, 'gpsOffTitle');
  assert.equal(view.stepsKey, 'geoStepsDevice', 'the fix is in the phone settings, not Chrome');
  assert.equal(view.autoHelp, true);
  assert.equal(view.needsConsent, true);
});

test('geoPermissionView offers a retry, not a dead end, when a fix is slow', () => {
  const view = Core.geoPermissionView({ supported: true, permission: 'granted', probe: 'timeout' });
  assert.equal(view.state, 'timeout');
  assert.equal(view.actionKey, 'geoRetry');
  assert.equal(view.stepsKey, '');
  assert.equal(view.needsConsent, false, 'a slow sky is not the same as a missing pin');
});

test('geoPermissionView stays quiet when location is granted', () => {
  const view = Core.geoPermissionView({ supported: true, permission: 'granted' });
  assert.equal(view.show, false);
  assert.equal(view.state, 'ok');
  assert.equal(view.needsConsent, false);
});

test('geoPermissionView stays quiet when the browser has no Permissions API', () => {
  const view = Core.geoPermissionView({ supported: true, permission: 'unknown' });
  assert.equal(view.show, false, 'do not guess before the first positioning call');
  assert.equal(view.needsConsent, false);
});

test('geoPermissionView explains a device that can never give a location', () => {
  const view = Core.geoPermissionView({ supported: false, permission: 'granted' });
  assert.equal(view.show, true);
  assert.equal(view.tone, 'error');
  assert.equal(view.titleKey, 'geoUnsupportedTitle');
  assert.equal(view.actionKey, '', 'nothing to grant, so no button');
  assert.equal(view.autoHelp, false, 'no steps can fix a missing GPS chip');
});

test('geoPermissionView treats a positioning failure as unavailable', () => {
  const view = Core.geoPermissionView({ supported: true, permission: 'unavailable' });
  assert.equal(view.titleKey, 'geoUnsupportedTitle');
  assert.equal(view.needsConsent, false, "a missing GPS chip is not the operator's fault");
});

test('buildQuery flattens a payload so an older receiver still understands it', () => {
  const payload = Core.buildPayload(
    {
      id: 'REQ-9',
      bpId: 'bp-10245',
      name: 'Rahim Store',
      lat: 23.8103321,
      lng: 90.4125181,
      accuracy: 9.4,
      capturedAt: '2026-12-14T08:15:00.000Z'
    },
    { deviceId: 'cp1', deviceName: 'Van-2' }
  );

  const query = Core.buildQuery(payload);
  const params = new URLSearchParams(query);

  assert.equal(params.get('action'), 'append');
  assert.equal(params.get('bpId'), 'BP-10245');
  assert.equal(params.get('name'), 'Rahim Store', 'the flat name param the old script reads');
  assert.equal(params.get('lat'), '23.810332');
  assert.equal(params.get('lng'), '90.412518');
  assert.equal(params.get('accuracy'), '9');
  assert.equal(params.get('requestId'), 'REQ-9');
  assert.equal(params.get('deviceId'), 'cp1');
});

test('buildQuery keeps a coordinate of 0 and drops only what is truly empty', () => {
  const query = Core.buildQuery({ action: 'append', bpId: 'BP-1', lat: 0, lng: 0, accuracy: null });
  const params = new URLSearchParams(query);

  assert.equal(params.get('lat'), '0', 'the equator is not a missing value');
  assert.equal(params.get('lng'), '0');
  assert.equal(params.has('accuracy'), false);
});
