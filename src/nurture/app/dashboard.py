from __future__ import annotations

import csv
import io
import os
import sys
import tempfile
import uuid
from datetime import datetime, timedelta, timezone
from pathlib import Path

import pandas as pd
import streamlit as st

# Ensure src/ is on sys.path when launched via `streamlit run src/nurture/app/dashboard.py`
SRC_DIR = Path(__file__).resolve().parent.parent.parent
if str(SRC_DIR) not in sys.path:
    sys.path.insert(0, str(SRC_DIR))

from nurture import __app_name__, __edition__, __version__
from nurture.agents.pipeline import MarketingStrategistPipeline
from nurture.automation.autopilot import (
    export_strategy_pack,
    render_markdown_playbook,
    run_weekly_autopilot,
)
from nurture.automation.deliver import build_delivery_zip_bytes
from nurture.config import settings
from nurture.database import Database
from nurture.llm.client import LLMClient
from nurture.llm.demo_engine import format_indian_currency, generate_demo_diy_toolkit
from nurture.models import (
    AutopilotConfigUpdate,
    BusinessProfile,
    BusinessProfileCreate,
    StrategyRunResult,
)
from nurture.tools.free_builders import (
    build_upi_payment_link,
    build_whatsapp_link,
    calculate_promo_margin,
    generate_printable_table_tent_html,
)
from nurture.tools.high_cost_replacers import (
    MenuItemInput,
    analyze_menu_engineering,
    calculate_commission_savings,
    generate_direct_conversion_slip_html,
    generate_local_ad_blueprint,
    generate_review_reply,
    get_indian_festival_playbook,
)

VENUE_TYPES = [
    "Family Restaurant / Casual Dining",
    "Cafe / Chai & Coffee House",
    "Cloud Kitchen / Tiffin & Delivery",
    "Bakery / Mithai & Patisserie",
    "Pub / Microbrewery / Lounge",
    "Boutique Hotel / Homestay / Resort",
    "QSR / Street-Food Kitchen",
]

BRAND_VOICES = [
    "Warm Indian Hospitality (Athithi Devo Bhava)",
    "Friendly Hinglish & Youthful",
    "Upscale & Refined",
    "Artisanal & Craft-Focused",
    "Cozy & Heritage Boutique",
]

COPY_LANGUAGES = [
    "Indian English",
    "Hinglish (English + Hindi Vibe)",
]

GOAL_OPTIONS = [
    "Fill Slow Midweek Days",
    "Shift Swiggy/Zomato/OTA Guests to Direct",
    "Increase Repeat Local Guests",
    "Raise Average Bill / Room ADR",
    "Festival, IPL & Seasonal Promotions",
]

CHANNEL_OPTIONS = ["Instagram", "WhatsApp", "Google Maps / GBP", "YouTube Shorts", "Facebook", "SMS", "Email"]
DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"]
SHORT_DAYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"]


def _configure_page() -> None:
    st.set_page_config(
        page_title=f"{__app_name__} — Free Hospitality Marketing Strategist",
        page_icon="🌱",
        layout="wide",
        initial_sidebar_state="auto",
    )

    st.markdown(
        """
    <style>
    .hero-banner {
        background: linear-gradient(135deg, #1f2937 0%, #374151 60%, #92400e 100%);
        color: #ffffff;
        padding: 1.35rem 1.6rem;
        border-radius: 14px;
        margin-bottom: 1.2rem;
    }
    .hero-banner h1 { margin: 0 0 0.3rem 0; font-size: 1.75rem; color: #fff; line-height: 1.25; }
    .hero-banner p { margin: 0; opacity: 0.92; font-size: 0.96rem; line-height: 1.45; }
    .card {
        background: #ffffff;
        border: 1px solid #e5e7eb;
        border-radius: 12px;
        padding: 1rem 1.2rem;
        margin-bottom: 0.85rem;
    }
    .pill {
        display: inline-block;
        padding: 0.18rem 0.6rem;
        border-radius: 999px;
        font-size: 0.78rem;
        font-weight: 600;
        background: #fef3c7;
        color: #92400e;
        margin-right: 0.35rem;
    }
    /* Mobile & tablet responsiveness */
    .stTabs [data-baseweb="tab-list"] {
        gap: 0.35rem;
        overflow-x: auto;
        flex-wrap: nowrap;
        -webkit-overflow-scrolling: touch;
        scrollbar-width: thin;
    }
    .stTabs [data-baseweb="tab"] {
        white-space: nowrap;
        flex-shrink: 0;
    }
    @media (max-width: 768px) {
        .block-container {
            padding-top: 2.2rem !important;
            padding-left: 0.85rem !important;
            padding-right: 0.85rem !important;
        }
        .hero-banner {
            padding: 1rem 1.1rem;
            border-radius: 10px;
        }
        .hero-banner h1 {
            font-size: 1.3rem !important;
        }
        .hero-banner p {
            font-size: 0.86rem !important;
        }
        .stButton > button, .stDownloadButton > button {
            min-height: 2.85rem;
            font-size: 0.95rem;
        }
    }
    </style>
    """,
        unsafe_allow_html=True,
    )


def _sync_streamlit_secrets() -> None:
    """Allow free cloud hosts (Streamlit Cloud / HF Spaces) to inject API keys via st.secrets."""
    try:
        for secret_key, attr in (
            ("LLM_PROVIDER", "llm_provider"),
            ("GEMINI_API_KEY", "gemini_api_key"),
            ("GROQ_API_KEY", "groq_api_key"),
            ("OPENAI_API_KEY", "openai_api_key"),
        ):
            if secret_key in st.secrets and st.secrets[secret_key]:
                setattr(settings, attr, str(st.secrets[secret_key]))
    except Exception:
        # No secrets.toml configured (normal for local runs)
        pass


_KEY_FIELDS = {
    "gemini": ("gemini_api_key", "Gemini API key (free: aistudio.google.com/apikey)"),
    "groq": ("groq_api_key", "Groq API key (free: console.groq.com)"),
    "openai": ("openai_api_key", "OpenAI API key"),
}


def _api_key_input(provider: str) -> None:
    """Let visitors paste their own free-tier key. Kept only for this session, never saved."""
    if provider not in _KEY_FIELDS:
        if provider == "ollama" and settings.is_browser():
            st.caption(
                "Ollama must run on this device with `OLLAMA_ORIGINS=*` set so the browser can reach it."
            )
        return
    if settings.is_public_cloud() and not settings.is_browser():
        # On a shared server the settings object is shared by every visitor, so a pasted
        # key would leak to other people. Keys there come from st.secrets only.
        return
    attr, label = _KEY_FIELDS[provider]
    session_key = f"user_key_{provider}"
    typed = st.text_input(
        label,
        type="password",
        key=session_key,
        help="Used only in this browser session to call the AI provider directly. Not stored or uploaded anywhere else.",
    )
    if typed.strip():
        setattr(settings, attr, typed.strip())


