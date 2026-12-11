# MediCore "Ward" UI Redesign Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Give every MediCore page the scrub-green "Ward" look, polish the five demo screens (Login, Dashboard, Patients, Appointments, Wards & Beds), and make the client work fully offline.

**Architecture:** Restyle through the shared CSS tokens and the shell in `client/js/components.js`, keeping every existing class name so page scripts keep working. New behaviour lives in two small browser scripts (`icons.js`, `bedmap.js`) that also export their functions under Node so they can be unit-tested. Fonts and Chart.js are vendored into `client/assets/`.

**Tech Stack:** Plain HTML/CSS/JS (no build step), Chart.js 4.5.1 (vendored), IBM Plex Sans (self-hosted woff2), Node 24 built-in test runner (`node --test`, no dependencies).

**Spec:** `docs/superpowers/specs/2026-12-12-ward-ui-redesign-design.md`

## Global Constraints

- No backend/API changes; no framework, bundler or new npm dependency.
- Existing class names used by page scripts (`card`, `btn`, `btn-primary`, `btn-secondary`, `btn-outline-danger`, `data-table`, `badge badge-*`, `stat-card`, `bed-tile`, `empty-state`, `loading-row`, `spinner`, `modal-*`, `toast`, `pagination`, `sidebar-link`, `cell-primary`, `cell-muted`) keep working.
- Palette (verbatim from spec): primary `#1C6B5E`, primary-dark `#12574C`, primary-light `#E3F0EC`, bg `#F7F9F8`, surface `#FFFFFF`, border `#DCE6E2`, text `#16242B`, text-muted `#5E7077`, warning `#8A5A0B`/`#FBEFD6` accent `#E8B04B`, danger `#A3322A`/`#FBE3E1`, info `#1F5F8B`/`#E2EEF7`.
- Old palette hex values must not survive anywhere in `client/`: `#2563eb #1d4ed8 #eff6ff #dbeafe #0f172a #1e293b #64748b #e2e8f0 #f8fafc #16a34a #dcfce7 #d97706 #fef3c7 #dc2626 #fee2e2 #0891b2 #e0f2fe #bbf7d0 #15803d #fecaca #b91c1c #fde68a #b45309 #bae6fd #0e7490`.
- Typography: IBM Plex Sans 400/500/600/700, base 15px, page title 24px/600, section titles 15px/600, numbers `font-variant-numeric: tabular-nums`. Sentence case everywhere; no `text-transform: uppercase`.
- No emoji anywhere in `client/` (HTML entities or literal characters); icons are inline SVG via `icon(name)`.
- Nothing loaded from the internet: no `http(s)://` URL in any `src`, `href` or `@import`/`url()` in `client/`, except `http://localhost` API config.
- Motion only in response to user actions (modal, dropdown, toast). No entrance animations.
- Visible keyboard focus ring on every interactive element.
- Bed status colours: occupied = primary green, available = white with `#A9C7BF` outline, maintenance = `#E8B04B`, reserved = info blue.
- Appointment pills: Scheduled = info, Confirmed = success (green), Completed = neutral grey, Cancelled = danger, No-show = warning.
- Work happens on branch `ui-ward-redesign`, one commit per task.

## Review Focus

1. **Empty data** — a ward with zero beds, no wards at all, or zero stats must render an empty state or `0`, never `NaN`, `undefined` or a blank panel. (Tests in Task 7.)
2. **Untrusted names in markup** — ward names, patient names and bed numbers go through `escapeHtml` before `innerHTML`; a ward named `<img src=x onerror=alert(1)>` renders as text. (Test in Task 7.)
3. **Non-admin roles** — a pharmacist or lab technician sees only their menu items and a dashboard whose bed map loads; if `/wards` fails, the stat tiles and charts still render and the bed map panel shows an error line. (Manual check in Task 7 and Task 10.)
4. **Many beds / long names** — a ward with 30+ beds wraps inside its panel, and a long patient or ward name truncates with an ellipsis rather than breaking the table or the bed-map row. (Manual check in Task 7 and Task 9 by temporarily adding beds/patients through the UI.)
5. **Offline** — with the network off, Plex renders, charts draw, and no request leaves `localhost`; ৳ falls back to a system font and still shows. (Static test in Task 1; manual check in Task 10.)

