# 🌱 NURTURE 🇮🇳 — Free Marketing Strategist for Indian F&B & Hospitality

[![Live Free Website (Zero Sign-In)](https://img.shields.io/badge/LIVE_FREE_SITE-Open_NURTURE-9a3412?style=for-the-badge)](https://osmosis0415-a11y.github.io/NURTURE/)
[![License: MIT](https://img.shields.io/badge/License-MIT-047857?style=for-the-badge)](https://github.com/osmosis0415-a11y/NURTURE/blob/main/LICENSE)

**Live Free Site (Mobile & PC — Zero Sign-In, Zero Subscriptions):**
👉 **https://osmosis0415-a11y.github.io/NURTURE/** — quick tools, opens instantly
👉 **https://osmosis0415-a11y.github.io/NURTURE/app/** — the **full Python app** (all 7 modules) running in your browser

Built for India's independent family restaurants, chai & filter-kaapi cafes, cloud kitchens, bakeries & mithai shops, microbreweries, QSRs, and boutique homestays — **100% free tools, zero accounts, zero logins, and 100% private on your own phone or PC**.

---

## Why NURTURE? (Replace Expensive Paid Tools With ₹0 Forever)

| High-Cost Drain in India | Typical Cost | NURTURE Free (`₹0`) Replacement |
| --- | --- | --- |
| **Swiggy, Zomato & MakeMyTrip Commissions** | 20%–32% (₹25k–₹1.5L+/mo) | **Commission Escape Calculator + Printable 4-Up Direct WhatsApp & UPI Slips** |
| **Marketing Agency Retainer** | ₹20,000–₹60,000/mo | **5-Agent Strategist + 30-Day Roadmap + Indian English & Hinglish Calendar** |
| **Indian Festival & IPL Campaigns** | Agency campaign fees | **Built-in IPL, Monsoon, Navratri, Diwali, Holi & Long-Weekend Promo Playbook** |
| **Menu Engineering Consultant** | ₹50,000+/project | **Interactive Star / Plowhorse / Puzzle / Dog Profit Matrix (in ₹)** |
| **Paid CRM, Bulk SMS & Review SaaS** | ₹4,000–₹20,000/mo | **WhatsApp (`+91`) Templates + 0%-Fee UPI Builder + Google Maps Reply Studio** |
| **Designers & Canva Pro** | ₹3,000–₹15,000/mo | **Printable A5 Counter Standee (with UPI ID) & 4-Up Bag-Insert Generator** |

---

## Use It Instantly — Zero Sign-In Required

1. **On Any Mobile Phone or PC (Free GitHub Pages):**
   - Open **https://osmosis0415-a11y.github.io/NURTURE/**
   - No login, no email signup, no Streamlit account, no subscriptions — everything runs privately inside your browser and saves locally on your device.
   - On Android (Chrome) or iPhone (Safari), tap **Share → Add to Home Screen** to install NURTURE like a native phone app!

2. **Full App in the Browser (`/app/`):**
   - Open **https://osmosis0415-a11y.github.io/NURTURE/app/** — the complete Streamlit dashboard and `nurture` package, run by [stlite](https://github.com/whitphx/stlite) (Python + Streamlit compiled to WebAssembly). No server.
   - Includes the 5-agent strategy runs, the 7-file Company Delivery Pack (`.zip`), saved run history, and the weekly autopilot.
   - Data is saved in the browser on that device (IndexedDB). Optional free AI: pick Gemini or Groq in the sidebar and paste your own free key — it is used only in that browser session.
   - Weekly autopilot: with no always-on server, a scheduled week's pack is generated the next time the app is opened after the scheduled time.
   - First load downloads about 30 MB (20–60 s on mobile data); later visits are faster. Built by `scripts/build_browser_app.py` in the Pages workflow.

3. **Nothing to install.** Everything — strategy, calendar, menu import, calculators, printables, the delivery pack and the weekly autopilot — runs on the website. There is no app to download and no Python, Docker or server to set up.

### Import your real menu (Petpooja, Zomato, Swiggy or a plain list)
Open **Menu Import & Insights** on the site, then:
1. Open your menu link (for example your Petpooja table-QR / online-order page), scroll to the bottom once, **Select All → Copy**.
2. Paste into NURTURE and press **Read menu**.
3. NURTURE lists every section, item and price, flags out-of-stock and duplicate items, suggests combos from your real prices, and lets you type weekly sales to feed the Menu Profit Matrix. Nothing is uploaded.

### Free AI (optional)
In the full app (`/app/`) pick **gemini** or **groq** in the sidebar and paste your own free key from Google AI Studio or Groq. It is used only in that browser session. The default engine works offline with no key.

### For contributors
The website is built from this repo by GitHub Actions on every push to `main`: `site/` is the quick-tools page and `scripts/build_browser_app.py` packages `src/nurture/` into `site/app/`. Run the tests with `pip install -e ".[dev]" && pytest`.