def _last_scheduled_slot(day: str, hour: int, now: datetime) -> datetime:
    """Most recent past occurrence of the weekly autopilot slot (e.g. 'mon' at 9:00)."""
    target_wd = SHORT_DAYS.index(day) if day in SHORT_DAYS else 0
    slot = now.replace(hour=int(hour), minute=0, second=0, microsecond=0)
    slot -= timedelta(days=(now.weekday() - target_wd) % 7)
    if slot > now:
        slot -= timedelta(days=7)
    return slot


def _browser_autopilot_catch_up(db: Database, provider: str) -> list[StrategyRunResult]:
    """In the browser there is no always-on server, so when the app is opened we run any
    weekly autopilot whose scheduled slot has passed since its last autopilot run."""
    if st.session_state.get("_autopilot_catch_up_done"):
        return []
    st.session_state["_autopilot_catch_up_done"] = True
    now_utc = datetime.now(timezone.utc)
    now_local = datetime.now()
    done: list[StrategyRunResult] = []
    for biz in db.list_businesses():
        if not biz.autopilot_enabled:
            continue
        slot_local = _last_scheduled_slot(biz.autopilot_day, biz.autopilot_hour, now_local)
        slot_utc = now_utc - (now_local - slot_local)
        runs = db.list_runs(business_id=biz.id, limit=50)
        if not runs:
            # Never used yet (e.g. a sample venue on a first visit): don't run it unasked.
            continue
        last_auto = next((r for r in runs if r["run_type"] == "weekly_autopilot"), None)
        if last_auto:
            try:
                last_dt = datetime.fromisoformat(str(last_auto["created_at"]))
                if last_dt.tzinfo is None:
                    last_dt = last_dt.replace(tzinfo=timezone.utc)
            except ValueError:
                last_dt = None
            if last_dt and last_dt >= slot_utc:
                continue
        done.append(run_weekly_autopilot(business_id=biz.id, provider=provider, db=db, calendar_days=7))
    return done


@st.cache_resource
def _get_local_db() -> Database:
    return Database()


def get_db() -> Database:
    """
    On public cloud deployments, isolate each visitor in a private per-session SQLite DB
    so small business owners never see each other's private revenue or menu numbers.
    Locally on PC, persist permanently to ./data/nurture.db.
    """
    if settings.is_public_cloud():
        if "session_db" not in st.session_state:
            session_dir = Path(tempfile.gettempdir()) / "fb_strategist_sessions"
            session_dir.mkdir(parents=True, exist_ok=True)
            db_file = session_dir / f"session_{uuid.uuid4().hex}.db"
            st.session_state["session_db"] = Database(db_path=db_file)
        return st.session_state["session_db"]
    return _get_local_db()


def calendar_to_csv_bytes(result: StrategyRunResult) -> bytes:
    buf = io.StringIO()
    writer = csv.writer(buf)
    writer.writerow(
        [
            "Day",
            "Week",
            "DayOfWeek",
            "Platform",
            "Format",
            "Pillar",
            "BestTime",
            "PromoTieIn",
            "Hook",
            "Caption",
            "VisualDirection",
            "CTA",
            "Hashtags",
        ]
    )
    for post in result.calendar.posts:
        writer.writerow(
            [
                post.day_offset,
                post.week_number,
                post.day_of_week,
                post.platform,
                post.format,
                post.content_pillar,
                post.best_post_time,
                post.promo_tie_in,
                post.hook,
                post.caption,
                post.visual_direction,
                post.cta,
                " ".join(post.hashtags),
            ]
        )
    return buf.getvalue().encode("utf-8")