---

### Task 1: Branch, test harness and offline assets

**Files:**
- Modify: `package.json` (root) — add script
- Create: `client/tests/static.test.js`
- Create: `client/assets/fonts/ibm-plex-sans-latin-{400,500,600,700}-normal.woff2`, `client/assets/fonts/OFL.txt`
- Create: `client/assets/vendor/chart.umd.min.js`
- Modify: `client/pages/dashboard.html:55`

**Interfaces:**
- Produces: `npm run test:client` (runs `node --test client/tests/`); helper `readClientFiles(globExt)` inside `static.test.js` that later tasks extend with more tests.

- [ ] **Step 1:** `git switch -c ui-ward-redesign`
- [ ] **Step 2: Write the failing tests** in `client/tests/static.test.js` using `node:test` + `node:assert/strict`, walking `client/pages`, `client/js`, `client/css`, `client/index.html` with `fs`:
  - `test('no remote URLs in client')` — no match of `/(src|href)=["']https?:\/\/(?!localhost)/` or `/url\(["']?https?:/` or `/@import\s+url\(["']?https?:/` in any file.
  - `test('vendored assets exist')` — the four woff2 files, `OFL.txt` and `assets/vendor/chart.umd.min.js` exist and are > 10 KB (OFL > 1 KB).
  - `test('dashboard loads local Chart.js')` — `pages/dashboard.html` contains `src="../assets/vendor/chart.umd.min.js"`.
- [ ] **Step 3:** Add `"test:client": "node --test client/tests/"` to root `package.json` scripts. Run `npm run test:client`. Expected: 3 failures.
- [ ] **Step 4:** Download assets (one-time; they are then committed):
  - Fonts: `https://cdn.jsdelivr.net/npm/@fontsource/ibm-plex-sans@5/files/ibm-plex-sans-latin-<w>-normal.woff2` for w = 400, 500, 600, 700.
  - Licence: `https://raw.githubusercontent.com/IBM/plex/master/LICENSE.txt` saved as `OFL.txt`.
  - Chart.js: `https://cdnjs.cloudflare.com/ajax/libs/Chart.js/4.5.1/chart.umd.min.js` (the exact file the page uses today).
  - Point `dashboard.html` at `../assets/vendor/chart.umd.min.js`.
- [ ] **Step 5:** `npm run test:client` — Expected: 3 pass. Load the dashboard in the browser and confirm the charts still draw.
- [ ] **Step 6: Commit** — `git add package.json client/tests client/assets client/pages/dashboard.html` → `chore: vendor Chart.js and IBM Plex Sans; add client static tests`

### Task 2: Design tokens and base typography

**Files:**
- Modify: `client/css/style.css` (`:root` block lines 3–37, `body`, headings, add `@font-face` and focus styles)
- Test: `client/tests/static.test.js`

**Interfaces:**
- Produces: CSS variables used by every later task — the existing names (`--color-primary`, `--color-primary-dark`, `--color-primary-light`, `--color-bg`, `--color-surface`, `--color-border`, `--color-text`, `--color-text-muted`, `--color-success(-light)`, `--color-warning(-light)`, `--color-danger(-light)`, `--color-info(-light)`) plus new `--color-accent-amber: #E8B04B`, `--color-bed-free-outline: #A9C7BF`, `--color-neutral: #5E7077`, `--color-neutral-light: #EEF2F1`, `--font-sans`. `--color-navy` is kept as an alias of `--color-text` so old references don't break. `--color-success` = primary green family (`#12574C` / `#E3F0EC`).

- [ ] **Step 1: Write the failing tests:**
  - `test('style.css declares Plex @font-face for 400/500/600/700')` — four `@font-face` blocks with `font-family: 'IBM Plex Sans'` and `url('../assets/fonts/ibm-plex-sans-latin-<w>-normal.woff2')`, each `font-display: swap`.
  - `test('tokens match the spec palette')` — `:root` contains `--color-primary: #1C6B5E` (case-insensitive) and each other value from Global Constraints.
  - `test('no old palette hex in css')` — none of the old hex list appears in `client/css/*.css` (case-insensitive).
  - `test('no uppercase transforms in css')` — no `text-transform: uppercase`.
