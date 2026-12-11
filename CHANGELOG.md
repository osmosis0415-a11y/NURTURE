# Changelog

## [1.5.0] - 2026-12-11 — Billing, Kitchen & Loyalty (single device)

- **Billing & KOT**: tables (e.g. "T1-T10, P1-P4"), takeaway and delivery orders from the imported menu; item notes; % or ₹ discounts; GST 0/5/12/18% added on top or included, split into CGST/SGST with round-off; kitchen tickets that print only new or cancelled items; bills for 58/80 mm thermal printers with a UPI QR for the exact amount; settle by cash/UPI/card/pay-later; cancel with reason.
- **Day-end & bills**: net/gross sales, GST, payment modes, top items, cancelled orders; reprint, void with reason, mark pay-later as paid; CSV exports; printed day-end slip; "Send last 7 days to Menu Profit Matrix".
- **Customers & Loyalty**: guest mobile and WhatsApp consent on bills, points earned and redeemed as discount, segments (regulars, not seen 30+ days, have points, new), WhatsApp offer links for consenting guests, CSV export.
- **Kitchen screen** (`kitchen.html`): live ticket board with timers and Done buttons, for a second screen on the same computer.
- **Table QR ordering**: downloadable guest order page with the menu inside; guests send orders by WhatsApp with a code staff paste into Billing; printable table QR cards.
- POS settings with GSTIN/FSSAI/UPI validation, test print, backup and restore.

## [1.4.0] - 2026-12-11 — Menu Import & Website-Only

- **Menu Import & Insights (site)**: paste a Petpooja / Zomato / Swiggy menu (Select All → Copy) or a plain "Item - Price" list. NURTURE reads sections, items, prices and out-of-stock labels, flags duplicates and one-item sections, estimates margins by section, suggests combos from real prices, and feeds the Menu Profit Matrix with editable costs and weekly sales. Signature items and average bill can be set from the menu. Saved in the browser only.
- **Website-only**: removed Docker and local start scripts; README and delivery guide now describe the website as the only way to use NURTURE.

## [1.3.0] - 2026-12-11 — Full Python App in the Browser

- **Full NURTURE app on GitHub Pages (`/app/`)**: the real Streamlit dashboard and `nurture` package now run entirely in the browser via stlite (Pyodide/WebAssembly) — all 7 modules, 7-file delivery pack `.zip`, run history, and weekly autopilot. Built by `scripts/build_browser_app.py` in the Pages workflow.
- **Browser storage**: SQLite database kept in the browser's IndexedDB, private to the device.
- **Free AI in the browser**: LLM calls use the browser's own HTTP when running in Pyodide; Gemini/Groq/OpenAI keys can be pasted in the sidebar for the session only.
- **Browser autopilot catch-up**: scheduled weekly packs are generated when the app is next opened after the scheduled time (only for venues that have been used).
- Home page links to the full app.

## [1.2.0] - 2026-12-11 — Zero-Sign-In GitHub Pages Web App (100% Free Tools)

- **Zero-Login Live Website on GitHub Pages (`site/`)**: Pure HTML/CSS/JavaScript PWA hosted directly on GitHub Pages (`https://osmosis0415-a11y.github.io/NURTURE/`) — zero Streamlit account, zero third-party sign-in, works offline on Indian mobiles and PCs, and keeps all business data 100% private in browser `localStorage`.
- **Full Feature Parity in the Browser**: Venue onboarding, 30-day roadmap with persistent checklists, Indian English & Hinglish calendar + CSV export, 1-click WhatsApp templates, Swiggy/Zomato/MakeMyTrip Commission Escape Calculator + Printable 4-Up Slips, Indian Festival/IPL Playbook, interactive Menu Profit Matrix, Google Maps/Zomato Review Reply Studio, Local Ads Blueprint, Offer Margin Calculator, `+91` WhatsApp & `0%` NPCI UPI Link Builder, Printable A5 Counter Standee, and Owner Growth Academy.
- **Automated GitHub Pages Deployment**: Added `.github/workflows/pages.yml` so every push to `main` publishes the live site automatically for ₹0.

## [1.1.0] - 2026-12-11 — India Community Edition 🇮🇳

- **India-First Venue Profiles & INR Formatting**: Native Indian comma formatting (`₹1,25,000`), Indian F&B & hospitality venue types (Family Restaurant, Chai & Coffee House, Cloud Kitchen / Tiffin, Bakery / Mithai, Pub / Microbrewery, Boutique Hotel / Homestay, QSR / Street-Food), and 3 realistic Indian demo venues (Hyderabad, Bengaluru, Jaipur).
- **Hinglish & Indian English Copy Modes**: Toggle between warm Indian English and relatable Hinglish across Instagram Reels, YouTube Shorts, and WhatsApp Broadcasts.
- **Swiggy / Zomato / MakeMyTrip Commission Escape**: Updated INR savings calculator and printable 4-up direct WhatsApp + 0%-fee UPI bag-insert / checkout slips.
- **Built-In Free UPI Direct-Pay Builder**: Standard NPCI `upi://pay` link generator + `+91` WhatsApp Click-to-Chat auto-normalization + UPI ID display on printable A5 counter standees.
- **Indian Festival, IPL & Monsoon Playbook**: Built-in seasonal promo table covering IPL Cricket nights, Monsoon combos, Navratri satvik specials, Diwali hampers, Holi, Eid, and long weekends.
- **India `₹0` Marketing Stack**: Replaces ₹55,000–₹1,85,000/month in Indian agency fees, aggregator commissions, and SaaS subscriptions with free WhatsApp Business, UPI, Google Maps (GBP), and Meta Business Suite.

## [1.0.0] - 2026-12-11

- Initial public release of **NURTURE**: installable Python package (`pyproject.toml`), unified `nurture` CLI, 5-agent marketing strategist, high-cost expense replacement hub, 7-file `.zip` company delivery packs, mobile-responsive Streamlit Cloud deployment, Docker, and GitHub Actions CI.
