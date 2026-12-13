# Customer Plotting

A tiny mobile web app for field staff. It captures two things per visit —

1. **BP ID**
2. **Customer name**

— and one thing automatically: **the GPS location of the phone at that moment**.
Everything is written to your Google Sheet.

- One phone can record **any number of customers** (a delivery man can do a whole route, or enter from the shop).
- Works **offline**: entries are kept on the phone and pushed to the sheet when the signal comes back.
- Installable as a home-screen app, Bangla interface with an English toggle.
- Static site: HTML + CSS + JS, hosted free on GitHub Pages. **No server, no API keys in the browser.**

---

## How it works

```
 Phone (GitHub Pages)                    Google                       Google Sheets
 ┌──────────────────────┐   GET/JSONP   ┌────────────────────┐   write   ┌──────────────────────┐
 │ index.html + app.js  │ ────────────► │ Apps Script Web App│ ────────► │ tab: Customer        │
 │ BP ID + Name + GPS   │ ◄──────────── │ (Code.gs)          │           │ Locations            │
 └──────────────────────┘   row number  └────────────────────┘           └──────────────────────┘
```

The front end never talks to the Sheets API directly (that would require putting a
secret in public JavaScript). The Apps Script Web App is the only piece that holds
permission to the spreadsheet, and it accepts one small payload: BP ID, name,
coordinates and an idempotency id.

**Your spreadsheet is already wired in** — `apps-script/Code.gs` points at
`1GRtX1MWnF-4g0PuaoepAxzPIs8ISfGR8RGdPcIMT7Ko`. The script writes into a tab
named **Customer Locations**, which it creates on first use. Nothing else in the
spreadsheet is touched.

---

## Setup (about 10 minutes, one time)

### 1. Deploy the Apps Script receiver

1. Open your spreadsheet: <https://docs.google.com/spreadsheets/d/1GRtX1MWnF-4g0PuaoepAxzPIs8ISfGR8RGdPcIMT7Ko/edit>
2. **Extensions → Apps Script**.
3. Delete the placeholder `function myFunction() {}` and paste the whole contents of
   [`apps-script/Code.gs`](apps-script/Code.gs).
4. Save (`Ctrl+S`). Optional: pick `setup` in the function dropdown and press **Run** once —
   approve the permission prompt. That creates the `Customer Locations` tab and header row.
5. **Deploy → New deployment → type: Web app**
   - Description: `Customer Plotting v1`
   - **Execute as: Me**
   - **Who has access: Anyone**
6. Click **Deploy**, authorise, and copy the **Web app URL**. It ends in `/exec`:

   ```
   https://script.google.com/macros/s/AKfycb................/exec
   ```

> "Anyone" here means anyone with the unguessable URL can *append* a row.
> It does not expose the sheet for reading. Keep the URL out of public chats anyway.

### 2. Point the app at that URL

Two ways, use either:

- **In the app (no rebuild):** open the app → gear icon → paste the `/exec` URL →
  **Test connection** → **Save**. The URL is stored on that phone.
- **In the build (all phones):** paste it into `ENDPOINT` in
  [`assets/js/config.js`](assets/js/config.js) and commit. Phones that never set their
  own URL pick this up automatically.

Testing the connection should answer
`Connected: "Customer Locations" · N rows`.

### 3. Publish on GitHub Pages

```bash
cd "Customer Plotting"
git init
git add .
git commit -m "feat: customer plotting app"
git branch -M main
git remote add origin https://github.com/<you>/<repo>.git
git push -u origin main
```

Then on GitHub: **Settings → Pages → Source: Deploy from a branch → Branch: `main` / `/ (root)` → Save**.
After a minute the app is live at

```
https://<you>.github.io/<repo>/
```

> **Important:** `index.html` loads `assets/css/styles.css`, `assets/js/config.js`,
> `assets/js/core.js` and `assets/js/app.js`. Upload the **whole project folder**
> (including `assets/` and `icons/`). If you upload files individually to the repo
> root, the page loads but every script 404s — the form, GPS and sheet sync all do
> nothing. Verify at
> `https://<you>.github.io/<repo>/assets/js/app.js`; it must return JavaScript, not 404.

Open that link on a phone, allow location, and add one test entry. Check the sheet.

> GitHub Pages serves over HTTPS, which is required for GPS. Opening `index.html`
> from the file system will not give you a location.

---

## Using it in the field

1. Type the **BP ID** (uppercase is forced), then the **customer name**.
2. Tap **ঠিক আছে — লোকেশন সেভ করুন**.
3. The app asks for location permission the moment it opens, and remembers a recent
   fix so saving does not wait. If permission is blocked it shows a red banner with
   the steps to turn it back on; the banner clears itself as soon as the operator
   allows location again.
4. The app takes the best GPS fix it can get in ~20 s and saves the entry.
   - Accuracy ≤ 15 m shows green, ≤ 50 m amber, worse than 60 m asks for confirmation.
   - If GPS is off or permission is blocked, saving asks for confirmation first,
     then stores the entry without coordinates (the row is marked "no GPS").
5. Saved entries appear under **আজকের এন্ট্রি** with a status chip:
   - `সেভ হয়েছে` — confirmed in the sheet (row number is stored)
   - `অপেক্ষায়` — queued on the phone, will retry automatically
   - `যায়নি` — the sheet rejected it (the reason is shown under the row)
6. The same BP ID entered twice on the same day triggers a "already recorded today"
   warning before it saves.

Other bits:

- **Gear → CSV ডাউনলোড** exports everything stored on that phone, useful when a phone
  is returned or replaced.