- [ ] **Step 2:** Run `npm run test:client`. Expected: the 4 new tests fail.
- [ ] **Step 3:** Rewrite the token block and base styles in `style.css`; replace old hex values in the other CSS files with variables (`tables.css`, `forms.css`, `modal.css`, `auth.css`, `dashboard.css`, `responsive.css`) — only the colour values in this task, not layout. Body: `font-family: var(--font-sans)` where `--font-sans: 'IBM Plex Sans', -apple-system, 'Segoe UI', Roboto, sans-serif`; `font-size: 15px`. `:focus-visible { outline: 2px solid var(--color-primary); outline-offset: 2px; }`.
- [ ] **Step 4:** `npm run test:client` — Expected: all pass. Spot-check two pages in the browser: green palette, Plex font (DevTools > Rendered fonts).
- [ ] **Step 5: Commit** — `style: Ward design tokens and IBM Plex Sans`

### Task 3: Icon set

**Files:**
- Create: `client/js/icons.js`
- Create: `client/tests/icons.test.js`
- Modify: every `client/pages/*.html` that includes `components.js` — add `<script src="../js/icons.js"></script>` immediately before it
- Test: `client/tests/static.test.js`

**Interfaces:**
- Produces: global `ICONS` (object, name → SVG inner markup) and `icon(name: string, { size = 18, label = '' } = {}) -> string` returning `<svg class="i i-<name>" width height viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">…</svg>`; with `label`, `aria-hidden` is replaced by `role="img" aria-label="<escaped label>"`. Unknown name → `''`. File ends with `if (typeof module !== 'undefined') module.exports = { ICONS, icon };`.
- Required names (later tasks use exactly these): `dashboard, patient, appointment, records, admission, doctor, lab, prescription, pharmacy, billing, reports, users, nurse, department, bed, audit, settings, menu, search, bell, user, logout, plus, edit, trash, eye, close, check, alert, info, calendar, clock, filter, chevron-left, chevron-right, money, flask, logo`.

- [ ] **Step 1: Write the failing tests** in `icons.test.js`:
  - `icon('bed')` starts with `<svg`, contains `class="i i-bed"`, `aria-hidden="true"`, `width="18"`.
  - `icon('bed', { size: 24, label: 'Beds & <wards>' })` contains `width="24"`, `aria-label="Beds &amp; &lt;wards&gt;"`, no `aria-hidden`.
  - `icon('nope') === ''`.
  - every required name above exists in `ICONS` and their markup strings are pairwise distinct.
  - In `static.test.js`: `test('icons.js loads before components.js on every page')` — for each page containing `components.js`, `icons.js` appears earlier in the file.
- [ ] **Step 2:** `npm run test:client` — Expected: FAIL (`Cannot find module '../js/icons.js'`).
- [ ] **Step 3:** Implement `icons.js` (hand-drawn 24×24 stroke paths; `patient` and `doctor` visibly different — e.g. person vs stethoscope). Add the script tag to every page.
- [ ] **Step 4:** `npm run test:client` — Expected: PASS.
- [ ] **Step 5: Commit** — `feat: inline SVG icon set`

### Task 4: App shell (sidebar and top bar)

**Files:**
- Modify: `client/js/components.js:5-47` (`NAV_SECTIONS`), `:75-145` (`initLayout` markup)
- Modify: `client/css/dashboard.css` (sidebar, topbar, user menu sections)
- Create: `client/tests/components.test.js`

**Interfaces:**
- Consumes: `icon(name)` from Task 3.
- Produces: `NAV_SECTIONS` items now carry `icon: '<icon name>'` (a name, not markup); `initLayout` renders `icon(item.icon)`. Section labels become sentence case: `Patient care`, `Clinical`, `Operations`, `Administration`. `components.js` ends with `if (typeof module !== 'undefined') module.exports = { NAV_SECTIONS, statusBadge, STATUS_BADGE_MAP, initials, escapeHtml };` (Task 5 adds `sentenceCase` to this export) (top level must not touch `document`).

