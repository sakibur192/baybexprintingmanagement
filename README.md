# Baybex Printers Manager — by Baybex Digital

Multi-tenant SaaS for CTP plate + PVC / digital print businesses: stock, sales, invoices, challans, customer ledger, reports.
Node.js + PostgreSQL. No `.env`, YML or XML — all settings are in the `CONFIG` block at the top of `server.js`.

## Run
1. Node.js 18+ and PostgreSQL 13+.
2. Edit `CONFIG.db` in `server.js` (and change `CONFIG.superAdmin` password before going live).
3. `npm install` then `npm start`.

| URL | Who |
|---|---|
| `/` | Public website — features, pricing, self signup (7-day trial) |
| `/app` | Business app — staff log in with **Business ID + username + password** |
| `/super` | Baybex super admin — default `superadmin / baybex@123` (change it) |

## How multi-tenancy works
- Every business gets its **own PostgreSQL schema** (`t_1`, `t_2`, …). Data is fully isolated; all business SQL runs with `search_path` set to that schema.
- Platform tables live in `public`: `platform_tenants`, `platform_plans`, `platform_payments`, `platform_sessions`, `platform_admins`, `platform_settings`, `platform_audit`.
- On every start the app upgrades every tenant schema automatically.

## Plans, discounts & coupons (Super admin → Plans & Pricing)
- Edit everything per plan: name, months, regular price, badge, description, feature list (one per line), button text, display order, visible / hidden, highlighted.
- **Discount per plan**: none / **percentage** (e.g. 20%) / **flat** (e.g. ৳1,000), with your own label ("Eid Offer") and optional start and end dates. The price returns to normal automatically after the end date. A live preview shows exactly how the card will look.
- **Discount offer on many plans** applies one offer to several plans at once, or removes it.
- **Coupon codes**: percentage or flat, all plans or chosen plans, max uses, start and end dates, on/off. Businesses enter the code on their Subscription page. A coupon applies after the plan discount, and a use is counted when you approve the payment.
- The website, brochure, Subscription page and "Add subscription" all use the same final price. Payments record the regular price, plan discount, coupon and amount paid.

## Plans & subscription
- Default plans: Monthly ৳500 · 3 Months ৳1,500 · 6 Months ৳3,000 · 1 Year ৳6,000 — edit prices, badges, add/hide plans in **Super admin → Plans & Pricing**.
- Trial length (default 7 days), signup on/off and the bKash/Nagad receiving numbers are in **Super admin → Platform Settings**.
- When the trial or subscription ends, the business is **locked** except the Subscription page and data backup.
- The business pays by bKash/Nagad and submits the Transaction ID → it appears in **Super admin → Subscription Payments** → Approve. Days are never lost: the new period starts after the current trial/period ends.
- Super admin can also add a subscription manually (cash), give free days, suspend, edit dates/plan, reset any user's password, back up a business, delete a business, and **Open as business admin** to edit anything inside it (shown with a banner and logged).

## What each business can edit (Users & Settings / masters)
Logo & brand colour · business details · invoice/challan titles and footer notes · number sequences (continue from paper books) · plate sizes, names, sizes & rates (CTP → Plate Master) · media & roll widths (PVC → Media Master) · payment methods, expense categories, wastage reasons, ink colours · stock defaults · staff users, roles and every permission.

## Android app
- Source: `BaybexPrintersManager-Android.zip` (separate download). Build it in Android Studio; see its README.
- **Super admin → Android App**: upload each new APK with its version code/name, notes and an optional *Force update*.
  APKs are stored in PostgreSQL, so they survive redeploys.
- Businesses download it from **Android App** in their panel (button + QR code). The website also has a download section.
- Installed apps call `/api/public/app/version?current=<code>` on every launch and show an update popup when a newer version is published.

## Brochure (sales PDF)
- Built-in 8-page Bangla brochure: `public/brand/brochure.pdf`. The live, printable version is at `/brochure`; it reads current phone, email, base URL, trial days and QR codes from your settings. It shows no prices.
- Public download: `/api/public/brochure.pdf`. Buttons are on the website (hero, pricing, Android section, signup, footer) and in every business's **App & Downloads** page.
- **Super admin → Brochure**: preview it, download it, or upload a replacement PDF (stored in PostgreSQL). After changing contact details, open `/brochure` → Print → Save as PDF (A4, no margins, background graphics) → upload.
- Set **Super admin → Platform Settings → Public base URL** (e.g. `https://print.baybexai.com`) so QR codes and links point to your real domain.

## Handover documents
- `docs/USER_MANUAL.md` — Bangla user manual (every workflow, step by step).
- `docs/DATABASE_SCHEMA.sql` — full database schema for reference (the server creates / upgrades tables itself).
- This README — install, deploy (Coolify / VPS), backup & restore.

