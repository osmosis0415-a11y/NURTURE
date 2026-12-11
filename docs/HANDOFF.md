# NURTURE — Handoff & Roadmap (keep this file current)

Anyone (or any AI session) continuing this project: read this file first, then `git log`.
Update the checklists and "Next step" at the end of every work session.

## What NURTURE is
Free marketing + operations toolkit for small Indian cafés and restaurants (first pilot: Cutso Social, Pragathi Nagar, Nizamabad).
Everything runs on the website — nothing to install.

- Live site (quick tools, plain JS): https://osmosis0415-a11y.github.io/NURTURE/ — source `site/`
- Full Python app in the browser (Streamlit via stlite): https://osmosis0415-a11y.github.io/NURTURE/app/ — built from `src/nurture/` by `scripts/build_browser_app.py` in `.github/workflows/pages.yml`
- Deploy: every push to `main` publishes `site/` to GitHub Pages (about 1–2 minutes). CI runs `pytest`.

## Site structure (`site/`)
| File | Purpose |
| --- | --- |
| `index.html` | App shell: top bar, sidebar nav (`data-tab=…`), `#tabContent` |
| `engine.js` | `window.NurtureEngine`: demo venues, strategy pack, calculators, printables |
| `menu.js` | `window.NurtureMenu`: parse pasted Petpooja/Zomato/Swiggy menus, menu insights |
| `app.js` | Controller: venues in localStorage, tab views (`renderXView` / `bindXView`), routing in `render()` |
| `pos.js` | Billing (POS): tables/takeaway/delivery, KOT + bill printing (58/80 mm, UPI QR), settle, day-end, bills (reprint/void/pay-later), POS settings + backup, Customers & Loyalty tab — `window.NurturePOS` |
| `posqr.js` | Table QR ordering: downloadable guest order page (sends order + `NRT1|table|id*qty` code by WhatsApp), printable table QR cards, import pasted code — `window.NurturePOSQR` |
| `kitchen.html` | Kitchen screen: live KOT board in the same browser (reads `nurture_pos_v1_<venueId>.kots`, done marks in `nurture_kds_done_v1_<venueId>`) |
| `vendor/qrcode.js` | QR code generator (MIT, Kazuhiko Arase) for UPI QR on bills and table QR cards |
| `styles.css` | Design tokens (`--accent`, `--ink`, …) and shared classes (`panel`, `btn`, `field`, `subnav`, `stat-strip`, `note-bar`, `tag`) |

Data model: each venue is an object in `localStorage["nurture_india_venues_v1"]`; imported menu is `venue.menu = [{name, price, category, outOfStock, cost, sold}]`.
POS data per venue: `localStorage["nurture_pos_v1_<venueId>"]`.

## Decisions made with the owner (Sriram)
- Website-only; no local install, no Docker.
- Everything free for now (Cutso is the first case study).
- POS is **single-device for now** (no cloud). Firebase is available later for multi-device (QR ordering live, kitchen screen on another device, court booking).
- Keep Petpooja-style features but build in stages; NURTURE's edge = advice on top of the numbers.

## Roadmap / status
### Stage 1 — Billing (POS) — DONE (v1.5.0, single device)
- [x] Settings: legal name, address, GSTIN, FSSAI, GST rate, prices incl./excl. GST, tables, UPI ID, bill footer, printer width 58/80 mm
- [x] Order screen: dine-in tables / takeaway / delivery, menu search + sections + veg, qty, item notes, discount
- [x] KOT print (only items not yet sent), bill print with UPI QR, settle (cash/UPI/card), cancel with reason
- [x] Bill history: reprint, void with reason
- [x] Day-end report: totals, taxes, payment modes, top items, CSV export, print summary
- [x] Send last-7-days item sales to the Menu Profit Matrix
- [x] Backup / restore POS data (JSON)

### Stage 2 — Table QR ordering + kitchen screen — single-device version DONE
- [x] `kitchen.html`: live KOT board for a second screen on the same computer/browser
- [x] Downloadable QR order page (menu embedded) + printable table QR cards; customer sends order on WhatsApp with an order code
- [x] POS: paste order code → items added to that table
- [ ] Later (needs Firebase): live orders from phones, kitchen screen on another device

### Stage 3 — Stock & recipes — NOT STARTED (owner deferred)

### Stage 4 — Customers & loyalty — DONE
- [x] Phone + name + WhatsApp consent on the bill
- [x] Customer list: visits, spend, last visit, points
- [x] Points earn / redeem as discount
- [x] Segments: regulars, lapsed 30+ days; WhatsApp offer links; CSV export

### Live demo ecosystem (labelled concept, noindex)
- Hub: https://osmosis0415-a11y.github.io/NURTURE/demo/ — guest website + court booking (`site/demo/cutso/`), table P4 QR order page (`order.html`, built by `node scripts/build_cutso_demo.js` from `site/demo/cutso/venue.json`), Billing (`/?demo=cutso&tab=pos`), kitchen screen, court staff page, customers/menu/plan.
- Same-device only: the order page writes to `localStorage["nurture_qr_inbox_v1_<venueId>"]`; Billing pulls it in automatically (storage event). `?demo=<name>` loads `site/demo/<name>/venue.json`; `?tab=` opens a tab.
- Every demo page carries a banner saying it is a NURTURE concept, not Cutso's official site.

### Venue files
- Venue Profile → "Export venue file" / "Import venue file" (`{nurtureVenueFile: 1, venue, pos}`): moves a fully set-up venue (profile, menu, billing settings, bills, customers) between devices. Client data is shared as a file, never committed to this public repo.

### Cutso go-live package — READY, waiting for owners' approval
- `clients/cutso-social/` (not deployed): official website (no demo banner), `order.html` table menu (WhatsApp ordering), `admin.html` court staff page, `firestore.rules`, `GO-LIVE.md`.
- Only `site-config.js` needs editing: phone, WhatsApp, hours, Instagram, court hours/price, Firebase web config. Blank values stay hidden.
- Publish (GitHub Pages in a repo Cutso owns, or Netlify drop) only after the owners say yes.

### Cutso Social (client)
- `cutso_social_nurture_venue.json` (sent to Sriram): 204-item menu with veg marks, signature items, avg bill ₹450, POS tables P1-P10 + Court, GST 5%. Placeholders to confirm with owners: slow days (Tue/Wed), table names, WhatsApp, UPI ID, GSTIN, FSSAI.
- Website + pickleball court booking (Firebase) built; delivered to Sriram as `cutso-social-site.zip`. Waiting for: Firebase web config, staff Google email(s), court hours, slot length, price, WhatsApp number, owners' approval before publishing.
- Menu findings to share with owners: two chicken dishes marked veg, 23 items out of stock, duplicate "Karivepaku Boti Vepudu", spelling mistakes.

## Known limits / ideas for next
- Single device: POS data lives in one browser (localStorage, ~5 MB). Weekly backup from POS Settings. Move to IndexedDB or Firebase for multi-device.
- Bill numbers are sequential per venue and never reset; add financial-year reset if an accountant asks.
- No stock deduction yet (Stage 3). No split bills / split payments yet.
- QR orders arrive by WhatsApp and are pasted in; live ordering needs Firebase.
- Printing uses the browser print dialog (choose the thermal printer); direct ESC/POS over Bluetooth/USB could be added later.

## Next step
Pick one: (a) Stage 3 stock & recipes, (b) Firebase sync for multi-device POS + live QR orders, (c) Cutso go-live once owners send details.