- [ ] **Step 1: Write the failing tests** in `components.test.js` (set `global.icon = require('../js/icons.js').icon` and `global.ICONS` before requiring `components.js`):
  - every nav item's `icon` is a key of `ICONS`;
  - nav icons are unique across items (Patients ≠ Doctors);
  - section labels equal `[null, 'Patient care', 'Clinical', 'Operations', 'Administration']`.
- [ ] **Step 2:** Run — Expected: FAIL (icons are HTML entities; module has no exports).
- [ ] **Step 3:** Update `NAV_SECTIONS` and `initLayout`: sidebar white with right border, brand = green rounded square with `icon('logo')` + "MediCore"; active link = `--color-primary-light` background + `--color-primary-dark` text, weight 600; top bar white with `icon('menu')`, `icon('search')`, `icon('bell')`, avatar initials on green; dropdown items use `icon('user')`, `icon('settings')`, `icon('logout')`. Restyle in `dashboard.css` per spec.
- [ ] **Step 4:** Run tests — PASS. In the browser, log in as superadmin and as `pharmacist@medicore.com`: menu filters by role as before; dropdown, logout, mobile toggle still work.
- [ ] **Step 5: Commit** — `feat: Ward app shell with line icons`

### Task 5: Shared components (tables, forms, buttons, badges, modals, toasts, pagination, empty states)

**Files:**
- Modify: `client/css/style.css` (buttons, badges, cards, empty state, spinner), `tables.css`, `forms.css`, `modal.css`, `responsive.css`
- Modify: `client/js/components.js` — `STATUS_BADGE_MAP`, `statusBadge`, `renderPagination` arrows
- Test: `client/tests/components.test.js`

**Interfaces:**
- Produces: `sentenceCase(enumValue: string | null | undefined) -> string` in `components.js` (exported) — `_` → space, first letter upper, rest lower (`NO_SHOW` → `No show`, `SEMI_PRIVATE` → `Semi private`, nullish → `''`). `statusBadge(status) -> '<span class="badge badge-<cls>">${sentenceCase(status)}</span>'`; new badge class `badge-neutral` styled grey. Map changes: `CONFIRMED: 'success'`, `COMPLETED: 'neutral'` (others unchanged).

- [ ] **Step 1: Write the failing tests:**
  - `sentenceCase('SEMI_PRIVATE') === 'Semi private'`, `sentenceCase(null) === ''`.
  - `statusBadge('NO_SHOW')` === `<span class="badge badge-warning">No show</span>`
  - `statusBadge('CONFIRMED')` contains `badge-success` and `>Confirmed<`; `statusBadge('COMPLETED')` contains `badge-neutral`; `statusBadge('SCHEDULED')` contains `badge-info`.
  - `statusBadge(undefined)` === `<span class="badge badge-neutral"></span>`.
- [ ] **Step 2:** Run — FAIL.
- [ ] **Step 3:** Implement the map/label change; pagination arrows use `icon('chevron-left'|'chevron-right')`. Restyle: panels white, 1px border, 8px radius, no shadow except modals/dropdowns; buttons (primary green, secondary white+border, danger red, `btn-outline-danger`); tables with sentence-case muted headers, row dividers, hover tint `#F3F8F6`, row height ≥ 44px; pills radius 10px; `.empty-state` centred icon (32px, muted) + one line; toasts and modals on the tokens.
- [ ] **Step 4:** Run tests — PASS. Open Patients, Users and Billing: tables, filters, an add/edit modal, a confirm dialog and a toast all look right and work.
- [ ] **Step 5: Commit** — `style: restyle shared components; sentence-case status badges`

### Task 6: Replace every emoji

**Files:**
- Modify: all 33 files under `client/pages` and `client/js` that contain emoji entities (find with `grep -rlE "&#(9[0-9]{3}|1[0-9]{4,5});" client`)
- Modify: `client/js/icons.js` (add `hydrateIcons`), `client/js/components.js` (`initLayout` calls it)
- Test: `client/tests/static.test.js`, `client/tests/icons.test.js`

