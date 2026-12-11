from __future__ import annotations

import io
import zipfile
from pathlib import Path

from fastapi.testclient import TestClient

from nurture import __app_name__, __edition__, __version__
from nurture.agents.pipeline import MarketingStrategistPipeline
from nurture.api.main import create_app
from nurture.automation.autopilot import run_all_enabled_autopilots, run_weekly_autopilot
from nurture.automation.deliver import (
    build_delivery_zip_bytes,
    export_company_delivery_pack,
)
from nurture.database import Database
from nurture.llm.demo_engine import format_indian_currency
from nurture.models import BusinessProfileCreate


def test_package_metadata_and_indian_seeding(tmp_path: Path) -> None:
    assert __app_name__ == "NURTURE"
    assert __edition__ == "India Community Edition"
    assert __version__ == "1.4.0"
    assert format_indian_currency(125000, "₹") == "₹1,25,000"

    db = Database(db_path=tmp_path / "nurture.db")
    businesses = db.list_businesses()
    assert len(businesses) == 3
    names = {b.name for b in businesses}
    assert "Spice Route Kitchen" in names
    assert "Filter & Crumb Cafe" in names
    assert "The Banyan Courtyard Homestay" in names
    assert all(b.currency == "₹" for b in businesses)


def test_five_agent_pipeline_and_delivery_pack(tmp_path: Path) -> None:
    db = Database(db_path=tmp_path / "nurture.db")
    pipeline = MarketingStrategistPipeline(db=db)
    biz = db.list_businesses()[1]  # Filter & Crumb Cafe (Hinglish mode)

    result = pipeline.run_for_business_id(
        business_id=biz.id,
        provider="demo",
        calendar_days=14,
    )

    assert result.run_id is not None
    assert sum(result.diagnostic.budget_allocation.values()) == 100
    assert len(result.strategy.weekly_roadmap) == 4
    assert len(result.calendar.posts) >= 8
    assert len(result.retention.campaigns) == 5
    assert result.diy_toolkit is not None
    assert "₹" in result.diy_toolkit.estimated_monthly_savings
    assert len(result.diy_toolkit.zero_cost_stack) >= 6
    assert len(result.diy_toolkit.micro_lessons) >= 4

    zip_bytes = build_delivery_zip_bytes(biz, result)
    with zipfile.ZipFile(io.BytesIO(zip_bytes), "r") as zf:
        archived = zf.namelist()
        assert len(archived) == 7
        standee_name = [n for n in archived if n.endswith("03_Printable_VIP_Table_Tent.html")][0]
        assert "filterandcrumb@okhdfcbank" in zf.read(standee_name).decode("utf-8")

    zip_path, files = export_company_delivery_pack(biz, result, outputs_dir=tmp_path / "out")
    assert zip_path.exists()
    assert len(files) == 7


def test_weekly_autopilot_exports_files(tmp_path: Path) -> None:
    db = Database(db_path=tmp_path / "nurture.db")
    out_dir = tmp_path / "outputs"
    biz = db.list_businesses()[0]

    res = run_weekly_autopilot(
        business_id=biz.id,
        provider="demo",
        db=db,
        outputs_dir=out_dir,
        calendar_days=7,
    )
    assert res.run_type == "weekly_autopilot"
    assert len(res.exported_files) == 3

    all_runs = run_all_enabled_autopilots(provider="demo", db=db, outputs_dir=out_dir)
    assert len(all_runs) == 3


def test_fastapi_india_endpoints_end_to_end(tmp_path: Path) -> None:
    app = create_app(
        db_path=tmp_path / "api.db",
        outputs_dir=tmp_path / "api_outputs",
        enable_scheduler=False,
    )
    with TestClient(app) as client:
        health = client.get("/health")
        assert health.status_code == 200
        assert health.json()["app"] == "NURTURE"
        assert health.json()["version"] == "1.4.0"

        create_payload = BusinessProfileCreate(
            name="Chai & Chaat Junction",
            venue_type="Cafe / Chai & Coffee House",
            location="Pune - Koregaon Park",
            target_audience="College crowd, IT professionals, and evening family visitors",
            signature_items=["Kulhad Adrak Chai", "Crispy Palak Patta Chaat"],
            slow_days=["Tuesday", "Wednesday"],
            peak_days=["Friday", "Saturday", "Sunday"],
            average_check=320.0,
            currency="₹",
            monthly_marketing_budget=12000.0,
            copy_language="Hinglish (English + Hindi Vibe)",
            upi_id="chaichaat@okicici",
            whatsapp_number="9822011223",
        )
        created = client.post("/api/businesses", json=create_payload.model_dump())
        assert created.status_code == 201
        biz_id = created.json()["id"]

        run_resp = client.post(
            f"/api/businesses/{biz_id}/strategy",
            json={"provider": "demo", "calendar_days": 10, "export_files": True},
        )
        assert run_resp.status_code == 200
        run_id = run_resp.json()["run_id"]

        zip_resp = client.get(f"/api/runs/{run_id}/delivery-pack.zip")
        assert zip_resp.status_code == 200
        with zipfile.ZipFile(io.BytesIO(zip_resp.content), "r") as zf:
            assert len(zf.namelist()) == 7

        wa_resp = client.post(
            "/api/tools/whatsapp-link",
            json={"phone_number": "9822011223", "prefilled_message": "Namaste!"},
        )
        assert wa_resp.status_code == 200
        assert wa_resp.json()["url"].startswith("https://wa.me/919822011223?text=")

        upi_resp = client.post(
            "/api/tools/upi-link",
            json={"upi_id": "chaichaat@okicici", "payee_name": "Chai & Chaat Junction", "amount_inr": 320.0},
        )
        assert upi_resp.status_code == 200
        assert upi_resp.json()["url"].startswith("upi://pay?pa=chaichaat%40okicici")

        fest_resp = client.get(f"/api/businesses/{biz_id}/tools/indian-festivals")
        assert fest_resp.status_code == 200
        assert len(fest_resp.json()) >= 5

        comm_resp = client.post(
            "/api/tools/commission-escape",
            json={"monthly_third_party_revenue": 200000.0, "commission_pct": 28.0},
        )
        assert comm_resp.status_code == 200
        assert comm_resp.json()["annual_fee_lost"] == 672000.0


def test_browser_app_build_and_autopilot_slot(tmp_path: Path) -> None:
    """The GitHub Pages build embeds the real package and skips server-only modules."""
    import importlib.util
    from datetime import datetime

    root = Path(__file__).resolve().parent.parent
    spec = importlib.util.spec_from_file_location("build_browser_app", root / "scripts" / "build_browser_app.py")
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)

    files = mod.collect_files()
    assert "streamlit_app.py" in files
    assert "src/nurture/app/dashboard.py" in files
    assert not any(k.startswith("src/nurture/api/") for k in files)
    html = mod.build(pyodide_url=None)
    assert "</script>" not in html.split('<script type="module">', 1)[1].rsplit("</script>", 1)[0]
    assert "/mnt/nurture/nurture.db" in html

    from nurture.app.dashboard import _last_scheduled_slot

    now = datetime(2026, 12, 11, 17, 0)  # Friday
    assert _last_scheduled_slot("mon", 9, now) == datetime(2026, 12, 7, 9, 0)
    assert _last_scheduled_slot("fri", 9, now) == datetime(2026, 12, 11, 9, 0)
    assert _last_scheduled_slot("fri", 18, now) == datetime(2026, 12, 4, 18, 0)
