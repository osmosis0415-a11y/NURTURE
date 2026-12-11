from __future__ import annotations

import io
import zipfile
from pathlib import Path

from fastapi.testclient import TestClient

from nurture import __app_name__, __version__
from nurture.agents.pipeline import MarketingStrategistPipeline
from nurture.api.main import create_app
from nurture.automation.autopilot import run_all_enabled_autopilots, run_weekly_autopilot
from nurture.automation.deliver import (
    build_delivery_zip_bytes,
    export_company_delivery_pack,
)
from nurture.database import Database
from nurture.models import BusinessProfileCreate


def test_package_metadata_and_seeding(tmp_path: Path) -> None:
    assert __app_name__ == "NURTURE"
    assert __version__ == "1.0.0"

    db = Database(db_path=tmp_path / "nurture.db")
    businesses = db.list_businesses()
    assert len(businesses) == 3
    names = {b.name for b in businesses}
    assert "Ember & Olive Bistro" in names
    assert "The Harborlight Inn" in names
    assert "Roast & Crumb Bakery Cafe" in names


def test_five_agent_pipeline_and_delivery_pack(tmp_path: Path) -> None:
    db = Database(db_path=tmp_path / "nurture.db")
    pipeline = MarketingStrategistPipeline(db=db)
    biz = db.list_businesses()[0]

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
    assert len(result.diy_toolkit.zero_cost_stack) >= 6
    assert len(result.diy_toolkit.micro_lessons) >= 4

    # Verify in-memory delivery zip archive
    zip_bytes = build_delivery_zip_bytes(biz, result)
    with zipfile.ZipFile(io.BytesIO(zip_bytes), "r") as zf:
        archived = zf.namelist()
        assert len(archived) == 7
        assert any(name.endswith("00_START_HERE_OWNER_GUIDE.md") for name in archived)
        assert any(name.endswith("01_Marketing_Playbook.md") for name in archived)
        assert any(name.endswith("02_Social_Promo_Calendar.csv") for name in archived)
        assert any(name.endswith("03_Printable_VIP_Table_Tent.html") for name in archived)
        assert any(name.endswith("04_Printable_Direct_Order_Slips.html") for name in archived)
        assert any(name.endswith("05_Local_Ads_Blueprint.md") for name in archived)
        assert any(name.endswith("06_Full_Data_Export.json") for name in archived)

    # Verify disk delivery pack export
    zip_path, files = export_company_delivery_pack(biz, result, outputs_dir=tmp_path / "out")
    assert zip_path.exists()
    assert len(files) == 7


def test_weekly_autopilot_exports_files(tmp_path: Path) -> None:
    db = Database(db_path=tmp_path / "nurture.db")
    out_dir = tmp_path / "outputs"
    biz = db.list_businesses()[1]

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


def test_fastapi_end_to_end_including_delivery_zip(tmp_path: Path) -> None:
    app = create_app(
        db_path=tmp_path / "api.db",
        outputs_dir=tmp_path / "api_outputs",
        enable_scheduler=False,
    )
    with TestClient(app) as client:
        health = client.get("/health")
        assert health.status_code == 200
        assert health.json()["app"] == "NURTURE"
        assert health.json()["version"] == "1.0.0"

        create_payload = BusinessProfileCreate(
            name="Saffron & Salt Kitchen",
            venue_type="Restaurant",
            location="Chicago, IL - West Loop",
            target_audience="After-work diners and weekend brunch groups",
            signature_items=["Charred Lamb Flatbread", "Spiced Mango Spritz"],
            slow_days=["Monday", "Tuesday"],
            peak_days=["Friday", "Saturday"],
            average_check=48.0,
            currency="$",
            monthly_marketing_budget=900.0,
            usp="Open-hearth coastal dining with craft mocktails",
            upcoming_events="Spring Tasting Menu Launch",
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
        assert zip_resp.headers["content-type"] == "application/zip"
        with zipfile.ZipFile(io.BytesIO(zip_resp.content), "r") as zf:
            assert len(zf.namelist()) == 7

        comm_resp = client.post(
            "/api/tools/commission-escape",
            json={"monthly_third_party_revenue": 20000.0, "commission_pct": 28.0},
        )
        assert comm_resp.status_code == 200
        assert comm_resp.json()["annual_fee_lost"] == 67200.0

        menu_resp = client.post(
            "/api/tools/menu-engineering",
            json=[
                {"name": "Star Dish", "price": 40.0, "unit_cost": 10.0, "weekly_units_sold": 50},
                {"name": "Puzzle Dish", "price": 38.0, "unit_cost": 8.0, "weekly_units_sold": 10},
                {"name": "Plowhorse Dish", "price": 20.0, "unit_cost": 12.0, "weekly_units_sold": 70},
                {"name": "Dog Dish", "price": 18.0, "unit_cost": 11.0, "weekly_units_sold": 8},
            ],
        )
        assert menu_resp.status_code == 200
        cats = {item["name"]: item["category"] for item in menu_resp.json()["items"]}
        assert cats == {
            "Star Dish": "Star",
            "Puzzle Dish": "Puzzle",
            "Plowhorse Dish": "Plowhorse",
            "Dog Dish": "Dog",
        }

        rev_resp = client.post(
            f"/api/businesses/{biz_id}/tools/review-reply",
            json={"reviewer_name": "Maya", "rating": 2, "review_text": "Slow Friday service.", "provider": "demo"},
        )
        assert rev_resp.status_code == 200
        assert "Saffron & Salt Kitchen" in rev_resp.json()["reply_text"]

        ad_resp = client.get(f"/api/businesses/{biz_id}/tools/local-ad-blueprint")
        assert ad_resp.status_code == 200
        assert len(ad_resp.json()["stop_loss_guardrails"]) == 4