**Interfaces:**
- Consumes: `icon(name)` (Task 3).
- Produces: `hydrateIcons(root = document) -> void` in `icons.js` (exported) — sets each `[data-icon]` element's `innerHTML` to `icon(el.dataset.icon)`. Static HTML uses `<span data-icon="<name>"></span>`; JS-built markup calls `icon()` directly. `initLayout` calls `hydrateIcons()` after rendering the shell; the login page calls it itself.

- [ ] **Step 1: Write the failing test** `test('no emoji in client')` — across `client/pages`, `client/js`, `client/index.html`: no `/&#(9[0-9]{3}|1[0-9]{4,5});/` and no `/\p{Extended_Pictographic}/u`. Also add to `icons.test.js`: `hydrateIcons` is exported and is a function.
- [ ] **Step 2:** Run — FAIL listing the offending files.
- [ ] **Step 3:** Add `hydrateIcons(root)` to `icons.js`; call it at the end of `initLayout`. Replace each emoji with the matching icon (search → `search`, beds → `bed`, money → `money`, etc.); empty states become `<div class="icon">${icon('<name>', { size: 32 })}</div>`. Keep named entities like `&middot;`, `&laquo;` (they are not emoji) only where still used.
- [ ] **Step 4:** Run — PASS. Click through every page in the menu: no blank squares where an icon should be.
- [ ] **Step 5: Commit** — `feat: replace emoji with line icons across all pages`

### Task 7: Bed map module and Dashboard

**Files:**
- Create: `client/js/bedmap.js`, `client/tests/bedmap.test.js`
- Modify: `client/pages/dashboard.html` (layout; add `<script src="../js/bedmap.js">` before `dashboard.js`), `client/js/dashboard.js`, `client/css/dashboard.css`

**Interfaces:**
- Produces (in `bedmap.js`, exported under Node):
  - `BED_STATUS_LABEL = { OCCUPIED: 'Occupied', AVAILABLE: 'Free', MAINTENANCE: 'Maintenance', RESERVED: 'Reserved' }`
  - `summarizeBeds(wards: Ward[] | null) -> { occupied: number, total: number, percent: number }` — `percent` is integer 0–100, `0` when `total` is 0.
  - `renderBedMap(wards: Ward[]) -> string` — one `.bedmap-row` per ward (`<a href="wards.html" class="bedmap-ward">` + escaped name), one `<span class="bedmap-bed <status lowercase>" title="Bed <escaped bedNumber>, <label>">` per bed, then a `.bedmap-legend` with the four statuses. Empty `wards` → `.empty-state` "No wards set up yet". A ward with no beds → row with muted "No beds".
  - `greetingFor(date: Date) -> 'Good morning' | 'Good afternoon' | 'Good evening'` — morning 05:00–11:59, afternoon 12:00–16:59, evening otherwise.
  - `daySummary(stats, beds: {occupied,total,percent}) -> string` — e.g. `"62 appointments today and 41 of 52 beds in use."`; with `total === 0` → `"62 appointments today."`; singular `"1 appointment today"`.
  - Uses global `escapeHtml` from `components.js` (tests set `global.escapeHtml`).
- Consumes: `formatCurrency`, `initLayout`, `escapeHtml`, `Api.get`.

- [ ] **Step 1: Write the failing tests** in `bedmap.test.js`:
  - `summarizeBeds([{beds:[{status:'OCCUPIED'},{status:'AVAILABLE'},{status:'OCCUPIED'}]}])` → `{occupied:2,total:3,percent:67}`; `summarizeBeds([])` and `summarizeBeds(null)` → `{occupied:0,total:0,percent:0}`.
  - `renderBedMap([{name:'<img src=x onerror=alert(1)>', beds:[{bedNumber:'01',status:'MAINTENANCE'}]}])` contains `&lt;img` and not `<img`, contains `class="bedmap-bed maintenance"` and `title="Bed 01, Maintenance"`.
  - `renderBedMap([])` contains `No wards set up yet`; a ward with `beds: []` renders `No beds`.
  - `greetingFor` at 04:59 → evening, 05:00 → morning, 11:59 → morning, 12:00 → afternoon, 16:59 → afternoon, 17:00 → evening.
  - `daySummary({todaysAppointments:62},{occupied:41,total:52,percent:79})` === `'62 appointments today and 41 of 52 beds in use.'`; `daySummary({todaysAppointments:1},{occupied:0,total:0,percent:0})` === `'1 appointment today.'`; missing stat → treated as 0, never `undefined`/`NaN`.