## Tests
`node tests/acceptance-test.js` (134 checks) and `node tests/press-test.js` (94 checks) against a running server; `node tests/sections-test.js` (21 checks) after seeding the demo business. `node tests/vat-test.js` (25 checks) covers VAT, and `node tests/catalog-test.js` (22 checks) covers the press product catalog, the quick builder, quantity options on quotations, repeat-job hints, and the order → invoice → partial payments trail for builder orders. `node tests/cleardata-test.js` (25 checks) covers the super-admin Clear data / snapshot / restore flow (it restores the demo data at the end).

**Super admin → Business → Clear data…** wipes a tenant's daily records, does an accounts-only fresh start (records + customers + suppliers, keeping plates/media/items/machines), or a full fresh start while keeping business details, users, roles, settings and subscription. A gzip safety snapshot is stored in `public.platform_snapshots` first (last 5 per business) and can be downloaded or restored from the business page.
`node tests/acceptance-test.js` (server running) — 98 checks: spec v1.0–1.3 acceptance tests + SaaS isolation, trial lock, payment approval, suspension, impersonation, Android release upload/version check/forced update/download, brochure upload & download, discounts & coupons.

## Deploy (Coolify / VPS)
Plain Node app on port `CONFIG.port` with a PostgreSQL service. Point a domain (e.g. a `baybexai.com` sub-domain) at it behind HTTPS.


## Public website content (Super Admin → Website Content)

Every text on the public website (`/`) can be edited from the super admin. Nothing in the HTML needs touching.

- **Sections:** Page title & Google description, announcement bar, top menu labels, hero, features, how-it-works steps, Android app, pricing headings, FAQ, signup and footer.
- **Show/hide:** each section can be shown or hidden. Hiding a section also removes its menu link.
- **Lists:** feature cards (with icon and colour), steps and FAQ questions can be added, removed and reordered.
- **Reset:** a "Reset this section to default" button on each section.
- **Placeholders:** `{trial_days}` `{product}` `{company}` `{phone}` are filled in automatically.
- **Live preview:** the website preview updates after **Save & publish**.
- **Where prices come from:** plan cards and prices still come from **Plans & Pricing**.
- **Storage and safety:** content is stored in `platform_settings.website`. Unknown keys are dropped, and text is escaped (no HTML injection).

## Sidebar order
Overview (Dashboard) → **Printing Press** → **PVC / Media** → **CTP** → Shared (Customers, Accounts/Payments/Refunds, Expenses, Reports, Press Settings, Users & Settings, App, Subscription) → **Internal Inventory** (bottom, unchanged).
Only the old *General* section was removed: its lamination film / paper stock now lives in **Press → Store**, and ID-card / memo / binding jobs are made as **Counter Jobs** (order + challan + invoice in one step). Old General bills stay viewable read-only.
**Internal Inventory** (PVC solvent, CTP wash / developer, filter paper, anything the business adds) stays its own section exactly as before; it is kept separate from the press store, and its low-stock items also show in the dashboard's stock alerts.

## Sections on / off & order (Users & Settings → Sections)
Each business turns on only what it has — **Printing Press, PVC / Media, CTP, Internal Inventory** (Shared: customers, accounts, reports, settings is always on) — and uses ▲ ▼ to choose which section shows on top. A switched-off section disappears from the menu, dashboard, reports and quick actions, and its permissions are removed on the server too (its work APIs answer 403). Nothing is deleted; switching it back on brings everything back. At least one of Press / PVC / CTP must stay on.
Inside every section the menu runs: daily work → the section's **Daily Report** → its inventory / self-use stock at the bottom (e.g. CTP: Sales, Challan, Daily Report, CTP Inventory, CTP Own Use; PVC: Print Entry, Sales, Challan, Daily Report, PVC Inventory, Ink Stock; Press: … Store last).

## Section daily / custom reports
`#/section-report/<press|pvc|ctp|internal|accounts>` (also linked at the top of the Reports Centre): Today · Yesterday · This week (from Saturday) · This month · Last month · Custom range. Each shows summary figures + detail tables (sales, stock opening→closing, own use, print entries, ink, challans, orders, production steps by their real date, material issued, purchases, payments, expenses). **Print** (A4, one click), **PDF**, **Excel** (one sheet per table + summary) and **CSV**. Needs the *Reports* permission plus access to that section. API: `GET /api/section-report/:sec?from&to` (section-report.js).

## Logo size on documents
Users & Settings → Settings → *Logo size on memo / invoice / challan*: slider 30–220 px (default 70) with a live preview of the printed memo header; applies to every invoice, challan, quotation, order sheet and report.

