/*!
 * Customer Plotting - build configuration.
 *
 * ENDPOINT: paste the Apps Script Web App URL (it ends in /exec).
 * Leave it empty to let each phone set its own URL from Settings (gear icon);
 * phones that never set one pick this value up automatically.
 */
window.CPL_CONFIG = {
  ENDPOINT: 'https://script.google.com/macros/s/AKfycbzHTKTnjxg0xUuErVPTiooNTTKLAG9zB9W0yQKzjsUv7UJYnVCZcUa5oIFEyeDnR8c0/exec',

  /* Transport: 'auto' (JSONP, then no-cors POST), 'jsonp' or 'post'. */
  TRANSPORT: 'auto',

  /* Geolocation tuning. */
  GEO_TIMEOUT_MS: 20000,
  GEO_TARGET_ACCURACY: 15,
  GEO_WARN_ACCURACY: 50,
  GEO_MAX_ACCURACY: 60,

  /* Queue behaviour. */
  SYNC_INTERVAL_MS: 30000,
  REQUEST_TIMEOUT_MS: 20000,

  /* Shown in Settings -> build info. */
  APP_VERSION: '1.2.0',
  BUILD: '2026-12-14'
};
