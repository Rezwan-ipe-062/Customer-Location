/*!
 * Customer Plotting - UI, geolocation, offline queue and Apps Script transport.
 * Depends on assets/js/core.js (window.CPLCore) and assets/js/config.js.
 */
(function () {
  'use strict';

  var Core = window.CPLCore;
  if (!Core) return;

  var CFG = {
    ENDPOINT: '',
    TRANSPORT: 'auto',
    GEO_TIMEOUT_MS: 20000,
    GEO_TARGET_ACCURACY: 15,
    GEO_WARN_ACCURACY: 50,
    GEO_MAX_ACCURACY: 60,
    SYNC_INTERVAL_MS: 30000,
    REQUEST_TIMEOUT_MS: 20000,
    APP_VERSION: '1.0.0',
    BUILD: ''
  };
  var userCfg = window.CPL_CONFIG || {};
  Object.keys(userCfg).forEach(function (key) {
    if (userCfg[key] !== undefined && userCfg[key] !== null && userCfg[key] !== '') CFG[key] = userCfg[key];
  });

  var STORAGE_KEY = 'cp.state.v2';
  var TOAST_MS = 3600;

  /* --------------------------------------------------------------- strings */

  var I18N = {
    bn: {
      appTitle: 'কাস্টমার লোকেশন',
      skipLink: 'ফর্মে যান',
      bpLabel: 'বিপি আইডি',
      bpPh: 'যেমন BP-10245',
      nameLabel: 'কাস্টমারের নাম',
      namePh: 'দোকান বা কাস্টমারের নাম',
      gpsIdle: 'ঠিক আছে চাপলে লোকেশন নেওয়া হবে',
      gpsLocating: 'লোকেশন নেওয়া হচ্ছে…',
      gpsReady: 'লোকেশন পাওয়া গেছে',
      gpsFailed: 'লোকেশন পাওয়া যায়নি — লোকেশন ছাড়াই সেভ হবে',
      gpsDenied: 'লোকেশন অনুমতি দেওয়া হয়নি',
      gpsUnavailable: 'এই ডিভাইসে লোকেশন পাওয়া যাচ্ছে না',
      gpsTimeout: 'লোকেশন পেতে দেরি হচ্ছে, শেষ পাওয়া অবস্থান ব্যবহার হবে',
      geoAskTitle: 'লোকেশনের অনুমতি দিন',
      geoAskBody: 'প্রতিটি কাস্টমারের ম্যাপ পিন সেভ করতে লোকেশন দরকার।',
      geoDeniedTitle: 'লোকেশন বন্ধ আছে',
      geoDeniedBody: 'নিচের ধাপগুলো করুন — লোকেশন চালু হলে এই বার্তা নিজেই মুছে যাবে।',
      geoUnsupportedTitle: 'এই ডিভাইসে লোকেশন নেই',
      geoUnsupportedBody: 'ব্রাউজার লোকেশন দিতে পারছে না। এন্ট্রি শুধু নাম ও বিপি আইডি দিয়ে সেভ হবে।',
      gpsOffTitle: 'ফোনের লোকেশন বন্ধ',
      gpsOffBody: 'অনুমতি দেওয়া আছে, কিন্তু ফোনের লোকেশন সার্ভিস বন্ধ। নিচের ধাপগুলো করুন।',
      gpsSlowTitle: 'লোকেশন পেতে দেরি হচ্ছে',
      gpsSlowBody: 'খোলা জায়গায় গিয়ে আবার চেষ্টা করুন।',
      geoAllow: 'লোকেশন চালু করুন',
      geoRecheck: 'চালু করেছি, আবার দেখুন',
      geoRetry: 'আবার চেষ্টা করুন',
      geoHow: 'কীভাবে?',
      geoStepsBrowser: [
        'উপরে ডান দিকের ⋮ বাটনে চাপ দিন',
        'Settings → Site settings → Location চাপুন',
        'এই সাইট (rezwan-ipe-062.github.io) খুঁজে বের করুন',
        'Allow বেছে নিন, তারপর এই পাতায় ফিরে আসুন'
      ],
      geoStepsBrowserIos: [
        'ফোনের Settings অ্যাপ খুলুন',
        'Safari → Location বেছে নিন',
        'Allow বেছে নিন, তারপর এই পাতায় ফিরে আসুন'
      ],
      geoStepsDevice: [
        'ফোনের Settings অ্যাপ খুলুন',
        'Location চালু করুন (সবচেয়ে সহজ: উপরে থেকে নিচে টেনে Location আইকনে চাপ দিন)',
        'এই পাতায় ফিরে আসুন — বার্তা নিজেই মুছে যাবে'
      ],
      geoEnabledToast: 'লোকেশন চালু হয়েছে।',
      noGpsSaveTitle: 'লোকেশন এখনো বন্ধ',
      noGpsSaveBody: 'আগে লোকেশন চালু করলে {bp} এর ম্যাপ পিন সেভ হবে। না করলে পিন ছাড়াই সেভ হবে।',
      saveWithoutGps: 'পিন ছাড়াই সেভ করুন',
      turnOnFirst: 'আগে চালু করব',
      entriesTitle: 'আজকের এন্ট্রি',
      empty: 'এখনো কোনো এন্ট্রি নেই। উপরে প্রথম কাস্টমার যোগ করুন।',
      syncNow: 'সিংক করুন',
      footNote: 'লোকেশন শুধু এন্ট্রির সময় নেওয়া হয়। ইন্টারনেট না থাকলে এন্ট্রি ফোনে জমা থাকে, পরে নিজে থেকেই সিংক হয়।',
      settingsTitle: 'সেটিংস',
      endpointLabel: 'গুগল শিট এন্ডপয়েন্ট',
      endpointHint: 'Apps Script ওয়েব অ্যাপের /exec লিংক এখানে পেস্ট করুন',
      deviceNameLabel: 'ডিভাইসের নাম (ঐচ্ছিক)',
      deviceNamePh: 'যেমন ভ্যান-২ / রাকিব',
      testBtn: 'কানেকশন পরীক্ষা',
      saveBtn: 'সেভ',
      exportBtn: 'CSV ডাউনলোড',
      clearBtn: 'ডিভাইসের ডেটা মুছুন',
      okBtn: 'ঠিক আছে — লোকেশন সেভ করুন',
      cancelBtn: 'বাতিল',
      confirmSaveBtn: 'সেভ করুন',
      saveAnyway: 'তবুও সেভ করুন',

      bpRequired: 'বিপি আইডি লিখুন।',
      bpShort: 'বিপি আইডি খুব ছোট — অন্তত ৩টি অক্ষর/সংখ্যা দিন।',
      nameRequired: 'কাস্টমারের নাম লিখুন।',
      nameShort: 'নাম অন্তত ২ অক্ষরের হতে হবে।',

      online: 'অনলাইন',
      offline: 'অফলাইন',
      deviceFallback: 'ডিভাইস {id}',

      statusSaved: 'সেভ হয়েছে',
      statusPending: 'অপেক্ষায়',
      statusFailed: 'যায়নি',
      noGps: 'লোকেশন ছাড়া',
      repeatChip: '{n} নম্বরবার',
      rowChip: 'রো {row}',
      retryBtn: 'আবার চেষ্টা',
      deleteBtn: 'মুছুন',

      queueIdle: 'সব এন্ট্রি সেভ হয়েছে।',
      queuePending: '{n}টি এন্ট্রি অপেক্ষায় আছে।',
      queueFailed: '{n}টি এন্ট্রি যায়নি — বিবরণ দেখুন।',
      queueOffline: 'অফলাইন — এন্ট্রি ফোনে জমা থাকবে।',
      queueNoEndpoint: 'সেটিংসে গুগল শিট এন্ডপয়েন্ট দিন।',

      savedToast: 'সেভ হয়েছে।',
      addedToast: 'এন্ট্রি যোগ হয়েছে।',
      queuedToast: 'ফোনে জমা হয়েছে — সিগন্যাল পেলে শিটে যাবে।',
      syncing: 'সিংক হচ্ছে…',
      syncedToast: '{n}টি এন্ট্রি শিটে সেভ হয়েছে।',
      syncFailedToast: 'সিংক হয়নি — ইন্টারনেট বা এন্ডপয়েন্ট দেখুন।',
      exportedToast: 'CSV ডাউনলোড হচ্ছে।',
      clearedToast: 'ডিভাইসের ডেটা মোছা হয়েছে।',
      endpointSavedToast: 'সেটিংস সেভ হয়েছে।',
      endpointBad: 'এন্ডপয়েন্ট https://script.google.com/macros/s/…/exec হতে হবে।',
      errNetwork: 'নেটওয়ার্ক সমস্যা — পরে আবার চেষ্টা হবে।',
      errTimeout: 'শিট থেকে উত্তর আসেনি — পরে আবার চেষ্টা হবে।',
      errRetry: 'পাঠানো যায়নি',
      errBp: 'শিট বিপি আইডি নেয়নি (অবৈধ)।',
      errName: 'শিট কাস্টমারের নাম নেয়নি (অবৈধ)।',
      errChars: 'শিট এই লেখায় ব্যবহৃত কিছু অক্ষর নেয়নি (যেমন = বা + দিয়ে শুরু)।',
      errBusy: 'শিট এখন ব্যস্ত — পরে আবার চেষ্টা হবে।',
      testing: 'পরীক্ষা চলছে…',
      testOk: 'কানেকশন ঠিক আছে — শিট: {sheet} · {rows} রো',
      testFail: 'কানেকশন হয়নি: {reason}',
      noEndpoint: 'আগে সেটিংসে এন্ডপয়েন্ট সেভ করুন।',
      storageError: 'ফোনের স্টোরেজ পূর্ণ — পুরনো এন্ট্রি মুছে দেখুন।',

      dupeTitle: 'একই বিপি আইডি আজ আগেও এসেছে',
      dupeBody: '{bp} আজ {n} বার রেকর্ড হয়েছে। তবুও নতুন এন্ট্রি সেভ করবেন?',
      lowAccTitle: 'লোকেশনের নির্ভুলতা কম',
      lowAccBody: 'এই লোকেশনের নির্ভুলতা প্রায় {acc}। খারাপ সিগন্যালে ভুল জায়গা সেভ হতে পারে। তবুও সেভ করবেন?',
      clearTitle: 'ডিভাইসের ডেটা মুছবেন?',
      clearBody: 'এই ফোনে জমা থাকা সব এন্ট্রি মুছে যাবে। শিটে যা ইতিমধ্যে সেভ হয়েছে তা থাকবে।'
    },
    en: {
      appTitle: 'Customer Location',
      skipLink: 'Skip to form',
      bpLabel: 'BP ID',
      bpPh: 'e.g. BP-10245',
      nameLabel: 'Customer name',
      namePh: 'Shop or customer name',
      gpsIdle: 'Tap OK to capture this location',
      gpsLocating: 'Getting location…',
      gpsReady: 'Location captured',
      gpsFailed: 'No location — the entry will save without it',
      gpsDenied: 'Location permission was denied',
      gpsUnavailable: 'This device cannot provide a location',
      gpsTimeout: 'Location is slow, the last fix will be used',
      geoAskTitle: 'Allow location access',
      geoAskBody: 'Location is needed to save a map pin for every customer.',
      geoDeniedTitle: 'Location is blocked',
      geoDeniedBody: 'Follow the steps below — this notice clears itself once location is on.',
      geoUnsupportedTitle: 'This device has no location',
      geoUnsupportedBody: 'The browser cannot provide a location. Entries will save with only the BP ID and name.',
      gpsOffTitle: 'Phone location is off',
      gpsOffBody: 'Access is granted, but the phone’s location service is switched off. Follow the steps below.',
      gpsSlowTitle: 'Location is taking too long',
      gpsSlowBody: 'Try again from an open area with a clearer sky view.',
      geoAllow: 'Turn on location',
      geoRecheck: 'I turned it on — check again',
      geoRetry: 'Try again',
      geoHow: 'How?',
      geoStepsBrowser: [
        'Tap the ⋮ menu at the top right',
        'Open Settings → Site settings → Location',
        'Find this site (rezwan-ipe-062.github.io)',
        'Choose Allow, then come back to this page'
      ],
      geoStepsBrowserIos: [
        'Open the phone’s Settings app',
        'Go to Safari → Location',
        'Choose Allow, then come back to this page'
      ],
      geoStepsDevice: [
        'Open the phone’s Settings app',
        'Turn Location on (quickest: swipe down and tap the Location tile)',
        'Come back to this page — the notice clears itself'
      ],
      geoEnabledToast: 'Location is on.',
      noGpsSaveTitle: 'Location is still off',
      noGpsSaveBody: 'Turn location on first and {bp} gets a map pin. Otherwise it saves without one.',
      saveWithoutGps: 'Save without a pin',
      turnOnFirst: 'Turn it on first',
      entriesTitle: "Today's entries",
      empty: 'No entries yet. Add your first customer above.',
      syncNow: 'Sync now',
      footNote: 'Location is only read when you save an entry. Without a signal entries stay on the phone and sync automatically later.',
      settingsTitle: 'Settings',
      endpointLabel: 'Google Sheet endpoint',
      endpointHint: 'Paste the /exec URL of the Apps Script web app',
      deviceNameLabel: 'Device name (optional)',
      deviceNamePh: 'e.g. Van-2 / Rakib',
      testBtn: 'Test connection',
      saveBtn: 'Save',
      exportBtn: 'Download CSV',
      clearBtn: 'Clear device data',
      okBtn: 'OK — save location',
      cancelBtn: 'Cancel',
      confirmSaveBtn: 'Save',
      saveAnyway: 'Save anyway',

      bpRequired: 'Enter the BP ID.',
      bpShort: 'BP ID is too short — use at least 3 letters or digits.',
      nameRequired: 'Enter the customer name.',
      nameShort: 'Name must be at least 2 characters.',

      online: 'Online',
      offline: 'Offline',
      deviceFallback: 'Device {id}',

      statusSaved: 'Saved',
      statusPending: 'Queued',
      statusFailed: 'Rejected',
      noGps: 'No GPS',
      repeatChip: 'repeat #{n}',
      rowChip: 'row {row}',
      retryBtn: 'Retry',
      deleteBtn: 'Delete',

      queueIdle: 'Everything is saved.',
      queuePending: '{n} entry(ies) queued.',
      queueFailed: '{n} entry(ies) rejected — see details.',
      queueOffline: 'Offline — entries stay on the phone.',
      queueNoEndpoint: 'Add the Google Sheet endpoint in Settings.',

      savedToast: 'Saved.',
      addedToast: 'Entry added.',
      queuedToast: 'Stored on the phone — it will sync when there is a signal.',
      syncing: 'Syncing…',
      syncedToast: '{n} entry(ies) saved to the sheet.',
      syncFailedToast: 'Sync failed — check the network or the endpoint.',
      exportedToast: 'Downloading CSV.',
      clearedToast: 'Device data cleared.',
      endpointSavedToast: 'Settings saved.',
      endpointBad: 'The endpoint must look like https://script.google.com/macros/s/…/exec.',
      errNetwork: 'Network problem — it will retry later.',
      errTimeout: 'No answer from the sheet — it will retry later.',
      errRetry: 'Could not send',
      errBp: 'The sheet rejected the BP ID (invalid).',
      errName: 'The sheet rejected the customer name (invalid).',
      errChars: 'The sheet rejected some characters (such as a leading = or +).',
      errBusy: 'The sheet was busy — it will retry later.',
      testing: 'Testing…',
      testOk: 'Connected: "{sheet}" · {rows} rows',
      testFail: 'Connection failed: {reason}',
      noEndpoint: 'Save the endpoint in Settings first.',
      storageError: 'Phone storage is full — delete some old entries.',

      dupeTitle: 'This BP ID was already recorded today',
      dupeBody: '{bp} was recorded {n} time(s) today. Save another entry anyway?',
      lowAccTitle: 'Low location accuracy',
      lowAccBody: 'Accuracy is about {acc}. The pin may land in the wrong place. Save anyway?',
      clearTitle: 'Clear device data?',
      clearBody: 'Every entry stored on this phone is removed. Rows already in the sheet stay.'
    }
  };

  /* ----------------------------------------------------------------- state */

  var state = loadState();
  var busy = false;
  var syncing = false;
  var syncTimer = null;
  var toastTimer = null;
  var gpsState = { status: 'idle', fix: null, note: '' };
  var geoState = { supported: true, permission: 'unknown', probe: '', stepsOpen: false, autoOpened: false };
  var prewarm = { fix: null, at: 0 };

  function newId() {
    try {
      if (window.crypto && typeof window.crypto.randomUUID === 'function') {
        return window.crypto.randomUUID().replace(/-/g, '').slice(0, 20);
      }
    } catch (error) {
      /* fall through */
    }
    return 'cp' + Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
  }

  function freshState() {
    return {
      version: 2,
      lang: 'bn',
      endpoint: '',
      deviceId: 'cp' + newId().slice(0, 10),
      deviceName: '',
      entries: []
    };
  }

  function loadState() {
    var base = freshState();
    var raw = null;
    try {
      raw = window.localStorage ? window.localStorage.getItem(STORAGE_KEY) : null;
    } catch (error) {
      raw = null;
    }
    if (!raw) return base;

    try {
      var parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') return base;
      base.lang = parsed.lang === 'en' ? 'en' : 'bn';
      base.endpoint = typeof parsed.endpoint === 'string' ? parsed.endpoint : '';
      base.deviceId = typeof parsed.deviceId === 'string' && parsed.deviceId ? parsed.deviceId : base.deviceId;
      base.deviceName = typeof parsed.deviceName === 'string' ? parsed.deviceName : '';
      if (Array.isArray(parsed.entries)) {
        base.entries = parsed.entries
          .filter(function (entry) {
            return entry && typeof entry === 'object' && entry.bpId;
          })
          .map(function (entry) {
            return {
              id: String(entry.id || newId()),
              bpId: Core.normaliseBpId(entry.bpId),
              name: Core.normaliseName(entry.name),
              lat: Core.validLat(entry.lat) ? Number(entry.lat) : null,
              lng: Core.validLng(entry.lng) ? Number(entry.lng) : null,
              accuracy: entry.accuracy === null || entry.accuracy === undefined ? null : Math.round(Number(entry.accuracy)),
              capturedAt: String(entry.capturedAt || new Date().toISOString()),
              deviceId: String(entry.deviceId || base.deviceId),
              deviceName: Core.normaliseName(entry.deviceName || base.deviceName),
              repeat: Number(entry.repeat) > 0 ? Math.round(Number(entry.repeat)) : 1,
              status: entry.status === 'saved' ? 'saved' : entry.status === 'failed' ? 'failed' : 'pending',
              row: Number(entry.row) > 0 ? Math.round(Number(entry.row)) : null,
              error: typeof entry.error === 'string' ? entry.error : '',
              attempts: Math.max(0, Math.round(Number(entry.attempts) || 0)),
              nextRetryAt: Math.max(0, Number(entry.nextRetryAt) || 0)
            };
          });
      }
    } catch (error) {
      return base;
    }
    return base;
  }

  function saveState() {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      return true;
    } catch (error) {
      toast(t('storageError'), 'error');
      return false;
    }
  }

  function hasStoredState() {
    try {
      return !!window.localStorage.getItem(STORAGE_KEY);
    } catch (error) {
      return false;
    }
  }

  /* --------------------------------------------------------------- elements */

  var $ = function (id) {
    return document.getElementById(id);
  };

  var el = {
    form: $('entryForm'),
    bpId: $('bpId'),
    bpError: $('bpIdError'),
    name: $('custName'),
    nameError: $('custNameError'),
    dupWarn: $('dupWarn'),
    submitBtn: $('submitBtn'),
    submitLabel: $('submitLabel'),
    spinner: $('submitBtn') ? $('submitBtn').querySelector('.spinner') : null,
    formMsg: $('formMsg'),
    gpsPanel: $('gpsPanel'),
    gpsTitle: $('gpsTitle'),
    gpsDetail: $('gpsDetail'),
    gpsBadge: $('gpsBadge'),
    geoBanner: $('geoBanner'),
    geoBannerTitle: $('geoBannerTitle'),
    geoBannerBody: $('geoBannerBody'),
    geoHelp: $('geoHelp'),
    geoAllowBtn: $('geoAllowBtn'),
    geoHowBtn: $('geoHowBtn'),
    entries: $('entries'),
    emptyState: $('emptyState'),
    todayCount: $('todayCount'),
    queueState: $('queueState'),
    syncBtn: $('syncBtn'),
    footNote: $('footNote'),
    deviceLabel: $('deviceLabel'),
    netPill: $('netPill'),
    netText: $('netText'),
    langBtn: $('langBtn'),
    settingsBtn: $('settingsBtn'),
    settingsDialog: $('settingsDialog'),
    settingsClose: $('settingsClose'),
    endpointInput: $('endpointInput'),
    endpointState: $('endpointState'),
    deviceNameInput: $('deviceNameInput'),
    testBtn: $('testBtn'),
    saveSettingsBtn: $('saveSettingsBtn'),
    exportBtn: $('exportBtn'),
    clearBtn: $('clearBtn'),
    buildInfo: $('buildInfo'),
    confirmDialog: $('confirmDialog'),
    confirmTitle: $('confirmTitle'),
    confirmBody: $('confirmBody'),
    confirmCancel: $('confirmCancel'),
    confirmOk: $('confirmOk'),
    toast: $('toast')
  };

  /* ---------------------------------------------------------------- helpers */

  function t(key, vars) {
    var table = I18N[state.lang] || I18N.bn;
    var text = table[key];
    if (text === undefined) text = I18N.bn[key];
    if (text === undefined) return key;
    if (!vars) return text;
    return text.replace(/\{(\w+)\}/g, function (match, name) {
      return vars[name] !== undefined ? vars[name] : match;
    });
  }

  /** Like t(), but for the multi-line guidance lists. Never throws on a miss. */
  function tList(key) {
    var table = I18N[state.lang] || I18N.bn;
    var value = table[key];
    if (value === undefined) value = I18N.bn[key];
    if (!value) return [];
    return Array.isArray(value) ? value.slice() : [String(value)];
  }

  function endpointUrl() {
    var value = (state.endpoint || CFG.ENDPOINT || '').trim();
    return Core.isAppsScriptUrl(value) ? value : '';
  }

  function toast(message, tone) {
    if (!el.toast) return;
    el.toast.textContent = message;
    el.toast.setAttribute('data-tone', tone || 'info');
    el.toast.classList.add('is-on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      el.toast.classList.remove('is-on');
    }, TOAST_MS);
  }

  function setFormMsg(message, tone) {
    if (!el.formMsg) return;
    el.formMsg.textContent = message || '';
    if (tone) el.formMsg.setAttribute('data-tone', tone);
    else el.formMsg.removeAttribute('data-tone');
  }

  function setBusy(value) {
    busy = value;
    if (el.submitBtn) el.submitBtn.disabled = value;
    if (el.spinner) el.spinner.hidden = !value;
    if (el.form) el.form.setAttribute('aria-busy', value ? 'true' : 'false');
  }

  function showDialog(dialog) {
    if (!dialog) return;
    if (typeof dialog.showModal === 'function') {
      if (!dialog.open) dialog.showModal();
    } else {
      dialog.setAttribute('open', 'open');
    }
  }

  function hideDialog(dialog) {
    if (!dialog) return;
    if (typeof dialog.close === 'function' && dialog.open) dialog.close();
    else dialog.removeAttribute('open');
  }

  function confirmAction(options) {
    var opts = options || {};
    return new Promise(function (resolve) {
      var dialog = el.confirmDialog;
      if (!dialog) {
        resolve(window.confirm(opts.body || opts.title || ''));
        return;
      }
      el.confirmTitle.textContent = opts.title || '';
      el.confirmBody.textContent = opts.body || '';
      el.confirmOk.textContent = opts.ok || t('confirmSaveBtn');
      el.confirmCancel.textContent = opts.cancel || t('cancelBtn');

      var settled = false;

      function cleanup() {
        el.confirmOk.removeEventListener('click', onOk);
        el.confirmCancel.removeEventListener('click', onCancel);
        dialog.removeEventListener('cancel', onCancel);
        dialog.removeEventListener('close', onClose);
      }

      function finish(value) {
        if (settled) return;
        settled = true;
        cleanup();
        hideDialog(dialog);
        resolve(value);
      }

      function onOk() {
        finish(true);
      }

      function onCancel(event) {
        if (event && typeof event.preventDefault === 'function') event.preventDefault();
        finish(false);
      }

      function onClose() {
        finish(false);
      }

      el.confirmOk.addEventListener('click', onOk);
      el.confirmCancel.addEventListener('click', onCancel);
      dialog.addEventListener('cancel', onCancel);
      dialog.addEventListener('close', onClose);
      showDialog(dialog);
    });
  }

  /* ---------------------------------------------------------------- i18n */

  function applyLang() {
    document.documentElement.setAttribute('lang', state.lang === 'en' ? 'en' : 'bn');

    var nodes = document.querySelectorAll('[data-i18n]');
    for (var i = 0; i < nodes.length; i += 1) {
      var key = nodes[i].getAttribute('data-i18n');
      var value = t(key);
      if (value && value !== key) nodes[i].textContent = value;
    }

    var placeholders = document.querySelectorAll('[data-i18n-ph]');
    for (var j = 0; j < placeholders.length; j += 1) {
      var phKey = placeholders[j].getAttribute('data-i18n-ph');
      var phValue = t(phKey);
      if (phValue && phValue !== phKey) placeholders[j].setAttribute('placeholder', phValue);
    }

    if (el.langBtn) el.langBtn.textContent = state.lang === 'bn' ? 'EN' : 'বাংলা';
    if (el.langBtn) el.langBtn.setAttribute('aria-label', state.lang === 'bn' ? 'Switch to English' : 'বাংলায় দেখুন');
    if (el.settingsBtn) el.settingsBtn.setAttribute('aria-label', t('settingsTitle'));
    if (el.settingsClose) el.settingsClose.setAttribute('aria-label', t('cancelBtn'));
    if (el.submitLabel) el.submitLabel.textContent = t('okBtn');
    if (el.syncBtn) el.syncBtn.textContent = t('syncNow');
    if (el.footNote) el.footNote.textContent = t('footNote');
    if (el.emptyState) el.emptyState.textContent = t('empty');

    renderDevice();
    renderNet();
    renderGps();
    renderGeoBanner();
  }

  /* --------------------------------------------------------------- render */

  function renderDevice() {
    if (!el.deviceLabel) return;
    var name = Core.normaliseName(state.deviceName);
    el.deviceLabel.textContent = name || t('deviceFallback', { id: state.deviceId.slice(-4) });
  }

  function renderNet() {
    var online = navigator.onLine !== false;
    if (el.netPill) el.netPill.setAttribute('data-state', online ? 'online' : 'offline');
    if (el.netText) el.netText.textContent = online ? t('online') : t('offline');
  }

  function renderGps() {
    if (!el.gpsPanel) return;
    var status = gpsState.status;
    var fix = gpsState.fix;
    var band = 'idle';
    var title = t('gpsIdle');
    var detail = '';
    var badge = '';

    if (status === 'locating') {
      band = 'locating';
      title = t('gpsLocating');
      if (fix) {
        band = Core.accuracyBand(fix.accuracy, CFG.GEO_TARGET_ACCURACY, CFG.GEO_WARN_ACCURACY);
        detail = Core.formatCoords(fix.lat, fix.lng);
        badge = Core.formatAccuracy(fix.accuracy);
      }
    } else if (status === 'ready' && fix) {
      band = Core.accuracyBand(fix.accuracy, CFG.GEO_TARGET_ACCURACY, CFG.GEO_WARN_ACCURACY);
      title = t('gpsReady');
      detail = Core.formatCoords(fix.lat, fix.lng);
      badge = Core.formatAccuracy(fix.accuracy);
    } else if (status === 'failed') {
      band = 'failed';
      title = t('gpsFailed');
      detail = gpsState.note ? t(gpsState.note) : '';
    } else if (geoState.permission === 'denied') {
      band = 'failed';
      title = t('gpsFailed');
      detail = t('gpsDenied');
    } else if (geoState.probe === 'off') {
      band = 'failed';
      title = t('gpsOffTitle');
      detail = t('gpsOffBody');
    } else if (geoState.permission === 'unavailable' || geoState.supported === false) {
      band = 'failed';
      title = t('gpsFailed');
      detail = t('gpsUnavailable');
    }

    el.gpsPanel.setAttribute('data-band', band);
    if (el.gpsTitle) el.gpsTitle.textContent = title;
    if (el.gpsDetail) el.gpsDetail.textContent = detail;
    if (el.gpsBadge) {
      el.gpsBadge.textContent = badge;
      el.gpsBadge.hidden = !badge;
    }
  }

  function entryTime(iso) {
    var date = new Date(iso);
    if (isNaN(date.getTime())) return '';
    try {
      return date.toLocaleTimeString(state.lang === 'bn' ? 'bn-BD' : 'en-GB', {
        hour: '2-digit',
        minute: '2-digit',
        hour12: false
      });
    } catch (error) {
      return pad2(date.getHours()) + ':' + pad2(date.getMinutes());
    }
  }

  function pad2(value) {
    return value < 10 ? '0' + value : String(value);
  }

  function chip(text, status) {
    var span = document.createElement('span');
    span.className = 'chip';
    span.setAttribute('data-status', status);
    span.textContent = text;
    return span;
  }

  function statusChip(entry) {
    var label = entry.status === 'saved' ? t('statusSaved') : entry.status === 'failed' ? t('statusFailed') : t('statusPending');
    if (entry.status === 'saved' && entry.row) label += ' · ' + t('rowChip', { row: entry.row });
    return chip(label, entry.status);
  }

  function renderEntries() {
    if (!el.entries) return;
    var todayKey = Core.dayKey(Date.now());
    var summary = Core.summarise(state.entries, todayKey);
    var list = Core.sortNewestFirst(state.entries);

    el.entries.textContent = '';
    for (var i = 0; i < list.length; i += 1) {
      el.entries.appendChild(buildRow(list[i]));
    }

    if (el.emptyState) el.emptyState.hidden = list.length > 0;
    if (el.todayCount) el.todayCount.textContent = String(summary.today);
    renderQueue();
  }

  function buildRow(entry) {
    var item = document.createElement('li');
    item.className = 'entry';
    item.setAttribute('data-status', entry.status);
    item.setAttribute('data-id', entry.id);

    var main = document.createElement('div');
    main.className = 'entry-main';

    var bp = document.createElement('span');
    bp.className = 'entry-bp';
    bp.textContent = entry.bpId;
    main.appendChild(bp);

    var name = document.createElement('span');
    name.className = 'entry-name';
    name.textContent = entry.name;
    main.appendChild(name);
    item.appendChild(main);

    var meta = document.createElement('div');
    meta.className = 'entry-meta';

    var time = document.createElement('span');
    time.className = 'entry-time';
    time.textContent = entryTime(entry.capturedAt);
    meta.appendChild(time);

    var geo = document.createElement('span');
    geo.className = 'entry-geo';
    geo.textContent = Core.validLat(entry.lat) && Core.validLng(entry.lng)
      ? Core.formatCoords(entry.lat, entry.lng) + (entry.accuracy ? ' · ' + Core.formatAccuracy(entry.accuracy) : '')
      : t('noGps');
    meta.appendChild(geo);
    item.appendChild(meta);

    var foot = document.createElement('div');
    foot.className = 'entry-foot';
    foot.appendChild(statusChip(entry));

    if (entry.repeat > 1) foot.appendChild(chip(t('repeatChip', { n: entry.repeat }), 'repeat'));

    if (entry.status !== 'saved') {
      var retry = document.createElement('button');
      retry.type = 'button';
      retry.className = 'link-btn';
      retry.setAttribute('data-action', 'retry');
      retry.textContent = t('retryBtn');
      foot.appendChild(retry);
    }

    var remove = document.createElement('button');
    remove.type = 'button';
    remove.className = 'link-btn link-danger';
    remove.setAttribute('data-action', 'delete');
    remove.textContent = t('deleteBtn');
    foot.appendChild(remove);

    item.appendChild(foot);

    if (entry.error) {
      var error = document.createElement('p');
      error.className = 'entry-error';
      error.textContent = entry.error;
      item.appendChild(error);
    }

    return item;
  }

  function renderQueue() {
    if (!el.queueState) return;
    var summary = Core.summarise(state.entries, Core.dayKey(Date.now()));
    var endpointReady = !!endpointUrl();
    var text;

    if (!state.entries.length) text = t('queueIdle');
    else if (navigator.onLine === false) text = t('queueOffline');
    else if (!endpointReady) text = t('queueNoEndpoint');
    else if (summary.pending > 0) text = t('queuePending', { n: summary.pending });
    else if (summary.failed > 0) text = t('queueFailed', { n: summary.failed });
    else text = t('queueIdle');

    el.queueState.textContent = text;
    el.queueState.setAttribute('data-tone', summary.failed > 0 ? 'error' : summary.pending > 0 ? 'pending' : 'ok');
    if (el.syncBtn) el.syncBtn.disabled = syncing || !state.entries.length;
  }

  /* ------------------------------------------------------------------ GPS */

  /* ------------------------------------------------------ GPS permission */

  var PREWARM_MS = 120000;

  function geoSupported() {
    return !!(navigator.geolocation && typeof navigator.geolocation.getCurrentPosition === 'function');
  }

  function permissionQuery() {
    if (!navigator.permissions || typeof navigator.permissions.query !== 'function') return null;
    try {
      return navigator.permissions.query({ name: 'geolocation' });
    } catch (error) {
      return null;
    }
  }

  function isIos() {
    return /iphone|ipad|ipod/i.test(navigator.userAgent || '');
  }

  function setGeoState(patch) {
    if (patch.permission !== undefined) geoState.permission = patch.permission || 'unknown';
    if (patch.probe !== undefined) geoState.probe = patch.probe || '';
    if (patch.supported !== undefined) geoState.supported = !!patch.supported;
    renderGeoBanner();
    renderGps();
  }

  function geoView() {
    return Core.geoPermissionView({
      supported: geoState.supported,
      permission: geoState.permission,
      probe: geoState.probe
    });
  }

  /**
   * Draws the banner and, when location is broken, opens the steps by itself —
   * the operator should not have to discover a "How?" link while standing in
   * a field.
   */
  function renderGeoBanner() {
    if (!el.geoBanner) return;
    var view = geoView();
    var wasHidden = el.geoBanner.hidden;

    el.geoBanner.hidden = !view.show;
    if (!view.show) {
      geoState.autoOpened = false;
      return;
    }

    el.geoBanner.setAttribute('data-tone', view.tone);
    el.geoBanner.setAttribute('data-state', view.state);
    if (el.geoBannerTitle) el.geoBannerTitle.textContent = t(view.titleKey);
    if (el.geoBannerBody) el.geoBannerBody.textContent = t(view.bodyKey);

    if (el.geoAllowBtn) {
      el.geoAllowBtn.hidden = !view.actionKey;
      el.geoAllowBtn.textContent = view.actionKey ? t(view.actionKey) : '';
    }

    renderGeoSteps(view);

    if (el.geoHowBtn) el.geoHowBtn.hidden = !view.stepsKey;

    // Bring the guidance into view the first time it appears, so a phone left
    // scrolled to the form still sees it.
    if (wasHidden && view.autoHelp && !geoState.autoOpened) {
      geoState.autoOpened = true;
      if (typeof el.geoBanner.scrollIntoView === 'function') {
        try {
          el.geoBanner.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        } catch (error) {
          el.geoBanner.scrollIntoView(false);
        }
      }
    }
  }

  /** Builds the numbered steps for the current platform and language. */
  function renderGeoSteps(view) {
    if (!el.geoHelp) return;

    var key = view.stepsKey;
    if (!key) {
      el.geoHelp.hidden = true;
      el.geoHelp.textContent = '';
      return;
    }

    var steps = tList(key);
    if (!steps.length) {
      // iOS and Android take different routes to the same switch.
      if (key === 'geoStepsBrowser' && isIos()) steps = tList('geoStepsBrowserIos');
    }
    if (!steps.length) {
      el.geoHelp.hidden = true;
      return;
    }

    el.geoHelp.textContent = '';
    steps.forEach(function (text) {
      var li = document.createElement('li');
      li.textContent = text;
      el.geoHelp.appendChild(li);
    });
    el.geoHelp.hidden = !view.autoHelp && !geoState.stepsOpen;
  }

  function toggleGeoSteps() {
    if (!el.geoHelp) return;
    geoState.stepsOpen = el.geoHelp.hidden;
    el.geoHelp.hidden = !geoState.stepsOpen;
  }

  /** Async, cached uptime-style check kept out of the permission pipeline. */
  function currentPermission() {
    var query = permissionQuery();
    if (!query || typeof query.then !== 'function') return Promise.resolve('unknown');
    return query.then(function (status) {
      return status && status.state ? status.state : 'unknown';
    }).catch(function () {
      return 'unknown';
    });
  }

  /** Reacts the moment the operator allows location in browser settings. */
  function watchGeoPermission() {
    var query = permissionQuery();
    if (!query || typeof query.then !== 'function') return;
    query.then(function (status) {
      status.onchange = function () {
        setGeoState({ permission: status.state, probe: '' });
        if (status.state === 'granted') {
          toast(t('geoEnabledToast'), 'ok');
          prewarmFix();
        }
      };
    }).catch(function () {
      /* older browsers: no change events */
    });
  }

  /**
   * Asks for permission and resolves with the first usable fix.
   *
   * Error codes matter: 1 means the browser blocked us (nothing to do but send
   * them to settings), while 2/3 mean permission is fine and the phone's own
   * location service is the problem. They get different instructions, so they
   * must not be collapsed into one state.
   */
  function askGeoPermission() {
    if (!geoSupported()) {
      setGeoState({ supported: false, permission: 'unavailable' });
      return Promise.resolve(false);
    }

    return new Promise(function (resolve) {
      navigator.geolocation.getCurrentPosition(function (position) {
        var fix = Core.geoFixFromPosition(position);
        if (fix) {
          prewarm = { fix: fix, at: Date.now() };
          if (gpsState.status !== 'locating') {
            gpsState = { status: 'ready', fix: fix, note: '' };
          }
        }
        setGeoState({ supported: true, permission: 'granted', probe: '' });
        resolve(true);
      }, function (error) {
        var code = error && error.code;
        if (code === 1) setGeoState({ permission: 'denied', probe: '' });
        else if (code === 2) setGeoState({ permission: 'granted', probe: 'off' });
        else setGeoState({ permission: geoState.permission, probe: 'timeout' });
        resolve(false);
      }, { enableHighAccuracy: true, timeout: CFG.GEO_TIMEOUT_MS, maximumAge: 60000 });
    });
  }

  /** Keeps a recent fix ready so saving does not have to wait for the GPS. */
  function prewarmFix() {
    if (!geoSupported()) return;
    navigator.geolocation.getCurrentPosition(function (position) {
      var fix = Core.geoFixFromPosition(position);
      if (!fix) return;
      prewarm = { fix: fix, at: Date.now() };
      if (geoState.probe) setGeoState({ probe: '' });
      if (gpsState.status === 'idle') {
        gpsState = { status: 'ready', fix: fix, note: '' };
        renderGps();
      }
    }, function (error) {
      // A save will report the real error; here we only need to notice that the
      // phone's location service is switched off so the banner can say so.
      if (error && error.code === 2) setGeoState({ permission: 'granted', probe: 'off' });
    }, { enableHighAccuracy: true, timeout: CFG.GEO_TIMEOUT_MS, maximumAge: 60000 });
  }

  /**
   * Runs whenever the app regains focus: the operator has normally just been in
   * the phone's or the browser's settings, so this is the moment to notice that
   * location works again and clear the banner without them doing anything.
   */
  function recheckGeo(options) {
    if (!geoSupported()) return Promise.resolve(false);
    var quiet = options && options.quiet;

    return currentPermission().then(function (permission) {
      if (permission === 'denied') {
        setGeoState({ permission: 'denied', probe: '' });
        return false;
      }

      setGeoState({ permission: permission === 'unknown' ? geoState.permission : permission });

      return new Promise(function (resolve) {
        navigator.geolocation.getCurrentPosition(function (position) {
          var fix = Core.geoFixFromPosition(position);
          if (fix) {
            prewarm = { fix: fix, at: Date.now() };
            if (gpsState.status === 'idle') gpsState = { status: 'ready', fix: fix, note: '' };
          }
          var wasBroken = geoState.probe === 'off' || geoState.permission === 'denied';
          setGeoState({ supported: true, permission: 'granted', probe: '' });
          if (wasBroken && !quiet) toast(t('geoEnabledToast'), 'ok');
          resolve(true);
        }, function (error) {
          var code = error && error.code;
          if (code === 1) setGeoState({ permission: 'denied', probe: '' });
          else setGeoState({ permission: 'granted', probe: 'off' });
          resolve(false);
        }, { enableHighAccuracy: true, timeout: Math.min(CFG.GEO_TIMEOUT_MS, 8000), maximumAge: 0 });
      });
    });
  }

  /** The banner's primary button, routed by the state it is showing. */
  function onGeoAction() {
    var view = geoView();

    if (view.state === 'prompt') {
      askGeoPermission().then(function (granted) {
        if (granted) toast(t('geoEnabledToast'), 'ok');
        else if (el.geoHelp) {
          geoState.stepsOpen = true;
          el.geoHelp.hidden = false;
        }
      });
      return;
    }

    // Blocked or device-off: try once, then make sure the steps are visible.
    recheckGeo().then(function (ok) {
      if (ok) return;
      geoState.stepsOpen = true;
      if (el.geoHelp) el.geoHelp.hidden = false;
    });
  }

  function initGeo() {
    geoState.supported = geoSupported();
    if (!geoState.supported) {
      setGeoState({ permission: 'unavailable' });
      return;
    }

    watchGeoPermission();

    currentPermission().then(function (permission) {
      setGeoState({ permission: permission });
      if (permission === 'granted') prewarmFix();
      else if (permission === 'prompt') askGeoPermission();
    });

    // Coming back from settings is the single most likely recovery moment.
    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'visible') recheckGeo({ quiet: true });
    });
    window.addEventListener('focus', function () {
      recheckGeo({ quiet: true });
    });
  }

  function requestFix() {
    return new Promise(function (resolve) {
      if (!navigator.geolocation) {
        gpsState = { status: 'failed', fix: null, note: 'gpsUnavailable' };
        renderGps();
        resolve(null);
        return;
      }

      var fresh = prewarm.fix && (Date.now() - prewarm.at) < PREWARM_MS;
      var best = fresh ? prewarm.fix : null;
      var settled = false;
      var watchId = null;
      var timer = null;

      function finish(note) {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        if (watchId !== null && navigator.geolocation.clearWatch) {
          try {
            navigator.geolocation.clearWatch(watchId);
          } catch (error) {
            /* ignore */
          }
        }
        if (best) {
          gpsState = { status: 'ready', fix: best, note: note || '' };
        } else {
          gpsState = { status: 'failed', fix: null, note: note || 'gpsUnavailable' };
        }
        renderGps();
        resolve(best);
      }

      if (best && best.accuracy !== null && best.accuracy <= CFG.GEO_TARGET_ACCURACY) {
        // A recent fix from the prewarm is already good enough: no waiting.
        finish('');
        return;
      }

      timer = setTimeout(function () {
        finish(best ? 'gpsTimeout' : 'gpsTimeout');
      }, CFG.GEO_TIMEOUT_MS);

      try {
        watchId = navigator.geolocation.watchPosition(function (position) {
          var fix = Core.geoFixFromPosition(position);
          if (!fix) return;
          var previous = best;
          best = Core.betterFix(best, fix);
          if (best !== previous) {
            gpsState = { status: 'locating', fix: best, note: '' };
            renderGps();
          }
          if (best && best.accuracy !== null && best.accuracy <= CFG.GEO_TARGET_ACCURACY) finish('');
        }, function (error) {
          var code = error && error.code;
          if (code === 1) setGeoState({ permission: 'denied', probe: '' });
          else if (code === 2) setGeoState({ permission: 'granted', probe: 'off' });
          var note = code === 1 ? 'gpsDenied' : code === 2 ? 'gpsOffTitle' : 'gpsTimeout';
          finish(note);
        }, {
          enableHighAccuracy: true,
          timeout: CFG.GEO_TIMEOUT_MS,
          maximumAge: 0
        });
      } catch (error) {
        finish('gpsUnavailable');
      }
    });
  }

  /* ------------------------------------------------------------ transport */

  function jsonpSend(payload) {
    return new Promise(function (resolve, reject) {
      var endpoint = endpointUrl();
      if (!endpoint) {
        reject(new Error('no-endpoint'));
        return;
      }

      var callbackName = 'cpCb' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
      var script = document.createElement('script');
      var finished = false;
      var timer = setTimeout(function () {
        done(new Error('timeout'));
      }, CFG.REQUEST_TIMEOUT_MS);

      function done(error, data) {
        if (finished) return;
        finished = true;
        clearTimeout(timer);
        try {
          delete window[callbackName];
        } catch (cleanupError) {
          window[callbackName] = undefined;
        }
        if (script.parentNode) script.parentNode.removeChild(script);
        if (error) reject(error);
        else resolve(data);
      }

      window[callbackName] = function (data) {
        done(null, data);
      };

      script.onerror = function () {
        done(new Error('network'));
      };

      var joiner = endpoint.indexOf('?') === -1 ? '?' : '&';
      script.src = endpoint + joiner +
        'callback=' + callbackName +
        '&' + Core.buildQuery(payload) +
        '&payload=' + encodeURIComponent(JSON.stringify(payload));

      (document.head || document.documentElement).appendChild(script);
    });
  }

  function postSend(payload) {
    var endpoint = endpointUrl();
    if (!endpoint) return Promise.reject(new Error('no-endpoint'));
    return fetch(endpoint, {
      method: 'POST',
      mode: 'no-cors',
      cache: 'no-store',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(payload)
    }).then(function () {
      return { ok: true, queued: true, row: null, sheet: '', rows: null, duplicate: false, error: '' };
    });
  }

  function sendEntry(entry) {
    var payload = Core.buildPayload(entry, {
      deviceId: state.deviceId,
      deviceName: state.deviceName
    });
    var mode = CFG.TRANSPORT;

    if (mode === 'post') return postSend(payload);

    return jsonpSend(payload).then(function (data) {
      var response = Core.parseResponse(data);
      if (!response.ok && mode === 'auto') return postSend(payload);
      return response;
    }).catch(function (error) {
      if (mode !== 'auto') throw error;
      return postSend(payload);
    });
  }

  function describeSendError(error) {
    var code = (error && error.message) || 'network';
    if (code === 'no-endpoint') return t('queueNoEndpoint');
    if (/^timeout$/i.test(code)) return t('errTimeout');
    if (/fetch|network|load failed|failed to fetch/i.test(code)) return t('errNetwork');
    return t('errRetry') + ': ' + code;
  }

  function describeRejection(code) {
    if (code === 'invalid-bp-id') return t('errBp');
    if (code === 'invalid-customer-name') return t('errName');
    if (code === 'invalid-characters') return t('errChars');
    if (code === 'busy-retry-later') return t('errBusy');
    return code || 'rejected';
  }

  function applyOutcome(entry, outcome) {
    if (outcome.queued) {
      entry.attempts += 1;
      entry.nextRetryAt = Date.now() + Core.retryDelay(entry.attempts);
      entry.error = '';
      return 'queued';
    }
    if (outcome.ok) {
      entry.status = 'saved';
      entry.row = outcome.row;
      entry.error = '';
      entry.attempts = 0;
      entry.nextRetryAt = 0;
      return 'saved';
    }
    entry.status = 'failed';
    entry.attempts += 1;
    entry.error = describeRejection(outcome.error);
    entry.nextRetryAt = Date.now() + Core.retryDelay(entry.attempts);
    return 'failed';
  }

  function syncNow(options) {
    var opts = options || {};
    if (syncing) return Promise.resolve();
    if (navigator.onLine === false) {
      renderQueue();
      return Promise.resolve();
    }

    var endpoint = endpointUrl();
    var now = Date.now();
    var queue = state.entries.filter(function (entry) {
      if (entry.status === 'saved') return false;
      if (entry.status === 'failed' && !opts.retryFailed) return false;
      if (!opts.force && entry.nextRetryAt && entry.nextRetryAt > now) return false;
      return true;
    });

    if (!endpoint || !queue.length) {
      renderQueue();
      scheduleSync();
      return Promise.resolve();
    }

    syncing = true;
    renderQueue();

    var saved = 0;
    var index = 0;

    function step() {
      if (index >= queue.length || navigator.onLine === false) return Promise.resolve();
      var entry = queue[index];
      index += 1;
      return sendEntry(entry).then(function (outcome) {
        var result = applyOutcome(entry, outcome);
        if (result === 'saved') saved += 1;
      }).catch(function (error) {
        entry.attempts += 1;
        entry.error = describeSendError(error);
        entry.nextRetryAt = Date.now() + Core.retryDelay(entry.attempts);
        if (entry.status === 'failed') entry.status = 'pending';
      }).then(function () {
        saveState();
        renderEntries();
        return step();
      });
    }

    return step().then(function () {
      syncing = false;
      saveState();
      renderEntries();
      if (saved > 0) toast(t('syncedToast', { n: saved }), 'ok');
      else if (opts.verbose && queue.length) toast(t('syncFailedToast'), 'error');
      scheduleSync();
    }, function () {
      syncing = false;
      saveState();
      renderEntries();
      scheduleSync();
    });
  }

  function scheduleSync(delay) {
    clearTimeout(syncTimer);
    syncTimer = setTimeout(function () {
      syncNow();
    }, typeof delay === 'number' ? delay : CFG.SYNC_INTERVAL_MS);
  }

  /* ---------------------------------------------------------------- submit */

  function setFieldError(input, node, key) {
    if (!node) return;
    if (key) {
      node.textContent = t(key);
      node.hidden = false;
      if (input) input.setAttribute('aria-invalid', 'true');
    } else {
      node.textContent = '';
      node.hidden = true;
      if (input) input.removeAttribute('aria-invalid');
    }
  }

  function showErrors(errors) {
    setFieldError(el.bpId, el.bpError, errors.bpId);
    setFieldError(el.name, el.nameError, errors.name);
  }

  function onSubmit(event) {
    event.preventDefault();
    if (busy) return;

    var check = Core.validateEntry(el.bpId.value, el.name.value);
    showErrors(check.errors);
    if (!check.ok) {
      if (check.errors.bpId && el.bpId) el.bpId.focus();
      else if (el.name) el.name.focus();
      return;
    }

    el.bpId.value = check.bpId;
    el.name.value = check.name;

    var todayKey = Core.dayKey(Date.now());
    var repeats = Core.countSameDay(state.entries, check.bpId, todayKey);

    var chain = Promise.resolve(true);
    if (repeats > 0) {
      chain = confirmAction({
        title: t('dupeTitle'),
        body: t('dupeBody', { bp: check.bpId, n: repeats }),
        ok: t('saveAnyway')
      });
    }

    chain.then(function (proceed) {
      if (!proceed) return null;
      setBusy(true);
      setFormMsg('');
      return commitEntry(check, repeats);
    }).then(function () {
      setBusy(false);
    }, function (error) {
      setBusy(false);
      setFormMsg(t('syncFailedToast'), 'error');
      if (window.console && window.console.warn) window.console.warn('submit failed', error);
    });
  }

  /**
   * Saves one visit. When location is blocked or the phone's service is off,
   * the save is confirmed first so a missing map pin is a decision, not a
   * surprise — and cancelling takes them straight to the steps.
   */
  function commitEntry(check, repeats) {
    var consent = geoView().needsConsent
      ? confirmAction({
        title: t('noGpsSaveTitle'),
        body: t('noGpsSaveBody', { bp: check.bpId }),
        ok: t('saveWithoutGps'),
        cancel: t('turnOnFirst')
      })
      : Promise.resolve(true);

    return consent.then(function (agreed) {
      if (!agreed) {
        setBusy(false);
        // They chose to fix it: put the instructions in front of them.
        if (el.geoBanner && !el.geoBanner.hidden) {
          geoState.stepsOpen = true;
          if (el.geoHelp) el.geoHelp.hidden = false;
          try {
            el.geoBanner.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
          } catch (error) {
            /* very old browsers */
          }
        }
        renderQueue();
        return null;
      }

      gpsState = { status: 'locating', fix: null, note: '' };
      renderGps();

      return requestFix().then(function (fix) {
        var ask = fix && fix.accuracy !== null && fix.accuracy > CFG.GEO_MAX_ACCURACY;
        if (!ask) return fix;
        return confirmAction({
          title: t('lowAccTitle'),
          body: t('lowAccBody', { acc: Core.formatAccuracy(fix.accuracy) }),
          ok: t('saveAnyway')
        }).then(function (keep) {
          return keep ? fix : undefined;
        });
      }).then(function (fix) {
        if (fix === undefined) {
          setFormMsg('');
          return;
        }
        var endpointReady = !!endpointUrl();
        var entry = {
          id: newId(),
          bpId: check.bpId,
          name: check.name,
          lat: fix ? fix.lat : null,
          lng: fix ? fix.lng : null,
          accuracy: fix ? fix.accuracy : null,
          capturedAt: new Date().toISOString(),
          deviceId: state.deviceId,
          deviceName: Core.normaliseName(state.deviceName),
          repeat: repeats + 1,
          status: 'pending',
          row: null,
          error: '',
          attempts: 0,
          nextRetryAt: 0
        };

        state.entries.push(entry);
        saveState();
        renderEntries();

        if (el.form) el.form.reset();
        if (el.dupWarn) el.dupWarn.hidden = true;
        if (el.bpId) el.bpId.focus();
        setFormMsg('');

        toast(endpointReady ? t('addedToast') : t('queuedToast'), endpointReady ? 'ok' : 'info');

        if (endpointReady) return syncNow({ force: true, verbose: false });
        return null;
      });
    });
  }

  /* -------------------------------------------------------------- settings */

  function openSettings() {
    if (!el.settingsDialog) return;
    if (el.endpointInput) el.endpointInput.value = state.endpoint || '';
    if (el.deviceNameInput) el.deviceNameInput.value = state.deviceName || '';
    if (el.endpointState) {
      el.endpointState.textContent = '';
      el.endpointState.removeAttribute('data-tone');
    }
    if (el.buildInfo) el.buildInfo.textContent = 'v' + CFG.APP_VERSION + (CFG.BUILD ? ' · ' + CFG.BUILD : '');
    showDialog(el.settingsDialog);
    if (el.endpointInput) setTimeout(function () { el.endpointInput.focus(); }, 60);
  }

  function saveSettings() {
    var raw = el.endpointInput ? el.endpointInput.value.trim() : '';

    if (raw && !Core.isAppsScriptUrl(raw)) {
      if (el.endpointState) {
        el.endpointState.textContent = t('endpointBad');
        el.endpointState.setAttribute('data-tone', 'error');
      }
      if (el.endpointInput) el.endpointInput.focus();
      return;
    }

    state.endpoint = raw;
    state.deviceName = Core.normaliseName(el.deviceNameInput ? el.deviceNameInput.value : '');
    saveState();
    renderDevice();
    renderQueue();
    hideDialog(el.settingsDialog);
    toast(t('endpointSavedToast'), 'ok');
    syncNow({ force: true });
  }

  function testConnection() {
    var raw = el.endpointInput ? el.endpointInput.value.trim() : '';
    if (!Core.isAppsScriptUrl(raw)) {
      if (el.endpointState) {
        el.endpointState.textContent = t('endpointBad');
        el.endpointState.setAttribute('data-tone', 'error');
      }
      return;
    }

    if (el.endpointState) {
      el.endpointState.textContent = t('testing');
      el.endpointState.removeAttribute('data-tone');
    }
    if (el.testBtn) el.testBtn.disabled = true;

    var previous = state.endpoint;
    state.endpoint = raw;

    jsonpSend({
      action: 'ping',
      deviceId: state.deviceId,
      deviceName: state.deviceName
    }).then(function (data) {
      var response = Core.parseResponse(data);
      if (!el.endpointState) return;
      if (response.ok) {
        el.endpointState.textContent = t('testOk', {
          sheet: response.sheet || '—',
          rows: response.rows === null ? '—' : response.rows
        });
        el.endpointState.setAttribute('data-tone', 'ok');
      } else {
        el.endpointState.textContent = t('testFail', { reason: response.error || 'rejected' });
        el.endpointState.setAttribute('data-tone', 'error');
      }
    }).catch(function (error) {
      if (!el.endpointState) return;
      el.endpointState.textContent = t('testFail', { reason: describeSendError(error) });
      el.endpointState.setAttribute('data-tone', 'error');
    }).then(function () {
      state.endpoint = previous;
      if (el.testBtn) el.testBtn.disabled = false;
    });
  }

  function exportCsv() {
    var csv = Core.toCsv(state.entries);
    var blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var link = document.createElement('a');
    link.href = url;
    link.download = 'customer-locations-' + Core.dayKey(Date.now()) + '.csv';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(function () {
      URL.revokeObjectURL(url);
    }, 1500);
    toast(t('exportedToast'), 'ok');
  }

  function clearData() {
    confirmAction({
      title: t('clearTitle'),
      body: t('clearBody'),
      ok: t('clearBtn')
    }).then(function (ok) {
      if (!ok) return;
      var deviceId = state.deviceId;
      state = freshState();
      state.deviceId = deviceId;
      state.lang = document.documentElement.getAttribute('lang') === 'en' ? 'en' : 'bn';
      state.endpoint = el.endpointInput ? el.endpointInput.value.trim() : '';
      state.deviceName = Core.normaliseName(el.deviceNameInput ? el.deviceNameInput.value : '');
      saveState();
      applyLang();
      renderEntries();
      hideDialog(el.settingsDialog);
      toast(t('clearedToast'), 'ok');
    });
  }

  /* ------------------------------------------------------------------ wire */

  function onListClick(event) {
    var target = event.target;
    if (!target || !target.getAttribute) return;
    var action = target.getAttribute('data-action');
    if (!action) return;

    var row = target.closest ? target.closest('.entry') : null;
    var id = row ? row.getAttribute('data-id') : '';
    if (!id) return;

    if (action === 'delete') {
      var index = -1;
      for (var i = 0; i < state.entries.length; i += 1) {
        if (state.entries[i].id === id) {
          index = i;
          break;
        }
      }
      if (index === -1) return;
      var entry = state.entries[index];
      confirmAction({
        title: t('deleteBtn') + ' — ' + entry.bpId,
        body: entry.name,
        ok: t('deleteBtn')
      }).then(function (ok) {
        if (!ok) return;
        state.entries = state.entries.filter(function (item) {
          return item.id !== id;
        });
        saveState();
        renderEntries();
      });
      return;
    }

    if (action === 'retry') {
      for (var j = 0; j < state.entries.length; j += 1) {
        if (state.entries[j].id === id) {
          state.entries[j].status = 'pending';
          state.entries[j].nextRetryAt = 0;
          saveState();
          break;
        }
      }
      syncNow({ force: true, retryFailed: true, verbose: true });
    }
  }

  function bind() {
    if (el.form) el.form.addEventListener('submit', onSubmit);

    if (el.bpId) {
      el.bpId.addEventListener('input', function () {
        var caretToEnd = el.bpId.selectionStart === el.bpId.value.length;
        el.bpId.value = Core.normaliseBpId(el.bpId.value);
        if (caretToEnd) el.bpId.setSelectionRange(el.bpId.value.length, el.bpId.value.length);
        setFieldError(el.bpId, el.bpError, '');
      });
    }

    if (el.name) {
      el.name.addEventListener('input', function () {
        setFieldError(el.name, el.nameError, '');
      });
    }

    if (el.langBtn) {
      el.langBtn.addEventListener('click', function () {
        state.lang = state.lang === 'bn' ? 'en' : 'bn';
        saveState();
        applyLang();
        renderEntries();
      });
    }

    if (el.settingsBtn) el.settingsBtn.addEventListener('click', openSettings);
    if (el.settingsClose) el.settingsClose.addEventListener('click', function () { hideDialog(el.settingsDialog); });
    if (el.saveSettingsBtn) el.saveSettingsBtn.addEventListener('click', saveSettings);
    if (el.testBtn) el.testBtn.addEventListener('click', testConnection);
    if (el.exportBtn) el.exportBtn.addEventListener('click', exportCsv);
    if (el.clearBtn) el.clearBtn.addEventListener('click', clearData);

    if (el.geoAllowBtn) {
      el.geoAllowBtn.addEventListener('click', onGeoAction);
    }

    if (el.geoHowBtn) {
      el.geoHowBtn.addEventListener('click', toggleGeoSteps);
    }

    if (el.syncBtn) {
      el.syncBtn.addEventListener('click', function () {
        if (!endpointUrl()) {
          toast(t('noEndpoint'), 'error');
          openSettings();
          return;
        }
        toast(t('syncing'), 'info');
        syncNow({ force: true, retryFailed: true, verbose: true }).then(function () {
          var summary = Core.summarise(state.entries, Core.dayKey(Date.now()));
          if (!summary.pending && !summary.failed) toast(t('queueIdle'), 'ok');
        });
      });
    }

    if (el.entries) el.entries.addEventListener('click', onListClick);

    window.addEventListener('online', function () {
      renderNet();
      renderQueue();
      scheduleSync(0);
    });
    window.addEventListener('offline', function () {
      renderNet();
      renderQueue();
    });

    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'visible') renderQueue();
    });
  }

  function registerServiceWorker() {
    if (!('serviceWorker' in navigator)) return;
    var secure = location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1';
    if (!secure) return;
    navigator.serviceWorker.register('sw.js').catch(function () {
      /* offline cache is a bonus, never a blocker */
    });
  }

  function init() {
    if (!hasStoredState()) saveState(); // keep the generated device id
    applyLang();
    renderEntries();
    bind();
    registerServiceWorker();
    initGeo();
    setBusy(false);
    scheduleSync(1500);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