- **Gear → ডিভাইসের ডেটা মুছুন** clears the phone. Rows already in the sheet stay.
- **বাংলা / EN** toggles the interface; the choice is remembered.
- Give each phone a name in **Settings** (e.g. `Van-2 / Rakib`) so the sheet shows who
  captured what.

---

## What lands in the sheet

Tab **Customer Locations**:

| Column | Content |
|---|---|
| Received At | Server time the row was written |
| BP ID | Normalised, uppercase |
| Customer Name | As typed |
| Latitude / Longitude | 6 decimals, blank if no GPS |
| Accuracy (m) | Reported GPS accuracy |
| Map Link | `HYPERLINK` formula → tap to open Google Maps |
| Captured At | Time on the phone when OK was pressed |
| Device ID | Anonymous per-phone id (generated once) |
| Device Name | Label from Settings |
| Repeat # | How many times that BP ID already existed (1 = first) |
| Notes | Reserved |
| Request ID | Idempotency key — a retried upload never duplicates the row |

You can add your own columns to the right or sort/filter freely in the sheet.
Do not rename or reorder columns A–M, the script writes by position.

---

## Troubleshooting

**"Connection failed" / entries stay "অপেক্ষায়"**
- Open the `/exec` URL in a browser tab. You should see JSON, not an error page.
- After editing `Code.gs` you must **Deploy → Manage deployments → edit → Version: New version → Deploy**.
  Re-saving the file alone does not update the live URL.
- Check the access setting is **Anyone**, not "Anyone with Google account".

**Location is not captured**
- The site must be on `https://` (GitHub Pages is).
- Android Chrome: tap the lock icon → Permissions → Location → Allow, then reload.
- iOS Safari: Settings → Safari → Location → Allow; also check the per-site setting.
- Indoors, wait a few seconds near a window — the app keeps the best fix it saw.

**Empty `Customer Locations` tab**
- Run `setup` once from the Apps Script editor, or just submit another entry; the
  tab is created automatically.

**Phones show an old version after an update**
- The service worker caches the shell. Bump `CACHE_VERSION` in
  [`sw.js`](sw.js) when you change HTML/CSS/JS, then reload twice.

**Duplicate rows**
- Every upload carries a `Request ID`; the receiver returns the existing row instead
  of appending. If you see duplicates with different Request IDs, they came from two
  separate taps (the app warns on the second one).

---

## Customising

| What | Where |
|---|---|
| Sheet tab name | `SHEET_NAME` in `apps-script/Code.gs` |
| Spreadsheet | `SPREADSHEET_ID` in `apps-script/Code.gs` |
| GPS wait / target / warning | `GEO_TIMEOUT_MS`, `GEO_TARGET_ACCURACY`, `GEO_WARN_ACCURACY` in `assets/js/config.js` |
| Upload style | `TRANSPORT` in `config.js` (`auto`, `jsonp`, `post`) |
| Default language | `state.lang` fallback in `assets/js/app.js` (`bn`) |
| Text / labels | `I18N` in `assets/js/app.js` |

### Why JSONP?

Browsers block cross-origin JSON reads from Apps Script because the `/exec` endpoint
redirects to `googleusercontent.com`. The app therefore asks the script for a tiny
JavaScript callback (`?callback=...`), which browsers do allow, and gets the row
number back — so "saved" means *saved in the sheet*, not "request left the phone".
If a network path blocks that, it falls back to a `no-cors` POST and re-verifies on
a later sync (the receiver de-duplicates by `Request ID`).

---

## Local development

```bash
# any static server works; GPS needs localhost or https
python -m http.server 5173
# then open http://localhost:5173/
```

Run the tests. They cover the shared logic and, separately, a dry run of the sheet
write path (the real `Code.gs` runs against a fake spreadsheet):

```bash
node --test tests/core.test.js tests/sheet.test.js
```

`tests/sheet.test.js` proves the coordinate column-by-column: it sends an entry
through the receiver and asserts that Latitude/Longitude hold the device fix, that
the map link is a working `HYPERLINK`, that a retried upload does not duplicate the
row, and that a visit without GPS leaves the coordinate cells empty.

## Repository layout

```
index.html                  app shell (Bangla default)
manifest.webmanifest        home-screen install
sw.js                       app-shell cache for offline use
assets/css/styles.css       mobile-first UI, dark mode
assets/js/config.js         endpoint + GPS tuning  ← paste your /exec URL here
assets/js/core.js           pure helpers, unit tested
assets/js/app.js            UI, geolocation, queue, transport
apps-script/Code.gs         Google Sheets receiver (deploy as Web App)
apps-script/appsscript.json Web App manifest (anyone / execute as me)
icons/icon-180.png          apple-touch-icon
icons/icon-192.png          PWA icon
icons/icon-512.png          PWA icon
icons/maskable-512.png      Android adaptive icon
tests/core.test.js          unit tests for the shared logic
tests/sheet.test.js         dry run of the receiver against a fake sheet
tests/harness/apps-script.js runs Code.gs in a sandbox with mocked SpreadsheetApp
PUBLISH.bat                 optional Windows helper: test + commit + push
```

Every file above must exist in the repository. If only `index.html` is uploaded,
the page loads but nothing works — see the note in step 3.

### Verifying a published site

Open these four URLs on the live site; each must return the real file, not 404:

```
/assets/css/styles.css
/assets/js/core.js
/assets/js/app.js
/icons/icon-192.png
```

On the page itself, the gear icon opens Settings and the form accepts input. If
the form does nothing, an asset is missing.

## Data privacy

Customer names plus GPS coordinates are personal data. Keep the spreadsheet private
(share with specific people only), do not make the Sheet public, and delete a phone's
local copy when a device is retired (Settings → clear local data).
