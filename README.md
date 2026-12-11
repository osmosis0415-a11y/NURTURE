# 🌱 NURTURE

[![Deploy Free on Streamlit](https://static.streamlit.io/badges/streamlit_badge_black_white.svg)](https://share.streamlit.io/deploy?repository=osmosis0415-a11y/NURTURE&branch=main&mainModule=streamlit_app.py)
[![License: MIT](https://img.shields.io/badge/License-MIT-amber.svg)](https://github.com/osmosis0415-a11y/NURTURE/blob/main/LICENSE)

**100% Free & Open-Source Automated Marketing Strategist, High-Cost Expense Replacer & Owner Growth Academy for Small F&B and Hospitality Businesses.**

Built for independent restaurants, cafes, bakeries, bars, cloud kitchens, and boutique hotels — so owners never have to spend thousands on agencies, 18–35% delivery/OTA commissions, or bloated monthly SaaS subscriptions.

Licensed under the **MIT License** — free forever to use, customize, deploy, and deliver to small businesses.

---

## What Nurture Replaces (For \$0)

| Expensive Drain | Typical Cost | Nurture Free Replacement |
| --- | --- | --- |
| Delivery App & OTA Commissions | 18%–35% (\$3,000–\$12,000/mo) | **Commission Escape Calculator + Printable 4-Up Direct Order/Booking Slips** |
| Marketing Agency Retainer | \$1,500–\$4,000/mo | **5-Agent AI Strategist + 30-Day Roadmap + Social Calendar + Weekly Autopilot** |
| Menu Engineering Consultant | \$1,500–\$3,000/project | **Star / Plowhorse / Puzzle / Dog Profit Matrix Analyzer** |
| Paid Local Ads Agency | \$1,000–\$2,500/mo | **Self-Managed Meta & Google Local Ads Blueprint + Stop-Loss Guardrails** |
| Reputation / Review SaaS | \$300–\$600/mo | **AI Google & TripAdvisor Review Reply Studio** |
| Designers & Paid CRM Tools | \$100–\$400/mo | **Printable A5 VIP Table-Tent Builder, WhatsApp `wa.me` Builder & Margin Calculator** |

---

## Core Product Features

- **5-Agent Marketing Pipeline**: Business Diagnostic -> 30-Day Growth Strategy -> 7–30 Day Social & Promo Calendar -> WhatsApp/SMS/Email Retention Campaigns -> `$0` DIY Growth Coach & Owner Academy.
- **One-Click Company Delivery Pack (`.zip`)**: Exports 7 ready-to-use customized files (Owner Start Guide, Markdown Playbook, Calendar CSV, Printable Table Tent, Printable Direct-Order Slips, Local Ads Blueprint, JSON Data) to hand straight to a business owner.
- **\$0 Forever AI Options**:
  - `demo` *(default)*: Instant offline Smart Hospitality Engine (\$0, zero keys).
  - `ollama`: 100% free local open-source AI (`llama3.2`, `qwen2.5`, etc.).
  - `gemini` & `groq`: Free-tier cloud AI options.
- **Mobile & PC Web App + REST API + Weekly Autopilot**: Responsive mobile UI with automatic multi-user session privacy on public cloud hosts, plus FastAPI REST API and APScheduler weekly automation.

---

## Deploy Free on GitHub -> Live Mobile & PC Website (5 Minutes)

1. Create a public GitHub repository named **`NURTURE`** and upload this project.
2. Go to [share.streamlit.io](https://share.streamlit.io) -> **Create app** -> select `osmosis0415-a11y/NURTURE` -> Branch `main` -> Main file `streamlit_app.py` -> **Deploy**.
3. Share the live `https://*.streamlit.app` URL with small business owners. On Android/iPhone, tap **Share -> Add to Home Screen** to install it like a native app!

---

## Install & Run Locally (CLI / Package / Docker)

### Install as a Python Package
```bash
pip install -e .

# Check setup
nurture doctor

# Launch interactive dashboard (PC & Mobile over Wi-Fi with --host 0.0.0.0)
nurture dashboard

# Launch FastAPI REST API + Weekly Autopilot Scheduler (http://127.0.0.1:8000/docs)
nurture api --reload

# Generate a complete zipped Company Delivery Pack for business #1
nurture deliver --business-id 1

# Run Weekly Autopilot for all enabled venues
nurture autopilot --all
```

### One-Click Launchers for Business Owners
- **Windows**: Double-click `scripts/start_nurture.bat`
- **macOS / Linux**: Run `./scripts/start_nurture.sh`
- **Docker**: Run `docker compose up -d`

See [docs/COMPANY_DELIVERY_GUIDE.md](docs/COMPANY_DELIVERY_GUIDE.md) for the complete company handover workflow.
