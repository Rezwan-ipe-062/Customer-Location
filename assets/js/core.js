/*!
 * Customer Plotting - pure helpers (no DOM, no network, no storage).
 * Used by the browser as window.CPLCore and by node:test as module.exports.
 */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.CPLCore = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var BP_MAX = 32;
  var NAME_MAX = 60;
  var COORD_DP = 6;

  /* ---------------------------------------------------------------- values */

  function str(value) {
    return value === null || value === undefined ? '' : String(value);
  }

  function round(value, digits) {
    var n = Number(value);
    if (!isFinite(n)) return null;
    var factor = Math.pow(10, digits === undefined ? 0 : digits);
    return Math.round(n * factor) / factor;
  }

  function normaliseBpId(raw) {
    return str(raw)
      .toUpperCase()
      .replace(/[^A-Z0-9 ._/-]/g, '')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, BP_MAX)
      .trim();
  }

  function normaliseName(raw) {
    return str(raw).replace(/\s+/g, ' ').trim().slice(0, NAME_MAX).trim();
  }

  /**
   * Returns translation keys (not sentences) so the UI can localise them.
   * @returns {{ok:boolean, errors:Object, bpId:string, name:string}}
   */
  function validateEntry(bpId, name) {
    var bp = normaliseBpId(bpId);
    var nm = normaliseName(name);
    var errors = {};

    if (!bp) {
      errors.bpId = 'bpRequired';
    } else if (bp.replace(/[^A-Z0-9]/g, '').length < 3) {
      errors.bpId = 'bpShort';
    }

    if (!nm) {
      errors.name = 'nameRequired';
    } else if (nm.length < 2) {
      errors.name = 'nameShort';
    }

    return { ok: !errors.bpId && !errors.name, errors: errors, bpId: bp, name: nm };
  }

  /* ------------------------------------------------------------ geolocation */

  function validLat(value) {
    return typeof value === 'number' && isFinite(value) && value >= -90 && value <= 90;
  }

  function validLng(value) {
    return typeof value === 'number' && isFinite(value) && value >= -180 && value <= 180;
  }

  function geoFixFromPosition(position) {
    if (!position || !position.coords) return null;
    var coords = position.coords;
    if (!validLat(coords.latitude) || !validLng(coords.longitude)) return null;
    var accuracy = Number(coords.accuracy);
    return {
      lat: round(coords.latitude, COORD_DP),
      lng: round(coords.longitude, COORD_DP),
      accuracy: isFinite(accuracy) && accuracy > 0 ? Math.round(accuracy) : null,
      at: new Date(position.timestamp || Date.now()).toISOString()
    };
  }

  function betterFix(current, candidate) {
    if (!candidate) return current;
    if (!current) return candidate;
    var a = current.accuracy === null ? Infinity : current.accuracy;
    var b = candidate.accuracy === null ? Infinity : candidate.accuracy;
    return b < a ? candidate : current;
  }

  function accuracyBand(accuracy, target, warn) {
    if (accuracy === null || accuracy === undefined || !isFinite(Number(accuracy))) return 'none';
    var value = Number(accuracy);
    if (value <= 0) return 'none';
    if (value <= target) return 'good';
    if (value <= warn) return 'warn';
    return 'poor';
  }

  function formatAccuracy(accuracy) {
    if (accuracy === null || accuracy === undefined || !isFinite(Number(accuracy))) return '';
    return Math.round(Number(accuracy)) + ' m';
  }

  function formatCoords(lat, lng) {
    if (!validLat(lat) || !validLng(lng)) return '';
    return Number(lat).toFixed(COORD_DP) + ', ' + Number(lng).toFixed(COORD_DP);
  }

  function mapLink(lat, lng) {
    if (!validLat(lat) || !validLng(lng)) return '';
    return 'https://maps.google.com/?q=' + Number(lat).toFixed(COORD_DP) + ',' + Number(lng).toFixed(COORD_DP);
  }

  /**
   * Decides what the location banner should say, given the browser's state.
   *
   * `permission` is the Permissions API answer; `probe` is what the last real
   * positioning attempt returned once permission was granted, which is the only
   * way to tell "blocked in the browser" from "the phone's own location is off".
   * Those two need completely different instructions, so they are separate states.
   *
   * `unknown` means the Permissions API is missing (older Safari): stay quiet,
   * the first positioning call reports the truth instead of guessing.
   *
   * @param {{supported?:boolean, permission?:string, probe?:string}} input
   * @returns {{show:boolean, state:string, tone:string, titleKey:string, bodyKey:string,
   *            stepsKey:string, actionKey:string, needsConsent:boolean, autoHelp:boolean}}
   */
  function geoPermissionView(input) {
    var src = input || {};
    var permission = str(src.permission) || 'unknown';
    var probe = str(src.probe);

    function view(state, tone, titleKey, bodyKey, stepsKey, actionKey, needsConsent, autoHelp) {
      return {
        show: true,
        state: state,
        tone: tone,
        titleKey: titleKey,
        bodyKey: bodyKey,
        stepsKey: stepsKey,
        actionKey: actionKey,
        needsConsent: !!needsConsent,
        autoHelp: !!autoHelp
      };
    }

    var quiet = {
      show: false,
      state: 'ok',
      tone: '',
      titleKey: '',
      bodyKey: '',
      stepsKey: '',
      actionKey: '',
      needsConsent: false,
      autoHelp: false
    };

    if (src.supported === false || permission === 'unavailable') {
      return view('unsupported', 'error', 'geoUnsupportedTitle', 'geoUnsupportedBody', '', '', false, false);
    }

    // Blocked in the browser: the app can never ask again on its own, so the
    // steps have to open by themselves or the operator is stuck.
    if (permission === 'denied') {
      return view('denied', 'error', 'geoDeniedTitle', 'geoDeniedBody', 'geoStepsBrowser', 'geoRecheck', true, true);
    }

    if (permission === 'granted' && probe === 'off') {
      return view('off', 'error', 'gpsOffTitle', 'gpsOffBody', 'geoStepsDevice', 'geoRetry', true, true);
    }

    if (probe === 'timeout') {
      return view('timeout', 'ask', 'gpsSlowTitle', 'gpsSlowBody', '', 'geoRetry', false, false);
    }

    if (permission === 'prompt') {
      return view('prompt', 'ask', 'geoAskTitle', 'geoAskBody', '', 'geoAllow', false, false);
    }

    return quiet;
  }

  /* ------------------------------------------------------------------- time */

  function pad2(value) {
    return value < 10 ? '0' + value : String(value);
  }

  /** Local calendar day of a date/ISO string, as YYYY-MM-DD. */
  function dayKey(value) {
    var date = value instanceof Date ? value : new Date(value === undefined ? Date.now() : value);
    if (isNaN(date.getTime())) return '';
    return date.getFullYear() + '-' + pad2(date.getMonth() + 1) + '-' + pad2(date.getDate());
  }

  /** Same as dayKey but for an explicit epoch + timezone offset in minutes. */
  function dayKeyForOffset(epochMs, offsetMinutes) {
    var offset = Number(offsetMinutes) || 0;
    var shifted = new Date(Number(epochMs) + offset * 60000);
    if (isNaN(shifted.getTime())) return '';
    return shifted.getUTCFullYear() + '-' + pad2(shifted.getUTCMonth() + 1) + '-' + pad2(shifted.getUTCDate());
  }

  /* ------------------------------------------------------------------ queue */

  function countSameDay(entries, bpId, key) {
    var target = normaliseBpId(bpId);
    if (!target || !key) return 0;
    var list = Array.isArray(entries) ? entries : [];
    var count = 0;
    for (var i = 0; i < list.length; i += 1) {
      var entry = list[i];
      if (!entry) continue;
      if (normaliseBpId(entry.bpId) !== target) continue;
      if (dayKey(entry.capturedAt) !== key) continue;
      count += 1;
    }
    return count;
  }

  function summarise(entries, key) {
    var list = Array.isArray(entries) ? entries : [];
    var summary = { total: list.length, today: 0, saved: 0, pending: 0, failed: 0 };
    for (var i = 0; i < list.length; i += 1) {
      var entry = list[i];
      if (!entry) continue;
      if (entry.status === 'saved') summary.saved += 1;
      else if (entry.status === 'failed') summary.failed += 1;
      else summary.pending += 1;
      if (key && dayKey(entry.capturedAt) === key) summary.today += 1;
    }
    return summary;
  }

  function sortNewestFirst(entries) {
    var list = Array.isArray(entries) ? entries.slice() : [];
    return list.sort(function (a, b) {
      var ta = new Date(a && a.capturedAt ? a.capturedAt : 0).getTime();
      var tb = new Date(b && b.capturedAt ? b.capturedAt : 0).getTime();
      return tb - ta;
    });
  }

  /** Exponential backoff in ms: 5s, 10s, 20s, ... capped at one hour. */
  function retryDelay(attempts, baseMs, maxMs) {
    var base = Number(baseMs) > 0 ? Number(baseMs) : 5000;
    var cap = Number(maxMs) > 0 ? Number(maxMs) : 3600000;
    var attempt = Math.max(0, Math.min(20, Number(attempts) || 0));
    return Math.min(cap, base * Math.pow(2, attempt));
  }

  /* -------------------------------------------------------------- transport */

  function isAppsScriptUrl(url) {
    var value = str(url).trim();
    if (!value) return false;
    return /^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec(\?[^\s]*)?$/.test(value);
  }

  function buildPayload(entry, context) {
    var source = entry || {};
    var ctx = context || {};
    return {
      action: 'append',
      requestId: str(source.id),
      bpId: normaliseBpId(source.bpId),
      customerName: normaliseName(source.name),
      lat: validLat(source.lat) ? round(source.lat, COORD_DP) : null,
      lng: validLng(source.lng) ? round(source.lng, COORD_DP) : null,
      accuracy: source.accuracy === null || source.accuracy === undefined ? null : Math.round(Number(source.accuracy)),
      capturedAt: str(source.capturedAt),
      deviceId: str(ctx.deviceId),
      deviceName: normaliseName(ctx.deviceName)
    };
  }

  /**
   * Flattens a payload into query parameters.
   *
   * The deployed receiver may predate the JSON `payload` envelope and read only
   * flat parameters, in which case a payload-only request is rejected with
   * "BP ID is required" and the entry never leaves the phone. Sending both costs
   * a few hundred bytes and keeps old and new deployments working.
   */
  function buildQuery(payload) {
    var src = payload || {};
    var pairs = [];

    function add(key, value) {
      if (value === null || value === undefined || value === '') return;
      pairs.push(encodeURIComponent(key) + '=' + encodeURIComponent(String(value)));
    }

    add('action', src.action || 'append');
    add('requestId', src.requestId);
    add('bpId', src.bpId);
    add('name', src.customerName);
    add('lat', src.lat);
    add('lng', src.lng);
    add('accuracy', src.accuracy);
    add('capturedAt', src.capturedAt);
    add('deviceId', src.deviceId);
    add('deviceName', src.deviceName);

    return pairs.join('&');
  }

  /**
   * Normalises whatever the Apps Script receiver answered.
   * @returns {{ok:boolean, row:(number|null), sheet:string, rows:(number|null), duplicate:boolean, error:string}}
   */
  function parseResponse(raw) {
    var data = raw;
    if (typeof data === 'string') {
      var text = data.trim();
      if (!text) return { ok: false, row: null, sheet: '', rows: null, duplicate: false, error: 'empty-response' };
      try {
        data = JSON.parse(text);
      } catch (error) {
        return { ok: false, row: null, sheet: '', rows: null, duplicate: false, error: text.slice(0, 160) };
      }
    }
    if (!data || typeof data !== 'object') {
      return { ok: false, row: null, sheet: '', rows: null, duplicate: false, error: 'bad-response' };
    }
    var ok = data.ok === true || data.success === true;
    var row = Number(data.row);
    var rows = Number(data.rows);
    return {
      ok: ok,
      row: isFinite(row) && row > 0 ? Math.round(row) : null,
      sheet: str(data.sheet),
      rows: isFinite(rows) && rows >= 0 ? Math.round(rows) : null,
      duplicate: data.duplicate === true,
      error: ok ? '' : str(data.error || data.message || 'rejected')
    };
  }

  /* -------------------------------------------------------------------- csv */

  var CSV_COLUMNS = [
    'Captured At',
    'BP ID',
    'Customer Name',
    'Latitude',
    'Longitude',
    'Accuracy (m)',
    'Map Link',
    'Device ID',
    'Device Name',
    'Repeat #',
    'Status',
    'Sheet Row',
    'Request ID'
  ];

  function csvCell(value) {
    var text = str(value);
    if (/[",\r\n]/.test(text)) return '"' + text.replace(/"/g, '""') + '"';
    return text;
  }

  function toCsv(entries) {
    var list = sortNewestFirst(entries);
    var lines = [CSV_COLUMNS.map(csvCell).join(',')];
    for (var i = 0; i < list.length; i += 1) {
      var entry = list[i] || {};
      lines.push([
        str(entry.capturedAt),
        str(entry.bpId),
        str(entry.name),
        validLat(entry.lat) ? Number(entry.lat).toFixed(COORD_DP) : '',
        validLng(entry.lng) ? Number(entry.lng).toFixed(COORD_DP) : '',
        entry.accuracy === null || entry.accuracy === undefined ? '' : entry.accuracy,
        mapLink(entry.lat, entry.lng),
        str(entry.deviceId),
        str(entry.deviceName),
        entry.repeat || 1,
        str(entry.status || 'pending'),
        entry.row === null || entry.row === undefined ? '' : entry.row,
        str(entry.id)
      ].map(csvCell).join(','));
    }
    return lines.join('\r\n');
  }

  return {
    BP_MAX: BP_MAX,
    NAME_MAX: NAME_MAX,
    COORD_DP: COORD_DP,
    CSV_COLUMNS: CSV_COLUMNS,
    normaliseBpId: normaliseBpId,
    normaliseName: normaliseName,
    validateEntry: validateEntry,
    round: round,
    validLat: validLat,
    validLng: validLng,
    geoFixFromPosition: geoFixFromPosition,
    betterFix: betterFix,
    accuracyBand: accuracyBand,
    formatAccuracy: formatAccuracy,
    formatCoords: formatCoords,
    mapLink: mapLink,
    geoPermissionView: geoPermissionView,
    dayKey: dayKey,
    dayKeyForOffset: dayKeyForOffset,
    countSameDay: countSameDay,
    summarise: summarise,
    sortNewestFirst: sortNewestFirst,
    retryDelay: retryDelay,
    isAppsScriptUrl: isAppsScriptUrl,
    buildPayload: buildPayload,
    buildQuery: buildQuery,
    parseResponse: parseResponse,
    csvCell: csvCell,
    toCsv: toCsv
  };
});