def render_business_form(existing: BusinessProfile | None = None) -> BusinessProfileCreate | None:
    is_new = existing is None
    form_key = "new_biz_form" if is_new else f"edit_biz_form_{existing.id}"

    with st.form(form_key):
        col1, col2, col3 = st.columns([2, 1.5, 1.5])
        name = col1.text_input("Business Name", value="" if is_new else existing.name, placeholder="e.g. Spice Route Kitchen / Chai & Co.")
        vt_idx = VENUE_TYPES.index(existing.venue_type) if (not is_new and existing.venue_type in VENUE_TYPES) else 0
        venue_type = col2.selectbox("Venue Type", VENUE_TYPES, index=vt_idx)
        bv_idx = BRAND_VOICES.index(existing.brand_voice) if (not is_new and existing.brand_voice in BRAND_VOICES) else 0
        brand_voice = col3.selectbox("Brand Voice", BRAND_VOICES, index=bv_idx)

        col4, col5, col5b = st.columns([1.4, 2.1, 1.2])
        location = col4.text_input(
            "City & Locality",
            value="" if is_new else existing.location,
            placeholder="e.g. Hyderabad - Jubilee Hills / Pune - Koregaon Park",
        )
        target_audience = col5.text_input(
            "Target Guests",
            value="" if is_new else existing.target_audience,
            placeholder="e.g. Local families, IT crowd, college students, weekend travellers",
        )
        lang_idx = COPY_LANGUAGES.index(existing.copy_language) if (not is_new and existing.copy_language in COPY_LANGUAGES) else 0
        copy_language = col5b.selectbox("Copy Style", COPY_LANGUAGES, index=lang_idx)

        signature_raw = st.text_area(
            "High-Margin Signature Items / Thalis / Room Packages (one per line)",
            value="" if is_new else "\n".join(existing.signature_items),
            height=90,
            placeholder="Hyderabadi Dum Biryani\nFilter Kaapi Cold Brew\nHeritage Courtyard Weekend Package",
        )

        c6, c7 = st.columns(2)
        slow_days = c6.multiselect(
            "Slowest Days to Fill",
            DAYS,
            default=["Tuesday", "Wednesday"] if is_new else existing.slow_days,
        )
        peak_days = c7.multiselect(
            "Peak Days",
            DAYS,
            default=["Friday", "Saturday", "Sunday"] if is_new else existing.peak_days,
        )

        c8, c9, c10 = st.columns([0.8, 1.6, 1.6])
        currency = c8.text_input("Currency", value="₹" if is_new else existing.currency)
        avg_check = c9.number_input(
            "Average Bill / Room ADR",
            min_value=1.0,
            value=650.0 if is_new else float(existing.average_check),
            step=50.0,
        )
        monthly_budget = c10.number_input(
            "Monthly Marketing Budget",
            min_value=0.0,
            value=15000.0 if is_new else float(existing.monthly_marketing_budget),
            step=1000.0,
        )

        cu1, cu2 = st.columns(2)
        whatsapp_number = cu1.text_input(
            "WhatsApp Business Number (+91, optional)",
            value="" if is_new else existing.whatsapp_number,
            placeholder="e.g. +919848012345",
        )
        upi_id = cu2.text_input(
            "Direct UPI ID (0% Fee, optional)",
            value="" if is_new else existing.upi_id,
            placeholder="e.g. yourcafe@okaxis",
        )

        c11, c12 = st.columns(2)
        default_goals = (
            ["Fill Slow Midweek Days", "Shift Swiggy/Zomato/OTA Guests to Direct"]
            if is_new
            else [g for g in existing.primary_goals if g in GOAL_OPTIONS] or [GOAL_OPTIONS[0]]
        )
        primary_goals = c11.multiselect("Primary Goals", GOAL_OPTIONS, default=default_goals)
        default_channels = (
            ["Instagram", "WhatsApp", "Google Maps / GBP", "YouTube Shorts"]
            if is_new
            else [ch for ch in existing.channels if ch in CHANNEL_OPTIONS] or ["Instagram", "WhatsApp"]
        )
        channels = c12.multiselect("Active Marketing Channels", CHANNEL_OPTIONS, default=default_channels)

        usp = st.text_input(
            "Unique Vibe / Selling Point (USP)",
            value="" if is_new else existing.usp,
            placeholder="What makes local guests love your kitchen, cafe, or homestay?",
        )
        upcoming_events = st.text_input(
            "Upcoming Indian Festivals, IPL Nights, or Menu Launches (comma-separated)",
            value="IPL Match Nights, Monsoon Combos, Diwali Festive Hampers" if is_new else existing.upcoming_events,
            placeholder="IPL Match Screening, Navratri Thali, Diwali Gift Hampers, Long Weekend Stay",
        )

        submitted = st.form_submit_button(
            "Create Business Profile" if is_new else "Save Profile Changes",
            type="primary",
            width="stretch",
        )
        if not submitted:
            return None

        if len(name.strip()) < 2 or len(location.strip()) < 2 or len(target_audience.strip()) < 3:
            st.error("Please fill in Business Name, City/Locality, and Target Guests.")
            return None

        items = [line.strip() for line in signature_raw.splitlines() if line.strip()]
        return BusinessProfileCreate(
            name=name.strip(),
            venue_type=venue_type,
            location=location.strip(),
            target_audience=target_audience.strip(),
            signature_items=items or ["House Signature Special"],
            slow_days=slow_days or ["Tuesday", "Wednesday"],
            peak_days=peak_days or ["Friday", "Saturday", "Sunday"],
            average_check=avg_check,
            currency=currency.strip() or "₹",
            monthly_marketing_budget=monthly_budget,
            brand_voice=brand_voice,
            copy_language=copy_language,
            primary_goals=primary_goals or [GOAL_OPTIONS[0]],
            channels=channels or ["Instagram", "WhatsApp", "Google Maps / GBP"],
            usp=usp.strip(),
            upcoming_events=upcoming_events.strip(),
            upi_id=upi_id.strip(),
            whatsapp_number=whatsapp_number.strip(),
            autopilot_enabled=True if is_new else existing.autopilot_enabled,
            autopilot_day="mon" if is_new else existing.autopilot_day,
            autopilot_hour=9 if is_new else existing.autopilot_hour,
        )


