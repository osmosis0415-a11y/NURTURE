# Nurture — Company Delivery & Handover Guide

This guide is designed for delivering **Nurture** directly to an independent restaurant, cafe, bakery, bar, cloud kitchen, or boutique hotel owner so they can start saving money and growing within 15 minutes.

## 3 Ways to Deliver Nurture to a Business

### Option A — Free Hosted Website Link (Zero Setup, Works on Any Phone or PC)
1. Deploy your `nurture` GitHub repo to [Streamlit Community Cloud](https://share.streamlit.io) (free).
2. Send the owner your live URL (`https://<your-app>.streamlit.app`).
3. Have them open it on their phone and tap **Share -> Add to Home Screen** — it behaves like a native app.
4. Each visitor's session is automatically isolated (`Private Session Mode`) so their numbers stay private.

### Option B — White-Glove Client Delivery Pack (`.zip` Handover)
Generate a customized 7-file `.zip` package for a specific business and send it over WhatsApp or Email:
- **From the Dashboard**: Fill in the business's profile in Tab 1 -> click **Generate Full Strategy Pack** -> click **Download Complete Nurture Delivery Pack (.zip)**.
- **From the CLI**:
  ```bash
  nurture deliver --business-id 1
  ```
Every delivery `.zip` includes:
- `00_START_HERE_OWNER_GUIDE.md` — Plain-English welcome & 15-minute quick start
- `01_Marketing_Playbook.md` — Diagnostic, 30-day roadmap, retention templates, `$0` stack & 5-minute skill lessons
- `02_Social_Promo_Calendar.csv` — Ready to import into Excel, Google Sheets, or Notion
- `03_Printable_VIP_Table_Tent.html` — Open in browser -> `Ctrl+P` to print or save PDF
- `04_Printable_Direct_Order_Slips.html` — 4-up delivery-bag inserts / OTA checkout cards to escape 18–35% commissions
- `05_Local_Ads_Blueprint.md` — Copy-paste Meta & Google Local Ads setup with stop-loss guardrails
- `06_Full_Data_Export.json` — Structured data export

### Option C — Self-Hosted Private PC / Local Network Installation
- **Windows Owners**: Unzip the `nurture` folder and double-click `scripts/start_nurture.bat`.
- **macOS / Linux Owners**: Run `./scripts/start_nurture.sh`.
- **Docker (Restaurants / Hotel Groups / IT Teams)**: Run `docker compose up -d` to host both the dashboard (`:8501`) and automated weekly API (`:8000`).

## Optional 100% Free AI Upgrades
- **Default (`demo`)**: Works offline forever at `$0` using Nurture's built-in hospitality strategy engine.
- **Local AI (`ollama`)**: Install [Ollama](https://ollama.com), run `ollama pull llama3.2`, and select `ollama` in the sidebar — 100% private, `$0` forever.
- **Free Cloud AI (`gemini` / `groq`)**: Add a free Google AI Studio or Groq API key in `.env` or Streamlit Cloud Secrets.
