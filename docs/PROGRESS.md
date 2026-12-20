# Progress

## Fix pass — COMPLETE
- Encoding: corrupted UTF-8 punctuation had been decoded as Windows-1252 and saved back as text; `docs/PROGRESS.md` itself also contained a Windows-1252 em dash. Converted the log to UTF-8, fixed the UI strings/arrows, removed the malformed examples from design docs, stripped BOMs from four JSX files, and added root `.editorconfig` with `charset = utf-8`. The final repository search returned no matches; a UTF-8 scan of 251 text files found no mojibake patterns or BOMs. The database scan across Django CharField/TextField columns also found no matching rows.
- Defaults before migration: `is_accepting_orders=false`, tax `0.0000`, delivery fee `0.00`, free-delivery threshold `NULL`, target prep 30 minutes, and no OpeningHours rows. Saturday and Sunday were both missing and treated as closed. Current development settings are restaurant `VESPER (SAMPLE)`, contact `SAMPLE PHONE`, accepting orders true, auto-confirm false, tax `0.0000`, delivery fee `0.00`, threshold `NULL`, and target prep 30 minutes. Every day, including Saturday and Sunday, is open 17:00 to 23:00. A DEBUG-only data migration fills missing sample hours and only enables orders when the settings row still had untouched default pricing; existing explicit hours are preserved.
- Kitchen: added bordered tonal lanes, exact empty text, summary metrics, connection/last-updated text, and responsive tickets. `seed_kitchen_orders` refuses to run unless DEBUG is true and created eight DEV SAMPLE tickets, including one late ticket, a long item name and a long note. Since the development DB had no menu items, it also created a DEV SAMPLE category and items for the tickets. Captured and reviewed empty and populated screenshots at 390, 768 and 1440 px in `docs/screenshots/kitchen-board/`; 768 px now stacks lanes to prevent cramped tickets. No horizontal overflow was seen.
- Dashboard/settings: active-order labels are capitalised and aligned in one list with filtered links; only positive sales for today use the accent. Tax UI accepts percentages and converts in one helper; the Node conversion test passes. SAMPLE labels remain on settings.
- Heading and navigation review: operator headings use the same sans style and ADMIN / PAGE label (KITCHEN on the kitchen board), with matching section headings. Clicked every sidebar link for each role. Admin sees Kitchen, Dashboard, Orders, Menu, Reservations, Tables, Reports, Staff and Settings; manager sees Dashboard, Orders, Menu and Reports; kitchen sees Kitchen. Every visible link opened a page with a heading and no visible error, blank page or 404. All listed pages are built; no coming-soon links are needed.
- Current database accounts: `admin` (`admin@admin.com`, admin), `admin_demo` (`admin@demo.vesper`, admin), `manager_demo` (`manager@demo.vesper`, manager), `kitchen_demo` (`kitchen@demo.vesper`, kitchen), `customer_demo` (`customer@demo.vesper`, customer), and `kitchen-seed-customer` (`kitchen-seed@example.test`, customer).
- DEPLOYMENT: delete every demo/sample account, including `admin@admin.com`, before deployment. The demo-user and kitchen seed commands both print this warning; also remove report/kitchen sample customers, orders and menu items.
- Checks: `manage.py check` PASS; `makemigrations --check` PASS; 133 backend tests across accounts/core/menu/orders PASS with SQLite test settings; tax conversion Node test PASS; frontend lint PASS; frontend build PASS.
- Could not verify: the 11 PostgreSQL-only reservation tests could not create their test database (`permission denied to create database`). The SQLite test settings exclude the reservations app. Browser console logs were not captured, although all sidebar destinations rendered without visible errors.

## Part 10 — PARTIAL
- Built: kitchen order endpoint with minimized row fields, role permission, active-order filtering, late flag, single existing order state machine, duplicate-transition idempotency and stale-status conflict; added prep target settings; kitchen board polling, hidden-tab pause, stale-data retention, new/late labels and role-aware sidebar/route.
- Checks: `manage.py check` PASS; `makemigrations --check` PASS; frontend build PASS (bundle-size warning); frontend lint PASS with one pre-existing Footer purity warning; kitchen API tests added, but test suite BLOCKED before execution because PostgreSQL denied test database creation.
- Could not verify: screenshots at 390/768/1440; customer-to-kitchen live order walkthrough; browser keyboard/tablet checks; endpoint response via running server. PostgreSQL test DB permission denied.

## Part 11 — PARTIAL
- Built: manager/admin order list/detail endpoints with status/type/payment/date/total/search/order filters, pagination, selected/prefetched relations, history and legal actions; cancellation reason is required for manager/admin status cancellation; admin orders table/detail/action UI with URL filters.
- Checks: `manage.py check` PASS; `makemigrations --check` PASS; frontend build PASS; frontend lint PASS with one pre-existing Footer purity warning; backend suite BLOCKED by PostgreSQL test DB creation permission.
- Could not verify: assertNumQueries coverage and filter/history/permission tests; database indexes for every list filter; phone/desktop screenshots and keyboard walkthrough; live filtering, advance/cancel walkthrough. Payment/min/max/order type filters exist in API but are not all exposed in the page UI.

## Part 12 — PARTIAL
- Built: singleton restaurant settings fields and public/admin endpoints; quote/order pricing reads stored settings; closed-order behavior already blocks quote/order placement and checkout; customer closed banner; admin settings fields; admin staff list/create/change-role/activate/deactivate endpoints, last-admin/self-change protections and audit events; staff page. Existing JWT authentication rejects inactive users for access requests, and refresh validation already rejects inactive users.
- Checks: `manage.py check` PASS; `makemigrations --check` PASS; frontend build PASS; frontend lint PASS with one pre-existing Footer purity warning; backend suite BLOCKED by PostgreSQL test DB creation permission.
- Could not verify: settings/staff validation and all staff/token audit tests, API behavior against a running database, screenshot/keyboard/real-session checks. SAMPLE values are explicit; restaurant name/contact and operating values still need owner confirmation. Existing-order immutability follows stored order snapshots but was not exercised here.

