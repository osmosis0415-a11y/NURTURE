from __future__ import annotations

from datetime import datetime, timezone
from typing import Literal
from pydantic import BaseModel, Field


VenueType = Literal[
    "Family Restaurant / Casual Dining",
    "Cafe / Chai & Coffee House",
    "Cloud Kitchen / Tiffin & Delivery",
    "Bakery / Mithai & Patisserie",
    "Pub / Microbrewery / Lounge",
    "Boutique Hotel / Homestay / Resort",
    "QSR / Street-Food Kitchen",
    # Backwards-compatible aliases
    "Restaurant",
    "Cafe / Coffee Shop",
    "Bakery / Patisserie",
    "Bar / Brewery",
    "Boutique Hotel / B&B",
    "Fast Casual / Cloud Kitchen",
]

BrandVoice = Literal[
    "Warm Indian Hospitality (Athithi Devo Bhava)",
    "Friendly Hinglish & Youthful",
    "Upscale & Refined",
    "Artisanal & Craft-Focused",
    "Cozy & Heritage Boutique",
    # Backwards-compatible aliases
    "Warm & Neighborhood-Friendly",
    "Playful & Energetic",
    "Cozy & Boutique",
]

CopyLanguage = Literal[
    "Indian English",
    "Hinglish (English + Hindi Vibe)",
]

GoalType = Literal[
    "Fill Slow Midweek Days",
    "Shift Swiggy/Zomato/OTA Guests to Direct",
    "Increase Repeat Local Guests",
    "Raise Average Bill / Room ADR",
    "Festival, IPL & Seasonal Promotions",
    # Backwards-compatible aliases
    "Fill Slow Days",
    "Increase Repeat Guests",
    "Raise Average Check / ADR",
    "Grow Direct Bookings / Orders",
    "Launch Seasonal Menu / Offer",
]


class BusinessProfileCreate(BaseModel):
    name: str = Field(..., min_length=2, max_length=120)
    venue_type: VenueType = "Family Restaurant / Casual Dining"
    location: str = Field(..., min_length=2, max_length=160, description="Indian city & locality (e.g., Bengaluru - Indiranagar)")
    target_audience: str = Field(
        ...,
        min_length=3,
        max_length=300,
        description="Primary guests (e.g., IT professionals, families, college crowd, weekend travellers)",
    )
    signature_items: list[str] = Field(
        default_factory=list,
        description="High-margin signature dishes, drinks, mithai boxes, or room packages",
    )
    slow_days: list[str] = Field(
        default_factory=lambda: ["Tuesday", "Wednesday"],
        description="Slowest days or shifts of the week",
    )
    peak_days: list[str] = Field(
        default_factory=lambda: ["Friday", "Saturday", "Sunday"],
    )
    average_check: float = Field(default=650.0, gt=0, description="Average bill or room ADR in INR (₹)")
    currency: str = Field(default="₹", max_length=6)
    monthly_marketing_budget: float = Field(default=15000.0, ge=0)
    brand_voice: BrandVoice = "Warm Indian Hospitality (Athithi Devo Bhava)"
    copy_language: CopyLanguage = "Indian English"
    primary_goals: list[GoalType] = Field(
        default_factory=lambda: [
            "Fill Slow Midweek Days",
            "Shift Swiggy/Zomato/OTA Guests to Direct",
            "Increase Repeat Local Guests",
        ]
    )
    channels: list[str] = Field(
        default_factory=lambda: ["Instagram", "WhatsApp", "Google Maps / GBP", "YouTube Shorts"]
    )
    usp: str = Field(
        default="",
        max_length=300,
        description="Unique selling proposition or vibe",
    )
    upcoming_events: str = Field(
        default="IPL Match Nights, Weekend Family Feast, Upcoming Indian Festival Hampers",
        max_length=300,
        description="Upcoming Indian festivals (Diwali, Holi, Navratri, Eid), IPL nights, monsoon specials, or menu drops",
    )
    upi_id: str = Field(
        default="",
        max_length=120,
        description="Optional UPI ID (e.g., yourcafe@okaxis) for 0%-fee direct orders",
    )
    whatsapp_number: str = Field(
        default="",
        max_length=24,
        description="Optional WhatsApp Business number with +91",
    )
    autopilot_enabled: bool = True
    autopilot_day: str = Field(default="mon", description="Day of week: mon, tue, wed, thu, fri, sat, sun")
    autopilot_hour: int = Field(default=9, ge=0, le=23)


