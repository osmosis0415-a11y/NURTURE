from __future__ import annotations

import html
from typing import Literal

from pydantic import BaseModel, Field

from nurture.llm.client import LLMClient, LLMError
from nurture.models import BusinessProfile


# ---------------------------------------------------------------------------
# 1. Commission Escape Engine (Replaces 18-35% UberEats / Swiggy / OTA fees)
# ---------------------------------------------------------------------------


def calculate_commission_savings(
    monthly_third_party_revenue: float,
    commission_pct: float,
    conversion_target_pct: float = 35.0,
    direct_incentive_cost_pct: float = 5.0,
) -> dict[str, float | str]:
    """Quantify annual commission bleed and cash recovered via direct conversion."""
    monthly_fee_lost = monthly_third_party_revenue * (commission_pct / 100.0)
    annual_fee_lost = monthly_fee_lost * 12.0

    shifted_monthly_rev = monthly_third_party_revenue * (conversion_target_pct / 100.0)
    gross_monthly_saved = shifted_monthly_rev * (commission_pct / 100.0)
    direct_perk_cost = shifted_monthly_rev * (direct_incentive_cost_pct / 100.0)
    net_monthly_saved = max(0.0, gross_monthly_saved - direct_perk_cost)
    net_annual_saved = net_monthly_saved * 12.0

    return {
        "monthly_fee_lost": round(monthly_fee_lost, 2),
        "annual_fee_lost": round(annual_fee_lost, 2),
        "shifted_monthly_revenue": round(shifted_monthly_rev, 2),
        "net_monthly_saved": round(net_monthly_saved, 2),
        "net_annual_saved": round(net_annual_saved, 2),
        "summary": (
            f"Converting just {conversion_target_pct:.0f}% of third-party app/OTA orders to direct "
            f"channels saves net {net_monthly_saved:,.2f}/month ({net_annual_saved:,.2f}/year) even after "
            f"giving guests a generous direct-order perk."
        ),
    }


def generate_direct_conversion_slip_html(
    business_name: str,
    venue_type: str,
    direct_perk: str,
    direct_url_or_phone: str,
    promo_code: str = "DIRECTVIP",
) -> str:
    """
    Generate a printable 4-up sheet of Delivery-Bag Inserts (for F&B) or
    Checkout Bounce-Back Cards (for Boutique Hotels) to convert third-party guests to direct.
    """
    esc = html.escape
    is_hotel = venue_type == "Boutique Hotel / B&B"
    badge = "Book Direct & Save" if is_hotel else "Skip the Delivery App Fees"
    headline = (
        "Next Time, Book Directly With Us!"
        if is_hotel
        else "Loved Your Meal? Order Direct Next Time!"
    )
    sub = (
        "Third-party booking sites charge small independent inns up to 20% in fees. "
        "Book directly with us next stay for the best rate + your VIP perk:"
        if is_hotel
        else "Delivery apps take up to 30% from small local kitchens. "
        "Order directly with us next time and enjoy:"
    )

    single_card = f"""
    <div class="slip">
      <div class="tag">{esc(badge)}</div>
      <h2>{esc(business_name)}</h2>
      <h3>{esc(headline)}</h3>
      <p>{esc(sub)}</p>
      <div class="perk">{esc(direct_perk)}</div>
      <div class="meta">
        <span><strong>Code:</strong> {esc(promo_code)}</span>
        <span><strong>Direct:</strong> {esc(direct_url_or_phone)}</span>
      </div>
    </div>
    """

    return f"""<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>{esc(business_name)} — Direct Conversion Slips (4-Up Print Sheet)</title>
  <style>
    @page {{ size: A4 portrait; margin: 10mm; }}
    * {{ box-sizing: border-box; }}
    body {{
      font-family: 'Segoe UI', system-ui, sans-serif;
      background: #f5f5f4;
      margin: 0;
      padding: 16px;
      color: #1c1917;
    }}
    .grid {{
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 12mm;
      max-width: 190mm;
      margin: 0 auto;
    }}
    .slip {{
      background: #fffdf9;
      border: 2px dashed #92400e;
      border-radius: 12px;
      padding: 16px;
      text-align: center;
    }}
    .tag {{
      display: inline-block;
      background: #92400e;
      color: #fff;
      font-size: 10px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.1em;
      padding: 4px 10px;
      border-radius: 999px;
      margin-bottom: 8px;
    }}
    h2 {{ margin: 4px 0; font-size: 18px; }}
    h3 {{ margin: 4px 0 8px 0; font-size: 14px; color: #92400e; }}
    p {{ font-size: 12px; line-height: 1.45; color: #44403c; margin: 0 0 10px 0; }}
    .perk {{
      background: #fef3c7;
      border: 1px solid #f59e0b;
      border-radius: 8px;
      padding: 8px 10px;
      font-size: 13px;
      font-weight: 700;
      color: #78350f;
      margin-bottom: 10px;
    }}
    .meta {{
      display: flex;
      flex-direction: column;
      gap: 3px;
      font-size: 11px;
      color: #57534e;
      word-break: break-all;
    }}
    .tip {{ text-align: center; font-size: 12px; color: #78716c; margin-top: 14px; }}
    @media print {{
      body {{ background: #fff; padding: 0; }}
      .tip {{ display: none; }}
    }}
  </style>
</head>
<body>
  <div class="grid">
    {single_card * 4}
  </div>
  <p class="tip">Press <strong>Ctrl+P</strong> to print 4 cards per page and cut along the dashed lines — staple one onto every delivery bag or hand to every OTA checkout guest!</p>
</body>
</html>
"""