def main() -> None:
    _configure_page()
    _sync_streamlit_secrets()
    db = get_db()
    pipeline = MarketingStrategistPipeline(db=db)
    businesses = db.list_businesses()

    # Sidebar Navigation & Controls
    with st.sidebar:
        st.title(f"🌱 {__app_name__} 🇮🇳")
        st.caption(f"v{__version__} • {__edition__}")
        if settings.is_browser():
            st.caption("🔒 Browser Mode (Saved privately in this browser on this device — nothing is uploaded)")
        elif settings.is_public_cloud():
            st.caption("🔒 Private Session Mode (Your data stays private to this browser session)")
        else:
            st.caption("💾 Local Mode (Saved permanently on your computer)")

        mode = st.radio("Workspace", ["Active Business", "➕ Add New Business"], horizontal=True)

        selected_biz: BusinessProfile | None = None
        if mode == "Active Business" and businesses:
            biz_labels = {f"{b.name} ({b.venue_type})": b for b in businesses}
            chosen_label = st.selectbox("Select Business", list(biz_labels.keys()))
            selected_biz = biz_labels[chosen_label]

        st.divider()
        provider_options = ["demo", "ollama", "gemini", "groq", "openai"]
        provider_labels = {
            "demo": "demo — $0 Built-In Smart Engine (Offline)",
            "ollama": "ollama — $0 Free Local AI (Ollama)",
            "gemini": "gemini — Google AI Studio Free Tier",
            "groq": "groq — Groq Free Tier",
            "openai": "openai — OpenAI API (Optional)",
        }
        provider = st.selectbox(
            "AI Strategist Engine ($0 Options First)",
            provider_options,
            format_func=lambda k: provider_labels[k],
            index=provider_options.index(
                settings.llm_provider if settings.llm_provider in provider_options else "demo"
            ),
            help="Use 'demo' or local 'ollama' for 100% free forever usage with zero API bills.",
        )
        _api_key_input(provider)
        llm_preview = LLMClient(provider=provider)
        st.caption(f"Active Engine: `{llm_preview.effective_provider()}`")

        if selected_biz:
            st.divider()
            st.markdown(f"**📍 Locality:** {selected_biz.location}")
            st.markdown(f"**📉 Slow Days:** {', '.join(selected_biz.slow_days)}")
            st.markdown(
                f"**💳 Avg Bill / ADR:** {format_indian_currency(selected_biz.average_check, selected_biz.currency)}"
            )
            st.markdown(f"**🗣️ Copy Style:** {selected_biz.copy_language}")
            status_text = (
                f"Enabled ({selected_biz.autopilot_day.upper()} @ {selected_biz.autopilot_hour:02d}:00)"
                if selected_biz.autopilot_enabled
                else "Paused"
            )
            st.markdown(f"**🤖 Weekly Autopilot:** {status_text}")

    if settings.is_browser():
        caught_up = _browser_autopilot_catch_up(db, provider)
        for res in caught_up:
            st.toast(f"🤖 Weekly Autopilot ran for {res.business_name} (Run #{res.run_id}) — see the Autopilot tab.")

    # Top Hero Banner
    st.markdown(
        """
        <div class="hero-banner">
            <h1>NURTURE 🇮🇳 — Free Marketing Strategist for Indian F&B & Hospitality</h1>
            <p>100% Free & Open-Source • Beat 25-32% Swiggy/Zomato/OTA Commissions • WhatsApp + 0%-Fee UPI Direct Growth • Hinglish & Indian English</p>
        </div>
        """,
        unsafe_allow_html=True,
    )

    if mode == "➕ Add New Business" or not selected_biz:
        st.subheader("Onboard a New Restaurant, Cafe, Bar, Bakery, or Boutique Hotel")
        created_payload = render_business_form(existing=None)
        if created_payload:
            new_biz = db.create_business(created_payload)
            st.success(f"Created **{new_biz.name}**! Switch to 'Active Business' in the sidebar to generate your strategy.")
            st.rerun()
        return

    # Load latest or selected run into session state
    run_state_key = f"active_run_biz_{selected_biz.id}"
    if run_state_key not in st.session_state:
        st.session_state[run_state_key] = db.get_latest_run(selected_biz.id)

    active_run: StrategyRunResult | None = st.session_state[run_state_key]

    tabs = st.tabs(
        [
            "🏪 Venue Profile & Run",
            "📈 Diagnostic & 30-Day Strategy",
            "📅 Social & Promo Calendar",
            "💬 WhatsApp & Guest Retention",
            "💰 Beat Swiggy/Zomato/OTA & Agencies",
            "🌱 ₹0 India Toolkit & Academy",
            "🤖 Weekly Autopilot & History",
        ]
    )

    # TAB 1: Profile & Pipeline Trigger
    with tabs[0]:
        col_run, col_quick = st.columns([2, 1])
        with col_run:
            st.subheader(f"Run Multi-Agent Strategist for {selected_biz.name}")
            st.write(
                "Chains 5 specialized agents: **Business Profiler** → **30-Day Growth Strategist** → "
                "**Social & Promo Calendar Director** → **Guest Retention Specialist** → **$0 DIY Growth Coach**."
            )
        with col_quick:
            cal_days = st.slider("Calendar Length (Days)", min_value=7, max_value=30, value=14)
            if st.button("🚀 Generate Full Strategy Pack", type="primary", width="stretch"):
                with st.spinner("Running 4-agent marketing strategist pipeline..."):
                    result = pipeline.run_for_profile(
                        profile=selected_biz,
                        provider=provider,
                        calendar_days=cal_days,
                        run_type="full_strategy",
                        persist=False,
                    )
                    result.exported_files = export_strategy_pack(result)
                    result = db.save_run(result)
                    st.session_state[run_state_key] = result
                    active_run = result
                st.success(
                    f"Strategy Run #{result.run_id} ready ({result.provider_used})! Explore the tabs above or download the complete company handover pack below."
                )

        if active_run:
            st.download_button(
                "📦 Download Complete Nurture Company Delivery Pack (.zip — 7 Ready-to-Use Files)",
                data=build_delivery_zip_bytes(selected_biz, active_run),
                file_name=f"{selected_biz.name.lower().replace(' ', '_')}_nurture_delivery_pack.zip",
                mime="application/zip",
                width="stretch",
                key=f"dl_pack_tab1_{active_run.run_id}",
            )

        st.divider()
        st.subheader("Edit Business Profile")
        updated_payload = render_business_form(existing=selected_biz)
        if updated_payload:
            db.update_business(selected_biz.id, updated_payload)
            st.success("Profile updated!")
            st.rerun()

    # TAB 2: Diagnostic & 30-Day Strategy
    with tabs[1]:
        if not active_run:
            st.info("No strategy generated yet for this venue. Click **Generate Full Strategy Pack** in Tab 1.")
        else:
            d = active_run.diagnostic
            s = active_run.strategy

            top_l, top_r = st.columns([3, 1])
            with top_l:
                st.subheader(f"Executive Diagnostic — {active_run.business_name}")
                st.caption(f"Run #{active_run.run_id} • {active_run.created_at} UTC • Engine: {active_run.provider_used}")
            with top_r:
                st.download_button(
                    "⬇️ Download Full Playbook (.md)",
                    data=render_markdown_playbook(active_run).encode("utf-8"),
                    file_name=f"{selected_biz.name.lower().replace(' ', '_')}_playbook.md",
                    mime="text/markdown",
                    width="stretch",
                )

            st.info(f"**Positioning Statement:** {d.positioning_statement}")
            st.write(d.executive_summary)

            c1, c2, c3 = st.columns(3)
            with c1:
                st.markdown("#### ✅ Core Strengths")
                for item in d.strengths:
                    st.markdown(f"- {item}")
            with c2:
                st.markdown("#### ⚠️ Growth Leaks")
                for item in d.growth_leaks:
                    st.markdown(f"- {item}")
            with c3:
                st.markdown("#### ⚡ 48-Hour Quick Wins")
                for item in d.quick_wins_48h:
                    st.markdown(f"- {item}")

            st.divider()
            col_kpi, col_budget = st.columns([1.6, 1])
            with col_kpi:
                st.markdown("#### 🎯 30-Day KPI Targets")
                kpi_df = pd.DataFrame([k.model_dump() for k in d.kpi_targets])
                kpi_df.columns = ["Metric", "Baseline", "30-Day Target", "How to Track"]
                st.dataframe(kpi_df, width="stretch", hide_index=True)
            with col_budget:
                st.markdown("#### 💰 Suggested Budget Split (%)")
                budget_df = pd.DataFrame(
                    {
                        "Channel": list(d.budget_allocation.keys()),
                        "Share (%)": list(d.budget_allocation.values()),
                    }
                ).set_index("Channel")
                st.bar_chart(budget_df)

            st.divider()
            st.subheader("🗺️ 30-Day Growth Roadmap")
            st.success(f"**North Star Goal:** {s.north_star_goal}")
            st.markdown(f"**Core Campaign Hook:** {s.core_campaign_hook}")
            st.markdown(f"**Estimated Monthly Impact:** {s.estimated_monthly_impact}")

            with st.expander("🛟 Slow-Day Recovery Playbook", expanded=True):
                for tactic in s.slow_day_recovery_playbook:
                    st.markdown(f"- {tactic}")

            for wk in s.weekly_roadmap:
                with st.expander(f"Week {wk.week_number}: {wk.theme}", expanded=(wk.week_number == 1)):
                    st.markdown(f"**Objective:** {wk.primary_objective}")
                    w1, w2, w3 = st.columns(3)
                    w1.markdown(f"**🎁 Signature Promo**\n\n{wk.signature_promo}")
                    w2.markdown(f"**📉 Slow-Day Tactic**\n\n{wk.slow_day_tactic}")
                    w3.markdown(f"**⬆️ Upsell / Bundle**\n\n{wk.upsell_or_bundle}")
                    st.markdown("**Owner Action Checklist:**")
                    for idx, task in enumerate(wk.owner_checklist):
                        st.checkbox(task, key=f"chk_{active_run.run_id}_w{wk.week_number}_{idx}")

    # TAB 3: Social Media & Promo Calendar
    with tabs[2]:
        if not active_run:
            st.info("Generate a strategy pack first in Tab 1 to view your Social & Promo Calendar.")
        else:
            cal = active_run.calendar
            h1, h2 = st.columns([3, 1])
            with h1:
                st.subheader("Social Media & Promo Calendar")
                st.write(cal.cadence_summary)
                st.caption("Seasonal Tie-Ins: " + " • ".join(cal.seasonal_tie_ins))
            with h2:
                st.download_button(
                    "⬇️ Export Calendar (.csv)",
                    data=calendar_to_csv_bytes(active_run),
                    file_name=f"{selected_biz.name.lower().replace(' ', '_')}_calendar.csv",
                    mime="text/csv",
                    width="stretch",
                )

            f1, f2, f3 = st.columns(3)
            platforms = sorted({p.platform for p in cal.posts})
            pillars = sorted({p.content_pillar for p in cal.posts})
            weeks = sorted({p.week_number for p in cal.posts})

            sel_platforms = f1.multiselect("Filter Platform", platforms, default=platforms)
            sel_pillars = f2.multiselect("Filter Pillar", pillars, default=pillars)
            sel_weeks = f3.multiselect("Filter Week", weeks, default=weeks)

            filtered = [
                p
                for p in cal.posts
                if p.platform in sel_platforms
                and p.content_pillar in sel_pillars
                and p.week_number in sel_weeks
            ]
            st.caption(f"Showing {len(filtered)} of {len(cal.posts)} scheduled posts")

            for post in filtered:
                title = (
                    f"Day {post.day_offset} ({post.day_of_week}) • {post.platform} • "
                    f"{post.format} — {post.content_pillar}"
                )
                with st.expander(title, expanded=(post.day_offset <= 3)):
                    m1, m2, m3 = st.columns(3)
                    m1.markdown(f"**Best Time:** {post.best_post_time}")
                    m2.markdown(f"**Promo Tie-In:** {post.promo_tie_in or 'Brand Building'}")
                    m3.markdown(f"**Week:** Week {post.week_number}")

                    st.markdown(f"**🎣 Hook:** {post.hook}")
                    st.markdown(f"**🎬 Visual / Shot Direction:** {post.visual_direction}")
                    st.markdown("**✍️ Ready-to-Post Caption & Hashtags:**")
                    st.code(f"{post.caption}\n\n{' '.join(post.hashtags)}", language="text")
                    st.markdown(f"**👉 Call to Action:** {post.cta}")

    # TAB 4: Guest Retention Campaigns
    with tabs[3]:
        if not active_run:
            st.info("Generate a strategy pack first in Tab 1 to unlock WhatsApp, SMS, and Email retention campaigns.")
        else:
            ret = active_run.retention
            st.subheader("Guest Retention & Direct Outreach Suite")
            st.write(ret.retention_philosophy)

            with st.expander("📋 How to Grow Your Guest List Every Shift", expanded=True):
                for tactic in ret.list_building_tactics:
                    st.markdown(f"- {tactic}")

            channels_avail = sorted({c.channel for c in ret.campaigns})
            chosen_ch = st.multiselect("Filter Channel", channels_avail, default=channels_avail)

            for camp in ret.campaigns:
                if camp.channel not in chosen_ch:
                    continue
                with st.expander(f"[{camp.channel}] {camp.name} — {camp.trigger_type}", expanded=True):
                    r1, r2, r3 = st.columns(3)
                    r1.markdown(f"**Segment:** {camp.target_segment}")
                    r2.markdown(f"**Send Timing:** {camp.send_timing}")
                    r3.markdown(f"**Est. Lift:** {camp.estimated_revenue_lift}")

                    st.markdown(f"**Subject / Preview:** `{camp.subject_or_preview}`")
                    st.markdown(f"**Offer Mechanic:** {camp.offer_mechanic} *(Expected redemption: {camp.expected_redemption_rate})*")
                    st.code(camp.message_body, language="text")

    # TAB 5: Replace High-Cost Expenses (Commissions, Consultants, Review SaaS, Ads Agencies)
    with tabs[4]:
        st.subheader(f"💰 Replace the Biggest Expenses Small Hospitality Owners Pay — {selected_biz.name}")
        st.caption(
            "Built to replace 18-35% delivery/OTA commissions, $1,500+ menu consultants, "
            "$300-600/mo reputation tools, and $1,000-2,500/mo paid ad agencies — for $0."
        )

        # 1. Commission Escape Engine
        with st.expander(
            "1. 💸 Beat 22%-32% Swiggy / Zomato / MakeMyTrip Commissions (Save Lakhs Every Year)",
            expanded=True,
        ):
            ce1, ce2, ce3, ce4 = st.columns(4)
            default_rev = selected_biz.average_check * 220
            tp_rev = ce1.number_input(
                f"Monthly Swiggy/Zomato/OTA Sales ({selected_biz.currency})",
                min_value=1000.0,
                value=float(default_rev),
                step=5000.0,
                key=f"ce_rev_{selected_biz.id}",
            )
            is_stay = "hotel" in selected_biz.venue_type.lower() or "homestay" in selected_biz.venue_type.lower()
            comm_pct = ce2.slider(
                "App / OTA Commission (%)",
                min_value=10,
                max_value=38,
                value=20 if is_stay else 28,
                key=f"ce_pct_{selected_biz.id}",
            )
            conv_pct = ce3.slider(
                "Shift Repeat Guests to Direct (%)",
                min_value=10,
                max_value=75,
                value=35,
                key=f"ce_conv_{selected_biz.id}",
            )
            perk_pct = ce4.slider(
                "Direct WhatsApp Perk Cost (%)",
                min_value=0,
                max_value=15,
                value=5,
                key=f"ce_perk_{selected_biz.id}",
            )
            cs = calculate_commission_savings(
                tp_rev,
                float(comm_pct),
                float(conv_pct),
                float(perk_pct),
                currency=selected_biz.currency,
            )
            cm1, cm2, cm3 = st.columns(3)
            cm1.metric(
                "Lost to Apps/OTAs Yearly",
                format_indian_currency(float(cs["annual_fee_lost"]), selected_biz.currency),
                f"-{comm_pct}% fee",
                delta_color="inverse",
            )
            cm2.metric(
                "Net Cash Saved / Month",
                format_indian_currency(float(cs["net_monthly_saved"]), selected_biz.currency),
            )
            cm3.metric(
                "Net Cash Saved / Year",
                format_indian_currency(float(cs["net_annual_saved"]), selected_biz.currency),
            )
            st.success(str(cs["summary"]))

            ds1, ds2 = st.columns(2)
            direct_perk = ds1.text_input(
                "Direct WhatsApp + UPI VIP Perk",
                value="Free Signature Starter / 0% App Markup on Your Next Direct Order!",
                key=f"ce_perk_txt_{selected_biz.id}",
            )
            direct_contact = ds2.text_input(
                "Your Direct WhatsApp Number (+91) or Website",
                value=selected_biz.whatsapp_number or f"WhatsApp / Direct Link for {selected_biz.name}",
                key=f"ce_direct_url_{selected_biz.id}",
            )
            slip_html = generate_direct_conversion_slip_html(
                business_name=selected_biz.name,
                venue_type=selected_biz.venue_type,
                direct_perk=direct_perk,
                direct_url_or_phone=direct_contact,
                upi_id=selected_biz.upi_id,
            )
            st.download_button(
                "🖨️ Download Printable 4-Up Swiggy/Zomato/OTA Escape Slips (.html -> Ctrl+P to Print)",
                data=slip_html.encode("utf-8"),
                file_name=f"{selected_biz.name.lower().replace(' ', '_')}_direct_slips.html",
                mime="text/html",
                width="stretch",
            )

        # 1B. Indian Festival, IPL & Monsoon Playbook
        with st.expander(
            "🇮🇳 Indian Festival, IPL Cricket & Monsoon Promo Playbook (Year-Round Sales Calendar)",
            expanded=False,
        ):
            fest_df = pd.DataFrame(get_indian_festival_playbook(selected_biz))
            st.dataframe(fest_df, width="stretch", hide_index=True)

        # 2. Free Menu / Package Profit Engineering Matrix
        with st.expander(
            "2. 📊 Free Menu / Room Package Profit Engineer (Replaces $1,500-$3,000 Consultants)",
            expanded=False,
        ):
            st.caption("Edit your top dishes, drinks, or room packages below to classify Stars, Plowhorses, Puzzles & Dogs.")
            sig = selected_biz.signature_items or ["Signature Main", "House Drink", "Popular Classic", "Slow Mover"]
            default_rows = [
                {
                    "Item": sig[0],
                    "Price": float(selected_biz.average_check),
                    "Direct Cost": round(selected_biz.average_check * 0.28, 2),
                    "Weekly Sold": 45,
                },
                {
                    "Item": sig[1] if len(sig) > 1 else "High-Margin Signature Pairing",
                    "Price": round(selected_biz.average_check * 0.55, 2),
                    "Direct Cost": round(selected_biz.average_check * 0.11, 2),
                    "Weekly Sold": 18,
                },
                {
                    "Item": sig[2] if len(sig) > 2 else "Crowd Favorite Classic",
                    "Price": round(selected_biz.average_check * 0.85, 2),
                    "Direct Cost": round(selected_biz.average_check * 0.42, 2),
                    "Weekly Sold": 60,
                },
                {
                    "Item": "Low-Volume Legacy Item",
                    "Price": round(selected_biz.average_check * 0.70, 2),
                    "Direct Cost": round(selected_biz.average_check * 0.36, 2),
                    "Weekly Sold": 10,
                },
            ]
            edited_df = st.data_editor(
                pd.DataFrame(default_rows),
                num_rows="dynamic",
                width="stretch",
                key=f"menu_editor_{selected_biz.id}",
            )
            valid_items: list[MenuItemInput] = []
            for row in edited_df.to_dict(orient="records"):
                name_val = str(row.get("Item") or "").strip()
                price_val = row.get("Price")
                cost_val = row.get("Direct Cost")
                sold_val = row.get("Weekly Sold")
                if name_val and price_val and float(price_val) > 0:
                    valid_items.append(
                        MenuItemInput(
                            name=name_val,
                            price=float(price_val),
                            unit_cost=max(0.0, float(cost_val or 0.0)),
                            weekly_units_sold=max(0, int(sold_val or 0)),
                        )
                    )
            if valid_items:
                report = analyze_menu_engineering(valid_items)
                mm1, mm2, mm3 = st.columns(3)
                mm1.metric("Current Weekly Profit", f"{selected_biz.currency}{report.total_weekly_profit:,.2f}")
                mm2.metric("Avg Profit / Unit", f"{selected_biz.currency}{report.avg_contribution_margin:,.2f}")
                mm3.metric("Est. Monthly Upside", f"+{selected_biz.currency}{report.estimated_monthly_profit_upside:,.2f}")

                res_df = pd.DataFrame([i.model_dump() for i in report.items])[
                    ["name", "category", "price", "unit_cost", "contribution_margin", "margin_pct", "weekly_units_sold", "recommended_action"]
                ]
                res_df.columns = ["Item", "Matrix", "Price", "Cost", "Profit/Unit", "Margin %", "Wk Sold", "Consultant Action"]
                st.dataframe(res_df, width="stretch", hide_index=True)
                for tip in report.executive_takeaways:
                    st.markdown(f"- {tip}")

        # 3. Free AI Review & Reputation Reply Studio
        with st.expander(
            "3. ⭐ Free Google / TripAdvisor Review Reply Studio (Replaces $300-$600/mo Birdeye/Podium)",
            expanded=False,
        ):
            rv1, rv2 = st.columns([2, 1])
            rev_name = rv1.text_input("Guest Name (optional)", placeholder="e.g. Priya or Alex", key=f"rv_n_{selected_biz.id}")
            rev_rating = rv2.slider("Star Rating", min_value=1, max_value=5, value=5, key=f"rv_r_{selected_biz.id}")
            rev_body = st.text_area(
                "Paste Guest Review",
                placeholder="Paste any 5-star praise or tough 1-star complaint here...",
                height=85,
                key=f"rv_t_{selected_biz.id}",
            )
            if st.button("✍️ Draft Owner Reply (Free)", key=f"rv_btn_{selected_biz.id}"):
                if not rev_body.strip():
                    st.warning("Paste a review first to generate a tailored owner reply.")
                else:
                    reply = generate_review_reply(
                        profile=selected_biz,
                        reviewer_name=rev_name,
                        rating=rev_rating,
                        review_text=rev_body,
                        provider=provider,
                    )
                    st.caption(f"Tone Strategy: {reply.tone_strategy}")
                    st.code(reply.reply_text, language="text")
                    st.info(f"**Internal Team Action:** {reply.internal_team_action}")

        # 4. Zero-Agency Paid Local Ads Blueprint
        with st.expander(
            "4. 🎯 Zero-Agency Meta & Google Ads Blueprint (Replaces $1,000-$2,500/mo Ads Agencies)",
            expanded=False,
        ):
            ad_bp = generate_local_ad_blueprint(selected_biz)
            st.success(ad_bp.monthly_budget_plan)
            ad1, ad2 = st.columns(2)
            with ad1:
                st.markdown("#### 📱 Meta (Instagram / Facebook) Local Ad")
                for k, v in ad_bp.meta_ad_setup.items():
                    st.markdown(f"**{k}:** {v}")
            with ad2:
                st.markdown("#### 🔍 Google Local Search Ad")
                for k, v in ad_bp.google_search_ad_setup.items():
                    st.markdown(f"**{k}:** {v}")
            st.markdown("#### 🛡️ Stop-Loss Budget Guardrails (Never Waste Ad Spend)")
            for rule in ad_bp.stop_loss_guardrails:
                st.markdown(f"- {rule}")

    # TAB 6: $0 Toolkit & Owner Academy (Empower Small Owners for Free)
    with tabs[5]:
        diy = (
            active_run.diy_toolkit
            if active_run and active_run.diy_toolkit
            else generate_demo_diy_toolkit(selected_biz)
        )
        st.subheader(f"🌱 $0 Marketing Stack & Owner Academy — {selected_biz.name}")
        st.success(f"**Estimated Savings:** {diy.estimated_monthly_savings}")
        st.write(diy.empowerment_summary)

        st.markdown("### 💸 Replace Paid Agencies & Subscriptions With $0 Tools")
        stack_df = pd.DataFrame([t.model_dump() for t in diy.zero_cost_stack])
        stack_df.columns = [
            "Category",
            "Replaces Paid Tool",
            "Typical Cost",
            "100% Free Alternative",
            "How to Use for Your Venue",
        ]
        st.dataframe(stack_df, width="stretch", hide_index=True)

        st.divider()
        st.markdown("### 🛠️ Built-In Free Owner Tools (No External Paid Apps Needed)")
        tool_col1, tool_col2 = st.columns(2)

        with tool_col1:
            with st.container(border=True):
                st.markdown("#### 1. Free Offer Profit & Margin Calculator")
                st.caption("Test any discount or bundle before launching so you never lose money.")
                mc1, mc2 = st.columns(2)
                base_p = mc1.number_input(
                    f"Menu / Room Price ({selected_biz.currency})",
                    min_value=1.0,
                    value=float(selected_biz.average_check),
                    step=2.0,
                    key=f"mc_base_{selected_biz.id}",
                )
                unit_c = mc2.number_input(
                    f"Direct Cost ({selected_biz.currency})",
                    min_value=0.0,
                    value=round(float(selected_biz.average_check) * 0.32, 2),
                    step=1.0,
                    key=f"mc_cost_{selected_biz.id}",
                )
                mc3, mc4 = st.columns(2)
                disc_pct = mc3.slider(
                    "Compare Flat Discount (%)",
                    min_value=5,
                    max_value=50,
                    value=20,
                    key=f"mc_disc_{selected_biz.id}",
                )
                bonus_c = mc4.number_input(
                    f"Free Bonus Item Cost ({selected_biz.currency})",
                    min_value=0.0,
                    value=round(float(selected_biz.average_check) * 0.08, 2),
                    step=0.5,
                    key=f"mc_bonus_{selected_biz.id}",
                )
                extra_u = st.slider(
                    "Target Extra Slow-Day Orders / Week",
                    min_value=5,
                    max_value=80,
                    value=15,
                    key=f"mc_extra_{selected_biz.id}",
                )
                res_m = calculate_promo_margin(
                    base_price=base_p,
                    food_or_unit_cost=unit_c,
                    discount_pct=float(disc_pct),
                    free_bonus_cost=bonus_c,
                    expected_extra_units=extra_u,
                )
                k1, k2, k3 = st.columns(3)
                k1.metric("Normal Profit", f"{selected_biz.currency}{res_m['normal_profit']}", f"{res_m['normal_margin_pct']}%")
                k2.metric(f"{disc_pct}% Discount Profit", f"{selected_biz.currency}{res_m['discount_profit']}", f"{res_m['discount_margin_pct']}%")
                k3.metric("Value Bundle Profit", f"{selected_biz.currency}{res_m['bundle_profit']}", f"{res_m['bundle_margin_pct']}%")
                st.info(
                    f"**Advice:** {res_m['recommendation']} "
                    f"(Est. monthly bundle profit lift: **{selected_biz.currency}{res_m['monthly_bundle_profit_lift']:,.2f}**)"
                )

        with tool_col2:
            with st.container(border=True):
                st.markdown("#### 2. Free WhatsApp (+91) + 0% UPI Link & Counter Standee Builder")
                st.caption("Create a 1-tap WhatsApp VIP link, a 0%-fee UPI payment link, & a print-ready A5 standee for ₹0.")
                wa_phone = st.text_input(
                    "WhatsApp Business Number (10-digit Indian mobile or +91)",
                    value=selected_biz.whatsapp_number,
                    placeholder="e.g. 9848012345 or +919848012345",
                    key=f"wa_num_{selected_biz.id}",
                )
                first_slow = selected_biz.slow_days[0] if selected_biz.slow_days else "Tuesday"
                wa_msg = st.text_input(
                    "Pre-filled Guest Message",
                    value=f"Namaste {selected_biz.name}! Please add me to your Locals VIP Club for {first_slow} perks.",
                    key=f"wa_msg_{selected_biz.id}",
                )
                wa_url = build_whatsapp_link(wa_phone, wa_msg)
                st.markdown("**Free WhatsApp Click-to-Chat Link:**")
                st.code(wa_url, language="text")

                upi_vpa = st.text_input(
                    "Your UPI ID (GPay / PhonePe / Paytm — 0% MDR Fee)",
                    value=selected_biz.upi_id,
                    placeholder="e.g. spiceroute@okaxis",
                    key=f"upi_vpa_{selected_biz.id}",
                )
                if upi_vpa.strip():
                    upi_url = build_upi_payment_link(
                        upi_id=upi_vpa,
                        payee_name=selected_biz.name,
                        note=f"Direct Order - {selected_biz.name}",
                    )
                    st.markdown("**Free 0%-Fee UPI Direct-Pay Link:**")
                    st.code(upi_url, language="text")

                tent_headline = st.text_input(
                    "Counter Standee Headline",
                    value=f"Join Our Locals VIP Club — Unlock {first_slow} Perks!",
                    key=f"tent_hl_{selected_biz.id}",
                )
                tent_offer = st.text_input(
                    "Offer Details",
                    value=f"Enjoy a complimentary signature upgrade with {selected_biz.signature_items[0] if selected_biz.signature_items else 'your order'} every {' & '.join(selected_biz.slow_days)}.",
                    key=f"tent_off_{selected_biz.id}",
                )
                tent_code = st.text_input("Promo Code", value="LOCALS", key=f"tent_code_{selected_biz.id}")
                tent_html = generate_printable_table_tent_html(
                    business_name=selected_biz.name,
                    location=selected_biz.location,
                    headline=tent_headline,
                    offer_details=tent_offer,
                    promo_code=tent_code,
                    cta_label="Join Free on WhatsApp:",
                    action_url=wa_url,
                    upi_id=upi_vpa,
                )
                st.download_button(
                    "🖨️ Download Free Printable A5 Counter Standee (.html -> Ctrl+P to Print/PDF)",
                    data=tent_html.encode("utf-8"),
                    file_name=f"{selected_biz.name.lower().replace(' ', '_')}_standee.html",
                    mime="text/html",
                    width="stretch",
                )

        st.divider()
        st.markdown("### 🎓 Owner Growth Academy (Learn & Own Your Marketing Forever)")
        st.caption("Short 5-minute plain-English lessons tailored to your venue—check them off as you build your skills!")
        completed_count = 0
        for idx, lesson in enumerate(diy.micro_lessons):
            chk_key = f"lesson_done_{selected_biz.id}_{idx}"
            with st.expander(
                f"Lesson {idx + 1}: {lesson.title}  •  {lesson.skill_area} ({lesson.duration_minutes} min)",
                expanded=(idx == 0),
            ):
                st.markdown(f"**Why It Matters:** {lesson.why_it_matters}")
                st.markdown("**Step-by-Step:**")
                for s_idx, step in enumerate(lesson.step_by_step, start=1):
                    st.markdown(f"{s_idx}. {step}")
                st.success(f"**Today's 5-Minute Practice:** {lesson.practice_exercise}")
                if st.checkbox("I mastered & applied this skill", key=chk_key):
                    completed_count += 1
        st.progress(
            completed_count / max(1, len(diy.micro_lessons)),
            text=f"Owner Skill Progress: {completed_count} / {len(diy.micro_lessons)} skills completed",
        )

    # TAB 7: Weekly Autopilot & Run History
    with tabs[6]:
        st.subheader("🤖 Automated Weekly Autopilot")
        st.write(
            "Configure your automated weekly cadence. When the FastAPI backend is running (or via cron/Task Scheduler), "
            "the Autopilot automatically generates a fresh weekly playbook, 7-day promo calendar CSV, and retention blasts."
        )

        a1, a2 = st.columns([1.4, 1])
        with a1:
            with st.form(f"autopilot_cfg_{selected_biz.id}"):
                enabled = st.toggle("Enable Weekly Autopilot", value=selected_biz.autopilot_enabled)
                sc1, sc2 = st.columns(2)
                day_val = sc1.selectbox(
                    "Run Every Week On",
                    SHORT_DAYS,
                    index=SHORT_DAYS.index(selected_biz.autopilot_day)
                    if selected_biz.autopilot_day in SHORT_DAYS
                    else 0,
                )
                hour_val = sc2.number_input(
                    "Hour of Day (24h)",
                    min_value=0,
                    max_value=23,
                    value=int(selected_biz.autopilot_hour),
                )
                if st.form_submit_button("Save Autopilot Schedule"):
                    db.update_autopilot(
                        selected_biz.id,
                        AutopilotConfigUpdate(
                            autopilot_enabled=enabled,
                            autopilot_day=day_val,
                            autopilot_hour=int(hour_val),
                        ),
                    )
                    st.success("Autopilot schedule updated!")
                    st.rerun()

        with a2:
            st.markdown("#### Run Weekly Autopilot Now")
            st.caption("Generates a fresh 7-day action pack and exports Markdown, CSV, and JSON into `outputs/`.")
            if st.button("⚡ Trigger Weekly Autopilot Pack", type="primary", width="stretch"):
                with st.spinner("Running automated weekly autopilot..."):
                    auto_res = run_weekly_autopilot(
                        business_id=selected_biz.id,
                        provider=provider,
                        db=db,
                        calendar_days=7,
                    )
                    st.session_state[run_state_key] = auto_res
                st.success(f"Autopilot Run #{auto_res.run_id} completed and exported!")
                if settings.is_browser():
                    st.download_button(
                        "⬇️ Download This Week's Pack (.zip)",
                        data=build_delivery_zip_bytes(selected_biz, auto_res),
                        file_name=f"{selected_biz.name.lower().replace(' ', '_')}_weekly_pack.zip",
                        mime="application/zip",
                        width="stretch",
                    )
                else:
                    for fp in auto_res.exported_files:
                        st.code(fp, language="text")

            if settings.is_browser():
                st.caption(
                    "Browser mode: there is no always-on server, so a scheduled week's pack is "
                    "generated automatically the next time you open this app after the scheduled time."
                )
            else:
                st.caption("CLI / Cron Command:")
                st.code(f"nurture autopilot --business-id {selected_biz.id}", language="bash")

        st.divider()
        st.subheader("📚 Saved Run History")
        runs = db.list_runs(business_id=selected_biz.id, limit=15)
        if not runs:
            st.caption("No saved runs yet for this business.")
        else:
            for item in runs:
                rc1, rc2, rc3, rc4 = st.columns([1, 1.5, 2.5, 1.2])
                rc1.markdown(f"**Run #{item['run_id']}**")
                rc2.markdown(f"`{item['run_type']}`")
                rc3.caption(f"{item['created_at']} UTC • {item['provider_used']}")
                if rc4.button("Load Run", key=f"load_run_{item['run_id']}"):
                    loaded = db.get_run(item["run_id"])
                    if loaded:
                        st.session_state[run_state_key] = loaded
                        st.success(f"Loaded Run #{item['run_id']} into the dashboard tabs!")
                        st.rerun()


if __name__ == "__main__":
    main()