class BusinessProfile(BusinessProfileCreate):
    id: int
    created_at: str
    updated_at: str


class DiagnosticKPI(BaseModel):
    metric: str
    baseline_assumption: str
    target_30_day: str
    how_to_track: str


class BusinessDiagnostic(BaseModel):
    executive_summary: str
    positioning_statement: str
    strengths: list[str]
    growth_leaks: list[str]
    quick_wins_48h: list[str]
    budget_allocation: dict[str, int] = Field(
        description="Percentage allocation across channels (sums to 100)"
    )
    kpi_targets: list[DiagnosticKPI]


class WeeklyPlan(BaseModel):
    week_number: int = Field(..., ge=1, le=4)
    theme: str
    primary_objective: str
    signature_promo: str
    slow_day_tactic: str
    upsell_or_bundle: str
    owner_checklist: list[str]


class ThirtyDayStrategy(BaseModel):
    north_star_goal: str
    core_campaign_hook: str
    slow_day_recovery_playbook: list[str]
    weekly_roadmap: list[WeeklyPlan]
    estimated_monthly_impact: str


class CalendarPost(BaseModel):
    day_offset: int = Field(..., ge=1, le=30)
    week_number: int = Field(..., ge=1, le=4)
    day_of_week: str
    platform: str
    format: str
    content_pillar: str
    hook: str
    caption: str
    visual_direction: str
    cta: str
    hashtags: list[str]
    best_post_time: str
    promo_tie_in: str = ""


class PromoCalendar(BaseModel):
    cadence_summary: str
    content_pillars: list[str]
    seasonal_tie_ins: list[str]
    posts: list[CalendarPost]


class RetentionCampaign(BaseModel):
    name: str
    channel: Literal["WhatsApp", "SMS", "Email"]
    trigger_type: str
    target_segment: str
    send_timing: str
    subject_or_preview: str
    message_body: str
    offer_mechanic: str
    expected_redemption_rate: str
    estimated_revenue_lift: str


class RetentionSuite(BaseModel):
    retention_philosophy: str
    list_building_tactics: list[str]
    campaigns: list[RetentionCampaign]


class FreeToolReplacement(BaseModel):
    category: str
    paid_tool_replaced: str
    typical_monthly_cost: str
    free_alternative: str
    how_to_use_for_venue: str


class OwnerMicroLesson(BaseModel):
    title: str
    skill_area: str
    duration_minutes: int
    why_it_matters: str
    step_by_step: list[str]
    practice_exercise: str


class DIYGrowthToolkit(BaseModel):
    empowerment_summary: str
    estimated_monthly_savings: str
    zero_cost_stack: list[FreeToolReplacement]
    micro_lessons: list[OwnerMicroLesson]


class StrategyRunResult(BaseModel):
    run_id: int | None = None
    business_id: int
    business_name: str
    run_type: Literal["full_strategy", "weekly_autopilot"] = "full_strategy"
    provider_used: str
    created_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat(timespec="seconds"))
    diagnostic: BusinessDiagnostic
    strategy: ThirtyDayStrategy
    calendar: PromoCalendar
    retention: RetentionSuite
    diy_toolkit: DIYGrowthToolkit | None = None
    exported_files: list[str] = Field(default_factory=list)


class RunStrategyRequest(BaseModel):
    provider: Literal["demo", "ollama", "gemini", "groq", "openai"] | None = None
    calendar_days: int = Field(default=14, ge=7, le=30)
    export_files: bool = True


class AutopilotConfigUpdate(BaseModel):
    autopilot_enabled: bool
    autopilot_day: Literal["mon", "tue", "wed", "thu", "fri", "sat", "sun"] = "mon"
    autopilot_hour: int = Field(default=9, ge=0, le=23)