## Printing Press (from the offset press spec)
- **Quotations**: price offer (A4 print) → Sent / Accepted / Rejected (auto *Expired* after the validity date) → **Convert to order** with all products, prices and an optional advance. No stock or accounts effect.
- **Orders**: many products per order, each with its own design, production steps (from templates), delivery and costs. Advance payment on the order is auto-allocated when the invoice is made.
- **Design**: start → send → approve / revision; file upload after approval. Printing/plate steps are blocked until the design is approved.
- **Production board + calendar** (day/week/month), machines, outsourcing (with payment → expense).
- **Store**: items, purchases (ream↔sheet, weighted average cost), use/wastage/adjust, material **issue** (only this reduces stock) and **return** (usable → stock, damaged → loss). Customer-supplied materials register.
- **Delivery**: partial deliveries make A5 challans; one final A4 invoice per order (discount, adjustment, close-early with reason).
- **Void register** with snapshot, optional second-person approval.
- **Job costing**: estimated vs actual (materials + outsourcing + extra costs), optional **overhead %**; optional **VAT %** on the final invoice (both 0 = off, Press Settings).
- **Paper calculator**: ups (normal/rotated/mixed), make-ready, wastage, reams, weight, cost.
- **29 press reports** with CSV export; dashboard shows all divisions together.
- **Easy mode UI**: every order shows a 7-step progress bar (Order → Design → Material → Production → Delivery → Invoice → Payment) with one big next-action button and a Bangla instruction; short forms (extras under *More — optional*); product type auto-picked from the product name; Bangla 💡 tips on each press page (dismissable, reset in Press Settings); rarely used press menus folded under *Press tools*.
- Roles: Marketing Officer (sees only own orders), Store Staff, Designer, Accountant, Manager.

## Refunds
Cancelling any invoice (Press, PVC, CTP, old General) that already had money paid asks whether to **refund** it now (amount + method) instead of leaving it as advance. Refunds can also be made any time from Accounts or the customer page, up to the customer's available credit. Refunds appear in the ledger and reduce net collection.

## Pen-and-paper catch-up (power / internet cuts)
Every entry form has a date (and time for payments/steps). Anyone may back-date up to **Press Settings → back-date days** (default 31); older dates need the *date.edit* permission. Future and impossible dates (e.g. 31 Feb) are rejected. Date maths now uses UTC internally, so "yesterday" is correct in Bangladesh time (UTC+6).

## Other changes

- **Delete on master lists:**
  - CTP plates, PVC media, customers, film, paper and internal items.
  - An unused entry is removed completely.
  - A used entry is only hidden; its history stays and stock must be zero first.
  - Customers with invoices, payments or challans cannot be deleted; untick "Active" to hide them instead.
  - Transaction records are never deleted; they are voided or cancelled as before.
- **Challans:** "Prepared by" (defaults to the logged-in user, editable) and an optional "Nickname" are saved and printed. Users also have an optional nickname.
- **Ink stock:**
  - Entries can be stock in, use / stock out (with "used for") or a correction.
  - Litres per bottle is configurable.
  - Tenants add any colour (Light Cyan, White, Orange…) with a swatch, straight from the ink page, and empty colours can be removed.
  - Use more than the stock is blocked.
- **Print / PDF everywhere:**
  - Every print button first asks for paper size: A4, A5, A3, A6, Letter, Legal, F4/Folio, or an 80 mm / 58 mm receipt roll.
  - It also asks for portrait or landscape and the margin.
  - The page prints, or saves as a PDF, at exactly that size. Receipt rolls get a narrow layout with the page length fitted to the content.
  - The last choice is remembered.


## VAT (মূসক)

Settings → VAT, off by default. The arithmetic lives in `public/js/vatcalc.js`, which both the server (saved figures) and the browser (live preview) load, so they always agree.

- **Methods:** price includes VAT (price ÷ (100+rate) × rate), VAT on top, fixed taka per unit, a custom formula (price, rate, qty, sd; + − × ÷ ( ) min max round; safely parsed, never `eval`), and turnover tax (report only).
- **Options:** supplementary duty, product-wise or invoice-total basis, and rounding.
- **Scope:** sections can be switched on or off and can override the method, rate or formula. Product rates live in `ctp_products.vat_rate`, `pvc_media.vat_rate` and `settings.vat.product_rates` (press, by product or product type).
- **Stored figures:** each invoice keeps `vat_method`, `vat_adds`, `net_total`, `vat_amount`, `sd_amount` and `vat_info`; each line keeps `vat_rate`, `net_pre`, `net_amount`, `vat_amount` and `sd_amount`. Old invoices are never recalculated.
- **Report:** the VAT register is at `/api/section-report/vat`.


## Printing press quick builder

The catalog lives in `public/js/press-catalog.js`, which the server and the browser both load. It holds 43 products in 8 groups, each with its own choice fields and quick quantities, plus the `priceOf()` and `toItem()` helpers. Each business keeps its own edited copy in `settings.press.catalog`, edited under Press tools → Products & Prices.