# ---------------------------------------------------------------------------
# 2. Free Menu / Package Profit Engineering Matrix (Replaces $1,500+ Consultants)
# ---------------------------------------------------------------------------


class MenuItemInput(BaseModel):
    name: str = Field(..., min_length=1)
    price: float = Field(..., gt=0)
    unit_cost: float = Field(..., ge=0)
    weekly_units_sold: int = Field(..., ge=0)


class MenuItemAnalysis(BaseModel):
    name: str
    price: float
    unit_cost: float
    contribution_margin: float
    margin_pct: float
    weekly_units_sold: int
    weekly_profit: float
    category: Literal["Star", "Plowhorse", "Puzzle", "Dog"]
    recommended_action: str


class MenuEngineeringReport(BaseModel):
    avg_contribution_margin: float
    popularity_threshold: float
    total_weekly_profit: float
    estimated_monthly_profit_upside: float
    items: list[MenuItemAnalysis]
    executive_takeaways: list[str]


def analyze_menu_engineering(items: list[MenuItemInput]) -> MenuEngineeringReport:
    if not items:
        return MenuEngineeringReport(
            avg_contribution_margin=0.0,
            popularity_threshold=0.0,
            total_weekly_profit=0.0,
            estimated_monthly_profit_upside=0.0,
            items=[],
            executive_takeaways=["Add at least 2 menu items or room packages to run the profit matrix."],
        )

    total_units = sum(i.weekly_units_sold for i in items)
    total_profit = sum((i.price - i.unit_cost) * i.weekly_units_sold for i in items)
    avg_cm = (total_profit / total_units) if total_units > 0 else (
        sum(i.price - i.unit_cost for i in items) / len(items)
    )
    # Classic hospitality Kasavana & Smith 70% popularity benchmark
    pop_threshold = (total_units / len(items)) * 0.70 if total_units > 0 else 1.0

    analyzed: list[MenuItemAnalysis] = []
    counts = {"Star": 0, "Plowhorse": 0, "Puzzle": 0, "Dog": 0}
    upside_weekly = 0.0

    for item in items:
        cm = item.price - item.unit_cost
        margin_pct = (cm / item.price * 100.0) if item.price > 0 else 0.0
        wk_profit = cm * item.weekly_units_sold
        high_profit = cm >= avg_cm
        high_pop = item.weekly_units_sold >= pop_threshold

        if high_profit and high_pop:
            cat: Literal["Star", "Plowhorse", "Puzzle", "Dog"] = "Star"
            action = (
                "Protect quality & highlight in a visual box on your menu/website. "
                "Feature in Instagram Reels and train staff to recommend it."
            )
            upside_weekly += wk_profit * 0.08
        elif not high_profit and high_pop:
            cat = "Plowhorse"
            action = (
                "High demand, lower margin: test a gentle 5-8% price increase, trim hidden ingredient "
                "waste, or pair it with a high-margin drink/add-on bundle."
            )
            upside_weekly += item.price * 0.06 * item.weekly_units_sold
        elif high_profit and not high_pop:
            cat = "Puzzle"
            action = (
                "Hidden goldmine! High margin but under-ordered: rename with mouth-watering wording, "
                "move to the top-right menu sweet spot, and spotlight it as your slow-day feature."
            )
            upside_weekly += cm * max(3, int(item.weekly_units_sold * 0.35))
        else:
            cat = "Dog"
            action = (
                "Low profit & low demand: remove from menu to simplify prep/inventory, "
                "or replace with a higher-margin seasonal special."
            )
            upside_weekly += max(0.0, avg_cm * 2)

        counts[cat] += 1
        analyzed.append(
            MenuItemAnalysis(
                name=item.name,
                price=round(item.price, 2),
                unit_cost=round(item.unit_cost, 2),
                contribution_margin=round(cm, 2),
                margin_pct=round(margin_pct, 1),
                weekly_units_sold=item.weekly_units_sold,
                weekly_profit=round(wk_profit, 2),
                category=cat,
                recommended_action=action,
            )
        )

    takeaways = [
        f"Portfolio split: {counts['Star']} Star(s), {counts['Plowhorse']} Plowhorse(s), {counts['Puzzle']} Puzzle(s), {counts['Dog']} Dog(s).",
        "Fastest profit win: Promote your Puzzles on social media and train staff to suggest them—every extra sale adds above-average cash.",
        "Margin shield: Reprice or bundle your Plowhorses gently (+5-8%) to protect profits without losing loyal regulars.",
    ]
    if counts["Dog"] > 0:
        takeaways.append(
            f"Simplify operations: Trimming {counts['Dog']} Dog item(s) cuts food waste, speeds up prep, and shifts orders to Stars."
        )

    return MenuEngineeringReport(
        avg_contribution_margin=round(avg_cm, 2),
        popularity_threshold=round(pop_threshold, 1),
        total_weekly_profit=round(total_profit, 2),
        estimated_monthly_profit_upside=round(upside_weekly * 4.0, 2),
        items=analyzed,
        executive_takeaways=takeaways,
    )


