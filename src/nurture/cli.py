from __future__ import annotations

import argparse
import platform
import subprocess
import sys
from pathlib import Path

from nurture import __app_name__, __version__
from nurture.agents.pipeline import MarketingStrategistPipeline
from nurture.automation.autopilot import run_all_enabled_autopilots, run_weekly_autopilot
from nurture.automation.deliver import export_company_delivery_pack
from nurture.config import settings
from nurture.database import Database
from nurture.llm.client import LLMClient


def _cmd_dashboard(args: argparse.Namespace) -> int:
    dashboard_file = Path(__file__).resolve().parent / "app" / "dashboard.py"
    cmd = [
        sys.executable,
        "-m",
        "streamlit",
        "run",
        str(dashboard_file),
        "--server.port",
        str(args.port),
        "--server.address",
        args.host,
    ]
    if args.headless:
        cmd.extend(["--server.headless", "true"])
    print(f"[{__app_name__} v{__version__}] Launching dashboard at http://{args.host}:{args.port}")
    return subprocess.call(cmd)


def _cmd_api(args: argparse.Namespace) -> int:
    cmd = [
        sys.executable,
        "-m",
        "uvicorn",
        "nurture.api.main:app",
        "--host",
        args.host,
        "--port",
        str(args.port),
    ]
    if args.reload:
        cmd.append("--reload")
    print(f"[{__app_name__} v{__version__}] Launching API + Weekly Scheduler at http://{args.host}:{args.port}/docs")
    return subprocess.call(cmd)


def _cmd_autopilot(args: argparse.Namespace) -> int:
    db = Database()
    if args.business_id:
        res = run_weekly_autopilot(
            business_id=args.business_id,
            provider=args.provider,
            db=db,
            calendar_days=args.days,
        )
        print(f"[Nurture Autopilot] Completed run #{res.run_id} for {res.business_name} ({res.provider_used})")
        for fp in res.exported_files:
            print(f"  -> {fp}")
        return 0
    if args.all:
        runs = run_all_enabled_autopilots(provider=args.provider, db=db)
        print(f"[Nurture Autopilot] Completed {len(runs)} business run(s).")
        for res in runs:
            print(f"  - Run #{res.run_id}: {res.business_name} -> {res.exported_files[0]}")
        return 0
    print("Specify --business-id <ID> or --all")
    return 1


def _cmd_deliver(args: argparse.Namespace) -> int:
    db = Database()
    biz = db.get_business(args.business_id)
    if not biz:
        print(f"Business ID {args.business_id} not found. Available businesses:")
        for b in db.list_businesses():
            print(f"  [{b.id}] {b.name} ({b.venue_type} - {b.location})")
        return 1

    pipeline = MarketingStrategistPipeline(db=db)
    result = pipeline.run_for_profile(
        profile=biz,
        provider=args.provider,
        calendar_days=args.days,
        run_type="full_strategy",
        persist=True,
    )
    zip_path, files = export_company_delivery_pack(biz, result)
    print(f"[Nurture Delivery Pack] Ready for {biz.name} (Run #{result.run_id})")
    print(f"  ZIP Archive: {zip_path}")
    print(f"  Included Files ({len(files)}):")
    for fp in files:
        print(f"    - {Path(fp).name}")
    return 0


def _cmd_doctor(_args: argparse.Namespace) -> int:
    db = Database()
    llm = LLMClient()
    businesses = db.list_businesses()
    print(f"{__app_name__} v{__version__} — Environment Health Check")
    print(f"  Python:         {platform.python_version()} ({sys.executable})")
    print(f"  AI Engine:      {llm.effective_provider()}")
    print(f"  Database:       {db.db_path} ({len(businesses)} businesses)")
    print(f"  Outputs Dir:    {settings.resolved_outputs_dir()}")
    print(f"  Cloud Mode:     {settings.is_public_cloud()}")
    print("  Seeded/Saved Venues:")
    for b in businesses:
        print(f"    [{b.id}] {b.name} ({b.venue_type}, {b.location})")
    return 0


def main() -> None:
    parser = argparse.ArgumentParser(
        prog="nurture",
        description="Nurture — 100% Free Automated Marketing Strategist for Small F&B & Hospitality Businesses",
    )
    parser.add_argument("--version", action="version", version=f"{__app_name__} {__version__}")
    sub = parser.add_subparsers(dest="command", required=True)

    p_dash = sub.add_parser("dashboard", help="Launch the mobile & PC Streamlit dashboard")
    p_dash.add_argument("--host", default="127.0.0.1", help="Bind host (use 0.0.0.0 for LAN/mobile access)")
    p_dash.add_argument("--port", type=int, default=8501)
    p_dash.add_argument("--headless", action="store_true")
    p_dash.set_defaults(func=_cmd_dashboard)

    p_api = sub.add_parser("api", help="Launch the FastAPI REST API + Weekly Autopilot scheduler")
    p_api.add_argument("--host", default=settings.api_host)
    p_api.add_argument("--port", type=int, default=settings.api_port)
    p_api.add_argument("--reload", action="store_true")
    p_api.set_defaults(func=_cmd_api)

    p_auto = sub.add_parser("autopilot", help="Run the Weekly Autopilot workflow")
    p_auto.add_argument("--business-id", type=int)
    p_auto.add_argument("--all", action="store_true")
    p_auto.add_argument("--provider", choices=["demo", "ollama", "gemini", "groq", "openai"], default=None)
    p_auto.add_argument("--days", type=int, default=7)
    p_auto.set_defaults(func=_cmd_autopilot)

    p_deliv = sub.add_parser("deliver", help="Generate a complete, zipped Client Delivery Pack for a company")
    p_deliv.add_argument("--business-id", type=int, required=True)
    p_deliv.add_argument("--provider", choices=["demo", "ollama", "gemini", "groq", "openai"], default=None)
    p_deliv.add_argument("--days", type=int, default=14)
    p_deliv.set_defaults(func=_cmd_deliver)

    p_doc = sub.add_parser("doctor", help="Check installation, AI provider, and saved venues")
    p_doc.set_defaults(func=_cmd_doctor)

    args = parser.parse_args()
    raise SystemExit(args.func(args))


if __name__ == "__main__":
    main()