The UI is in `public/js/press-builder.js`:

- **Order / quotation / counter forms:** you pick a product tile, then its choices, then a quantity. The price comes from the price list, otherwise from what this customer last paid, otherwise from the last sale (`/api/press/price-hints`).
- **What each line stores:** the chosen choices go into `specs` (JSONB) and `catalog_key` on order items and on quotation item JSON, and the line is still written into the classic size, paper, gsm, colour, sides, finishing and description columns, so sheets, invoices and reports work unchanged.
- **Mobile:** lists show as cards and forms use a sticky total + save bar.

- **Quotation options:** each quotation line can carry `alts` (prices for other quantities). They print as option rows on the quotation, and `POST /api/press/quotes/:id/convert` accepts `choose: {lineIndex: altIndex}`.
- **Builder hints:** `GET /api/press/builder-hints` returns this business's most-used products and the customer's recent jobs, which the builder offers as one-tap repeats.
- **Catalog updates:** `PCAT.merge` adds standard products that ship after a business saved its own list, but never brings back ones it removed (`settings.press.catalog_known`).

- **Starting prices:** `PCAT.PRICES` holds rough 2026 Bangladesh market rates for every product (quantity tiers, % and ৳ per choice, per page, job charge). `priceParts()` returns the breakdown the builder shows. A business's own edits are marked `price_src: 'own'`, and `merge()` gives starting prices only to products whose saved price is empty. CTP plates and PVC media with no rate get one starting rate, once (`migr_start_prices_v1`).

- **Cost calculator:** `public/js/press-cost.js` (shared) holds `fromProduct()`, which reads size, paper, GSM, colours, pages, finishing and extras from the builder's choices, and `calc()`, which picks the cheapest parent sheet and works out paper by weight, CTP plates, impressions, lamination, finishing, overhead and margin. The screen is `public/js/press-costcalc.js`: the "Cost Calculator" page plus the 🧮 button in the builder. A business's own rates are saved in `settings.press.cost_rates`. 
- **Cost engine v2 (parts + imposition):** a job is a list of `parts` (e.g. wall calendar = month pages + top page / cover card + grey-board back; diary / book = inner pages + cover with spine). Each part has its own size, paper, GSM, sheet (auto-cheapest, a named parent sheet, or a custom W × H), colours front / back, lamination and mode (`same` design repeated or every page different). `PCOST.layout()` does best-fit imposition with bleed and a gripper margin, including a mixed (turned) leftover strip, and returns the piece rectangles, which the calculator draws as an SVG cutting diagram (also on the printed cost sheet). Spiral (plastic coil) and Wire-O (metal) are separate everywhere. This follows MIS estimators such as PressWise: best-fit imposition, components, bindery estimating and a layout view. 
- **Cost engine v3:** paper is priced per sheet from `cost_rates.paper_sheets` (paper, GSM, W × H, ৳ a sheet); a cut size (`sheets[].from` / `cut`, e.g. Demy = Double demy ÷ 2) takes the parent's price; anything missing falls back to ৳/kg and is flagged. Printing is charged in round blocks (`print_round`, default 1,000 per plate). Parts can be gang-printed (`gang`, `gang_run`): plates, paper and printing are shared by places on the sheet (default for cards, tags, stickers, labels). Boxes carry `box {L, W, H, style}` and `PCOST.dieSize()` gives the flat die size. The builder's cost-mode footer uses `PC.quick()`, so it matches the calculator. 
- **Cost engine v4:** every line is tagged one-time (`once`: plates, die making, foil block, Spot UV screen, flexo block, screens, design) or quantity-based; `calc()` returns `once` and `variable`, and `ladder()` prices the job at other quantities. Printing per plate = `max(print_min, ceil(n / print_round) × print_round)`. Two-sided parts compare sheetwise and work-and-turn and take the cheaper (`pt.work`). Every catalog product maps to a cost model (`modelOf`, M1–M9); M7 (carton, non-woven bag, rigid box), M8 (mug, ID card, badge, stamp) and M9 (lamination, binding, die cutting, cutting) are costed by `simpleCost()` from the new rate groups `board_sqm`, `area_rates`, `items_blank`, `item_rates`, `lam_sheet`, `svc_rates`. Rates open in a side drawer (`PC.drawer`) and on the page Press tools → Cost Rates. 
- **Rates shown before costing (v5):** `PCOST.usedRates(x, R)` records which rates a job reads (a spy over the rate maps, plus the chosen sheet's paper row and plate) and `setRate()` changes one. `PC.confirm()` shows them in a popup before the calculator opens (job-only, or saved as standard); the calculator keeps the same list editable live and carries the agreed selling price (`price`) from the builder. Item cards on quotations, orders and counter jobs have an inline price field (`PB.bindPrices`). `tests/catalog-test.js` now has 70 checks.