# ---------------------------------------------------------------------------
# 3. Free Review & Reputation Reply Studio (Replaces $300-600/mo Birdeye/Podium)
# ---------------------------------------------------------------------------


class ReviewReplyResult(BaseModel):
    tone_strategy: str
    reply_text: str
    internal_team_action: str
    local_seo_keywords_used: list[str]


def generate_review_reply(
    profile: BusinessProfile,
    reviewer_name: str,
    rating: int,
    review_text: str,
    provider: str | None = None,
) -> ReviewReplyResult:
    llm = LLMClient(provider=provider)
    hero_1 = profile.signature_items[0] if profile.signature_items else "our signature favorites"
    city = profile.location.split(",")[0].split("-")[0].strip()

    if llm.is_live_llm:
        system_prompt = (
            "You are a warm, calm, reputation-savvy hospitality owner replying to a public Google/TripAdvisor review. "
            "Never argue defensively. Weave in the venue name and city naturally for free local SEO."
        )
        user_prompt = (
            f"Venue: {profile.name} ({profile.venue_type} in {profile.location})\n"
            f"Brand Voice: {profile.brand_voice}\n"
            f"Reviewer: {reviewer_name or 'Guest'} | Rating: {rating}/5\n"
            f"Review: {review_text}\n\n"
            "Write a genuine, concise owner reply (60-110 words) plus a practical internal team follow-up action."
        )
        try:
            return llm.generate_structured(system_prompt, user_prompt, ReviewReplyResult)
        except LLMError:
            pass

    guest = reviewer_name.strip() or "there"
    if rating >= 4:
        return ReviewReplyResult(
            tone_strategy="Warm gratitude + gentle repeat-visit invite + natural local SEO",
            reply_text=(
                f"Hi {guest}, thank you so much for the kind {rating}-star review and for spending time with us "
                f"at {profile.name} in {profile.location}! Our small team pours a lot of heart into every "
                f"detail, and hearing you had a wonderful experience truly makes our week. Next time you're "
                f"in {city}, we'd love to welcome you back for {hero_1}—say hello to the team when you stop by!"
            ),
            internal_team_action="Screenshot this review, share it in your staff group chat to celebrate the team, and repurpose it as a social proof Story.",
            local_seo_keywords_used=[profile.name, profile.location, profile.venue_type, hero_1],
        )
    if rating == 3:
        return ReviewReplyResult(
            tone_strategy="Appreciative, accountable, and inviting a second chance offline",
            reply_text=(
                f"Hi {guest}, thank you for visiting {profile.name} in {profile.location} and sharing your "
                f"honest feedback. We're glad parts of your experience stood out, and we appreciate you pointing "
                f"out where we can do better—we're sharing your notes directly with our team today. We'd love "
                f"the chance to win all 5 stars on your next visit to {city}; please ask for the manager when you return!"
            ),
            internal_team_action="Review the specific friction point mentioned during tomorrow's 5-minute pre-shift huddle so it doesn't repeat.",
            local_seo_keywords_used=[profile.name, profile.location, city],
        )
    return ReviewReplyResult(
        tone_strategy="Calm empathy, zero defensiveness, move resolution offline to impress future readers",
        reply_text=(
            f"Hi {guest}, thank you for taking the time to share this, and I'm truly sorry we fell short "
            f"of the experience you expected at {profile.name}. As an independent {profile.venue_type.lower()} "
            f"in {profile.location}, every guest matters deeply to us, and we take your feedback seriously. "
            f"I've already reviewed this with our team to make it right going forward. If you're open to it, "
            f"please reach out to us directly via phone or DM with your visit date so I can personally make this right."
        ),
        internal_team_action="Investigate the shift/order immediately, coach staff constructively without blame, and log a personal recovery offer if the guest reaches out.",
        local_seo_keywords_used=[profile.name, profile.venue_type, profile.location],
    )