- [ ] **Step 2:** Run — FAIL (module missing).
- [ ] **Step 3:** Implement `bedmap.js`. Rework the dashboard per the spec sketch:
  - Header: `${greetingFor(new Date())}, ${firstName}` + date (`Tuesday, 15 December` via `toLocaleDateString('en-GB', {weekday:'long', day:'numeric', month:'long'})`) and `daySummary`.
  - Primary tiles: Patients (`totalPatients`), Today's appointments, Beds occupied (`x / y` from `summarizeBeds`, sub-line `NN% full`), Revenue today (`formatCurrency`). Secondary row (smaller, muted): Doctors, Pending lab tests, Low-stock medicines.
  - Fetch `/reports/dashboard` and `/wards` with `Promise.allSettled`; if `/wards` fails, the bed-map panel shows "Couldn't load ward data." and the beds tile shows `–`; the rest still renders.
  - Bed map panel left, charts right/below; remove the `chart-beds` canvas and its chart. Recolour charts: line `#1C6B5E` with fill `rgba(28,107,94,0.10)`; appointment-status doughnut uses the pill colours in order Scheduled `#1F5F8B`, Confirmed `#1C6B5E`, Completed `#8A9A9F`, Cancelled `#A3322A`, No-show `#E8B04B` (map by status key, not by index); revenue bars `#1C6B5E`. Set `Chart.defaults.font.family = 'IBM Plex Sans'` and `Chart.defaults.color = '#5E7077'`.
  - Bed tiles ~20×26px; rows wrap; ward name column fixed width with ellipsis.
- [ ] **Step 4:** Run tests — PASS. In the browser as superadmin and as pharmacist: greeting, tiles, bed map matching the 4 seeded wards / 21 beds, charts in green. Block `/api/wards` in DevTools (Network > Block request URL) and reload: rest of dashboard still renders.
- [ ] **Step 5: Commit** — `feat: dashboard greeting, stat tiles and live bed map`

### Task 8: Login page

**Files:**
- Modify: `client/pages/login.html`, `client/css/auth.css`, `client/js/auth-page.js`
- Create: `client/tests/login.test.js`

**Interfaces:**
- Produces: `DEMO_ACCOUNTS: { role: string, email: string }[]` in `auth-page.js` (exported under Node; DOM code guarded by `typeof document !== 'undefined'`), `DEMO_PASSWORD = 'Demo@123'`. Order: Super admin, Admin, Doctor, Nurse, Pharmacist, Lab technician, Accountant.

