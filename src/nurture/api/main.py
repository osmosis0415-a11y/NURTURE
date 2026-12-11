from __future__ import annotations

from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI, HTTPException, Query
from fastapi.responses import HTMLResponse, PlainTextResponse, Response
from pydantic import BaseModel, Field

from nurture import __app_name__, __edition__, __version__
from nurture.agents.pipeline import MarketingStrategistPipeline
from nurture.automation.autopilot import (
    export_strategy_pack,
    render_markdown_playbook,
    run_weekly_autopilot,
)
from nurture.automation.deliver import build_delivery_zip_bytes
from nurture.automation.scheduler import AutopilotScheduler
from nurture.config import settings
from nurture.database import Database
from nurture.llm.client import LLMClient
from nurture.models import (
    AutopilotConfigUpdate,
    BusinessProfile,
    BusinessProfileCreate,
    RunStrategyRequest,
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


class UPILinkRequest(BaseModel):
    upi_id: str
    payee_name: str
    amount_inr: float | None = Field(default=None, gt=0)
    note: str = "Direct Order"


class MarginCalcRequest(BaseModel):
    base_price: float = Field(..., gt=0)
    food_or_unit_cost: float = Field(..., ge=0)
    discount_pct: float = Field(default=20.0, ge=0, le=90)
    free_bonus_cost: float = Field(default=3.0, ge=0)
    expected_extra_units: int = Field(default=15, ge=1)


class WhatsAppLinkRequest(BaseModel):
    phone_number: str = ""
    prefilled_message: str


class TableTentRequest(BaseModel):
    business_name: str
    location: str
    headline: str
    offer_details: str
    promo_code: str = "MIDWEEK"
    cta_label: str = "Join our Locals VIP Club:"
    action_url: str = "https://wa.me/"
    accent_color: str = "#92400e"


class CommissionEscapeRequest(BaseModel):
    monthly_third_party_revenue: float = Field(..., gt=0)
    commission_pct: float = Field(default=28.0, ge=1, le=50)
    conversion_target_pct: float = Field(default=35.0, ge=5, le=100)
    direct_incentive_cost_pct: float = Field(default=5.0, ge=0, le=30)


class ReviewReplyRequest(BaseModel):
    reviewer_name: str = ""
    rating: int = Field(..., ge=1, le=5)
    review_text: str = Field(..., min_length=3)
    provider: str | None = None


def create_app(
    db_path: Path | None = None,
    outputs_dir: Path | None = None,
    enable_scheduler: bool | None = None,
) -> FastAPI:
    db = Database(db_path=db_path)
    pipeline = MarketingStrategistPipeline(db=db)
    scheduler = AutopilotScheduler(db=db)
    use_scheduler = settings.enable_scheduler if enable_scheduler is None else enable_scheduler

    @asynccontextmanager
    async def lifespan(_app: FastAPI):
        if use_scheduler:
            scheduler.start()
        yield
        if use_scheduler:
            scheduler.shutdown()

    app = FastAPI(
        title=f"{__app_name__} — Free F&B & Hospitality Marketing Strategist API",
        description=(
            "100% Free & Open-Source multi-agent AI marketing strategist, high-cost expense replacer, "
            "company delivery pack generator, and weekly autopilot for independent F&B and hospitality businesses."
        ),
        version=__version__,
        lifespan=lifespan,
    )

    @app.get("/health")
    def health() -> dict:
        llm = LLMClient()
        return {
            "app": __app_name__,
            "edition": __edition__,
            "version": __version__,
            "status": "ok",
            "configured_provider": llm.effective_provider(),
            "businesses_count": len(db.list_businesses()),
            "scheduled_jobs": len(scheduler.list_scheduled_jobs()),
        }

    @app.get("/api/businesses", response_model=list[BusinessProfile])
    def list_businesses() -> list[BusinessProfile]:
        return db.list_businesses()

    @app.post("/api/businesses", response_model=BusinessProfile, status_code=201)
    def create_business(payload: BusinessProfileCreate) -> BusinessProfile:
        biz = db.create_business(payload)
        scheduler.sync_jobs()
        return biz

    @app.get("/api/businesses/{business_id}", response_model=BusinessProfile)
    def get_business(business_id: int) -> BusinessProfile:
        biz = db.get_business(business_id)
        if not biz:
            raise HTTPException(status_code=404, detail="Business not found")
        return biz

    @app.put("/api/businesses/{business_id}", response_model=BusinessProfile)
    def update_business(business_id: int, payload: BusinessProfileCreate) -> BusinessProfile:
        updated = db.update_business(business_id, payload)
        if not updated:
            raise HTTPException(status_code=404, detail="Business not found")
        scheduler.sync_jobs()
        return updated

    @app.patch("/api/businesses/{business_id}/autopilot", response_model=BusinessProfile)
    def update_autopilot(business_id: int, payload: AutopilotConfigUpdate) -> BusinessProfile:
        updated = db.update_autopilot(business_id, payload)
        if not updated:
            raise HTTPException(status_code=404, detail="Business not found")
        scheduler.sync_jobs()
        return updated

    @app.delete("/api/businesses/{business_id}")
    def delete_business(business_id: int) -> dict:
        deleted = db.delete_business(business_id)
        if not deleted:
            raise HTTPException(status_code=404, detail="Business not found")
        scheduler.sync_jobs()
        return {"deleted": True, "business_id": business_id}

    @app.post("/api/businesses/{business_id}/strategy", response_model=StrategyRunResult)
    def run_strategy(business_id: int, req: RunStrategyRequest | None = None) -> StrategyRunResult:
        req = req or RunStrategyRequest()
        biz = db.get_business(business_id)
        if not biz:
            raise HTTPException(status_code=404, detail="Business not found")

        result = pipeline.run_for_profile(
            profile=biz,
            provider=req.provider,
            calendar_days=req.calendar_days,
            run_type="full_strategy",
            persist=False,
        )
        if req.export_files:
            result.exported_files = export_strategy_pack(result, outputs_dir=outputs_dir)
        return db.save_run(result)

    @app.post("/api/businesses/{business_id}/autopilot/run", response_model=StrategyRunResult)
    def trigger_autopilot(
        business_id: int,
        provider: str | None = Query(default=None, pattern="^(demo|ollama|gemini|groq|openai)$"),
    ) -> StrategyRunResult:
        if not db.get_business(business_id):
            raise HTTPException(status_code=404, detail="Business not found")
        return run_weekly_autopilot(
            business_id=business_id,
            provider=provider,
            db=db,
            outputs_dir=outputs_dir,
            calendar_days=7,
        )

    @app.get("/api/runs")
    def list_runs(
        business_id: int | None = Query(default=None),
        limit: int = Query(default=20, ge=1, le=100),
    ) -> list[dict]:
        return db.list_runs(business_id=business_id, limit=limit)

    @app.get("/api/runs/{run_id}", response_model=StrategyRunResult)
    def get_run(run_id: int) -> StrategyRunResult:
        res = db.get_run(run_id)
        if not res:
            raise HTTPException(status_code=404, detail="Strategy run not found")
        return res

    @app.get("/api/runs/{run_id}/markdown", response_class=PlainTextResponse)
    def get_run_markdown(run_id: int) -> str:
        res = db.get_run(run_id)
        if not res:
            raise HTTPException(status_code=404, detail="Strategy run not found")
        return render_markdown_playbook(res)

    @app.get("/api/runs/{run_id}/delivery-pack.zip")
    def get_run_delivery_pack(run_id: int) -> Response:
        res = db.get_run(run_id)
        if not res:
            raise HTTPException(status_code=404, detail="Strategy run not found")
        biz = db.get_business(res.business_id)
        if not biz:
            raise HTTPException(status_code=404, detail="Business not found")
        zip_bytes = build_delivery_zip_bytes(biz, res)
        safe_name = biz.name.lower().replace(" ", "_")
        return Response(
            content=zip_bytes,
            media_type="application/zip",
            headers={
                "Content-Disposition": f'attachment; filename="{safe_name}_nurture_delivery_pack.zip"'
            },
        )

    @app.get("/api/scheduler/jobs")
    def list_scheduler_jobs() -> list[dict]:
        return scheduler.list_scheduled_jobs()

    @app.post("/api/tools/margin-calculator")
    def margin_calculator(req: MarginCalcRequest) -> dict:
        return calculate_promo_margin(
            base_price=req.base_price,
            food_or_unit_cost=req.food_or_unit_cost,
            discount_pct=req.discount_pct,
            free_bonus_cost=req.free_bonus_cost,
            expected_extra_units=req.expected_extra_units,
        )

    @app.post("/api/tools/whatsapp-link")
    def whatsapp_link(req: WhatsAppLinkRequest) -> dict:
        return {"url": build_whatsapp_link(req.phone_number, req.prefilled_message)}

    @app.post("/api/tools/upi-link")
    def upi_link(req: UPILinkRequest) -> dict:
        return {
            "url": build_upi_payment_link(
                upi_id=req.upi_id,
                payee_name=req.payee_name,
                amount_inr=req.amount_inr,
                note=req.note,
            )
        }

    @app.post("/api/tools/table-tent", response_class=HTMLResponse)
    def table_tent(req: TableTentRequest) -> str:
        return generate_printable_table_tent_html(
            business_name=req.business_name,
            location=req.location,
            headline=req.headline,
            offer_details=req.offer_details,
            promo_code=req.promo_code,
            cta_label=req.cta_label,
            action_url=req.action_url,
            accent_color=req.accent_color,
        )

    @app.post("/api/tools/commission-escape")
    def commission_escape(req: CommissionEscapeRequest) -> dict:
        return calculate_commission_savings(
            monthly_third_party_revenue=req.monthly_third_party_revenue,
            commission_pct=req.commission_pct,
            conversion_target_pct=req.conversion_target_pct,
            direct_incentive_cost_pct=req.direct_incentive_cost_pct,
        )

    @app.post("/api/tools/menu-engineering")
    def menu_engineering(items: list[MenuItemInput]) -> dict:
        return analyze_menu_engineering(items).model_dump()

    @app.post("/api/businesses/{business_id}/tools/review-reply")
    def review_reply(business_id: int, req: ReviewReplyRequest) -> dict:
        biz = db.get_business(business_id)
        if not biz:
            raise HTTPException(status_code=404, detail="Business not found")
        return generate_review_reply(
            profile=biz,
            reviewer_name=req.reviewer_name,
            rating=req.rating,
            review_text=req.review_text,
            provider=req.provider,
        ).model_dump()

    @app.get("/api/businesses/{business_id}/tools/local-ad-blueprint")
    def local_ad_blueprint(business_id: int) -> dict:
        biz = db.get_business(business_id)
        if not biz:
            raise HTTPException(status_code=404, detail="Business not found")
        return generate_local_ad_blueprint(biz).model_dump()

    @app.get("/api/businesses/{business_id}/tools/indian-festivals")
    def indian_festivals(business_id: int) -> list[dict]:
        biz = db.get_business(business_id)
        if not biz:
            raise HTTPException(status_code=404, detail="Business not found")
        return get_indian_festival_playbook(biz)

    return app


app = create_app()