## Part 13 — PARTIAL
- Built: shared `sales_orders` and Karachi-day helpers; database-aggregated dashboard endpoint and dashboard UI with 30-second visible-tab polling; existing `seed_report_orders` command creates clearly marked seven-day sample orders and refuses to run unless DEBUG is true.
- Checks: `manage.py check` PASS; `makemigrations --check` PASS; frontend build PASS; frontend lint PASS with one pre-existing Footer purity warning; backend suite BLOCKED by PostgreSQL test DB creation permission.
- Could not verify: query-count/aggregation/date-boundary tests; dashboard-vs-shell comparison; seeded-data execution, screenshots and keyboard walkthrough. No real browser or PostgreSQL-backed run was available.

## Customer footer - COMPLETE
- Rebuilt the customer footer with the VESPER mark and yellow underline, supplied menu/order/reservation links, responsive two/four-column details, a SAMPLE address config, and the requested legal/back-to-top row. The large Gloock wordmark uses a container-width token, masked 0.8s stagger, the shared pointer spring, pointer-distance response, touch scroll sweep, and reduced-motion behavior.
- Extended public `/api/settings/` with the configured phone and weekly hours. Verified a temporary Monday open-time change through the admin Settings API appeared in a freshly loaded customer footer, then restored the original value. Hours and phone are read through the shared API client.
- Checks: frontend lint PASS; frontend build PASS; screenshots at 390 and 1440 (resting and 1440 pointer hover) show no horizontal overflow at 390 and the document ends at the footer. Screenshot files are in `docs/screenshots/customer-footer/`.
- Backend tests were not run as requested. No commit created.

## Site header notices - COMPLETE
- Customer-wide notices inventoried: email verification and restaurant closed. The "Connection lost" notice exists only on KitchenBoard; it remains on that operator screen.
- Added a shared SiteHeader/SiteNotice flow, made the customer nav sticky with an opaque token-backed fill, defined the requested z-index scale, and replaced customer fixed-nav padding/scroll offsets with `--nav-h`. The Home intro keeps a higher token level.
- Added a development-only `?notices=forced` state for the requested two-banner screenshots. Captured Home top views at 390 and 1440, plus the 1440 scrolled view, in `docs/screenshots/site-header/`.
- Checks: frontend lint PASS; frontend build PASS; 390 document width matches viewport; at scroll 400, nav is sticky at top and notice bars have scrolled above the viewport. Backend tests were not run; no commit created.

## Home hero photo - COMPLETE
- Added the supplied 2000x3000 grilled chicken photo as a local hero asset and connected it to the existing PhotoFrame with descriptive alt text.
- Checks: not run for this asset-only change.


- Follow-up: pointed the hero at the supplied Pexels filename and removed the duplicate asset that triggered the reported watcher path.


- Added the supplied plated chicken image to the Home featured-dish photo slot for DEV SAMPLE menu data; real menu photos keep taking priority.


- Connected the supplied restaurant interior photo to the Home reservation section's dining-room frame.


## Home intro regression - IN PROGRESS
- Diagnosis: the intro component remains imported and rendered from App.jsx; it is present in commit 69a0bf6 and in the working tree. An uncommitted hasStarted ref was set during useEffect setup. React StrictMode's development setup/cleanup/setup sequence set that ref before cleanup, then skipped the second setup, suppressing the intro. The header z-index token remains above the header and is not the cause. VITE_INTRO_ENABLED is effectively true (unset locally; .env.example is true).
- Fixed StrictMode activation, preserved one-tab session gating, added policy regression cases, and protected the feature in AGENTS.md. Verification in progress.
- Found the committed Intro.jsx still set hasStarted before the delayed activation, so activation always returned early and the intro never played. Removed that early assignment.
- Policy changed at the owner's request: the intro now plays on every fresh visit to Home (typed or pasted URL, link, bookmark), using the Navigation Timing type. Reloads, back/forward and in-app navigation skip it. sessionStorage gating removed. Intro tests, lint and build pass; not yet checked in a browser.


## Admin styling pass - COMPLETE
- Shared operator layer: `PageHeader`, `StatStrip` (was `kitchen-summary`), `StatusTag`, `Button size="sm"`, `AdminDialog size="wide"`, and `.operator-field` / `.operator-control` / `.operator-notice` / `.operator-subhead` classes. New tokens: `--text-operator-title`, `--container-dialog-wide`, `--spacing-chart`. `admin-reservations.css` renamed `admin-dialog.css` and imported by `AdminDialog`.
- Every admin page now uses one input style, one sans section heading (Gloock kept for the wordmark and photo frame only), real buttons instead of underlined text actions, status tags, and inline notices. Order detail, order cancel and create-staff moved from hand-rolled overlays to `AdminDialog`.
- Bugs fixed: `AdminDialog` closed itself straight after opening under React StrictMode (effect cleanup called `close()`, firing `onClose`), so every admin dialog was unusable in dev; dialogs were pinned top-left because preflight removed the native `margin: auto`; Menu nav item was not highlighted on `/admin/menu/new` and edit pages.
- Checks: frontend lint PASS; build PASS; intro (7) and tax-rate (1) Node tests PASS. Headless Chrome screenshots of all 10 staff pages at 390, 768 and 1440 and the order, staff, table and phone-booking dialogs; no horizontal overflow at any width. Keyboard walkthrough and screen reader not checked. Backend tests not run (no backend changes). No commit created.