- [ ] **Step 1: Write the failing tests** in `login.test.js`:
  - `DEMO_ACCOUNTS` has 7 entries in the order above.
  - The set of `DEMO_ACCOUNTS` emails equals the set of `/email: '([a-z.]+@medicore\.com)'/g` matches in `server/prisma/seed.js` (so the list can't drift from the seed).
  - `DEMO_PASSWORD` equals the `DEMO_PASSWORD` constant parsed from `seed.js`.
- [ ] **Step 2:** Run — FAIL.
- [ ] **Step 3:** Brand panel: scrub-green background (`--color-primary` to `--color-primary-dark`, solid, no gradient wash), logo, headline "Run your hospital from one screen" (builder may refine, plain and sentence case), short list of what it covers with `check` icons. Form panel restyled. Demo accounts become a list of buttons (`.demo-account` with role + email); clicking fills `#email` and `#password` and focuses the submit button — it does not submit. Remove the `&middot;`-joined text list.
- [ ] **Step 4:** Run tests — PASS. In the browser: click "Doctor" → fields filled → Sign in works; wrong password still shows the error; keyboard Tab reaches every demo button with a visible focus ring.
- [ ] **Step 5: Commit** — `feat: redesigned login with click-to-fill demo accounts`

### Task 9: Patients, Appointments, Wards & Beds polish

**Files:**
- Modify: `client/js/patients.js`, `client/pages/patients.html`
- Modify: `client/js/appointments.js`, `client/pages/appointments.html` (inline `<style>` for view toggle and day view)
- Modify: `client/js/wards.js`, `client/pages/wards.html`, `client/js/beds.js`, `client/pages/beds.html`
- Modify: `client/css/tables.css`, `client/css/dashboard.css` (bed-tile)

**Interfaces:**
- Consumes: `icon()`, `initials()`, `statusBadge()`, `sentenceCase()`, `BED_STATUS_LABEL` (include `bedmap.js` on `wards.html` and `beds.html`).
- Produces: CSS classes `.cell-person` (avatar + name), `.avatar-sm`, `.icon-btn-row`.

- [ ] **Step 1:** Add to `static.test.js`: `test('demo pages use sentence-case bed statuses')` — `wards.js` and `beds.js` do not render `${bed.status}` raw (assert they reference `BED_STATUS_LABEL`); `test('wards and beds pages load bedmap.js')`.
- [ ] **Step 2:** Run — FAIL.
- [ ] **Step 3:** Implement:
  - **Patients:** name cell = `.avatar-sm` initials + escaped full name (ellipsis at 220px); patient code tabular; actions = icon buttons (`eye`, `edit`, `trash`) each with `title` and `aria-label`; empty state "No patients match this search" with a "Clear search" button that resets the search and gender filter and reloads; no-filter empty state "No patients registered yet".
  - **Appointments:** same table treatment; pills via `statusBadge` (Task 5 colours); date column prominent; toggle restyled to tokens; Day View slots get a left border in the status colour; empty state "No appointments on this day".
  - **Wards:** ward header "`<name>` — `<occupied> of <capacity> beds occupied`" plus ward type in sentence case (`SEMI_PRIVATE` → `Semi private`); bed tiles use the bed-map colours, status text from `BED_STATUS_LABEL`, legend matches the dashboard's; click actions unchanged.
  - **Beds table:** status column via `statusBadge`, ward type sentence case.
- [ ] **Step 4:** Run tests — PASS. In the browser: search/filter/paginate patients, add and edit a patient, switch appointment views, filter by status, click a free bed and an occupied bed on Wards (admit/discharge dialogs still open), Beds table filters.
- [ ] **Step 5: Commit** — `feat: polish patients, appointments and ward views`

### Task 10: Remaining pages sweep and final verification

**Files:**
- Modify: inline `<style>` blocks in `doctor-details.html`, `notifications.html`, `patient-details.html`, `settings.html`; any `style="..."` attributes or JS strings still using old palette colours
- Test: `client/tests/static.test.js`

- [ ] **Step 1: Write the failing test** `test('no old palette hex anywhere in client')` — extend Task 2's CSS-only check to `client/pages/*.html` and `client/js/*.js`.
- [ ] **Step 2:** Run — FAIL listing files.
- [ ] **Step 3:** Replace each with the matching token (`var(--color-…)` in HTML/CSS; literal new hex in JS where a variable can't be used).
- [ ] **Step 4:** `npm run test:client` — all pass.
- [ ] **Step 5: Final verification** (record results in the PR/commit message):
  - Demo path as superadmin: Login → Dashboard → Patients → Appointments → Wards & Beds; DevTools console shows no errors.
  - Every other menu page opened once: no broken layout, no missing icons.
  - As pharmacist: menu filtered, dashboard bed map loads.
  - Offline: disable Wi-Fi/Ethernet (DevTools "Offline" would also block the localhost API), hard-reload (Ctrl+Shift+R), and repeat the demo path: Plex renders (Rendered fonts panel), charts draw, ৳ shows, and the Network panel shows no request to a non-localhost host.
  - Headless screenshots of the five demo screens for the presentation slides (Chrome `--headless --screenshot` via a scratch script that sets the token in `localStorage`).
- [ ] **Step 6: Commit** — `style: sweep remaining pages onto Ward tokens`