# ---------------------------------------------------------------------------
# 4. Zero-Agency Local Ads Blueprint (Replaces $1,000-2,500/mo Ads Agencies)
# ---------------------------------------------------------------------------


class LocalAdBlueprint(BaseModel):
    monthly_budget_plan: str
    meta_ad_setup: dict[str, str]
    google_search_ad_setup: dict[str, str]
    stop_loss_guardrails: list[str]


def generate_local_ad_blueprint(profile: BusinessProfile) -> LocalAdBlueprint:
    hero_1 = profile.signature_items[0] if profile.signature_items else "House Signature"
    slow_str = " & ".join(profile.slow_days) if profile.slow_days else "Tuesday & Wednesday"
    cur = profile.currency
    budget = max(150.0, profile.monthly_marketing_budget)
    daily_meta = round((budget * 0.65) / 30.0, 2)
    daily_google = round((budget * 0.35) / 30.0, 2)

    return LocalAdBlueprint(
        monthly_budget_plan=(
            f"Self-managed {cur}{budget:,.0f}/mo split ($0 agency fee): "
            f"65% ({cur}{daily_meta}/day) on hyper-local Instagram/Facebook Reels Ads + "
            f"35% ({cur}{daily_google}/day) on high-intent Google Local Search."
        ),
        meta_ad_setup={
            "Campaign Objective": "Messages (WhatsApp/IG DM) or Local Reach — avoid generic 'Boost Post' traffic",
            "Geo-Targeting": f"Strict 3-5 km radius pin dropped directly on {profile.location} (People living in or recently in this location)",
            "Schedule": f"Run ads heaviest 24 hours BEFORE your slow days ({slow_str}) between 10 AM and 8 PM",
            "Primary Ad Copy": (
                f"Looking for the best {slow_str} plans in {profile.location}? Come try our {hero_1} "
                f"at {profile.name} — mention code MIDWEEK for our locals-only signature pairing. Tap below to reserve!"
            ),
            "Headline": f"{profile.name} • Locals {slow_str} Ritual",
            "Creative": f"Your top-performing 12-second organic smartphone Reel of {hero_1} (organic winners convert 2x cheaper as ads).",
        },
        google_search_ad_setup={
            "Campaign Type": "Search Campaign (Local Intent Only — turn OFF Search Partners & Display Network to stop wasted spend)",
            "Exact/Phrase Keywords": (
                f'"{profile.venue_type.lower()} near me", "best {profile.venue_type.lower()} {profile.location}", '
                f'"{hero_1.lower()} {profile.location.split(",")[0]}"'
            ),
            "Negative Keywords (Saves 30% Budget)": "jobs, careers, salary, recipe, free, franchise, wholesale",
            "Ad Headline 1": f"{profile.name} — {profile.location}",
            "Ad Headline 2": f"Famous for {hero_1}",
            "Ad Description": (
                f"Independent {profile.venue_type.lower()} in {profile.location}. "
                f"{profile.usp or 'Fresh craft hospitality.'} Book or order direct for locals VIP perks."
            ),
        },
        stop_loss_guardrails=[
            "Rule 1: Never boost a post that hasn't already gotten strong organic saves/shares first.",
            f"Rule 2: Pause any ad after 5 days if cost per message/click exceeds 10% of your average check ({cur}{profile.average_check * 0.10:,.2f}).",
            "Rule 3: Always turn OFF 'Audience Network' on Meta and 'Display Network' on Google — those silently drain small budgets.",
            "Rule 4: Track ROI with a simple spoken code word ('MIDWEEK') at the register — if it doesn't bring at least 3x ad spend back in sales, tweak the offer or creative.",
        ],
    )
