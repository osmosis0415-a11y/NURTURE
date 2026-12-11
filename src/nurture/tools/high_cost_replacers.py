from __future__ import annotations

import html
from typing import Literal

from pydantic import BaseModel, Field

from nurture.llm.client import LLMClient, LLMError
from nurture.llm.demo_engine import format_indian_currency
from nurture.models import BusinessProfile


# ---------------------------------------------------------------------------
# 1. Indian Commission Escape Engine (Swiggy / Zomato / MakeMyTrip / Goibibo)
# ---------------------------------------------------------------------------


def calculate_commission_savings(
    monthly_third_party_revenue: float,
    commission_pct: float,
    conversion_target_pct: float = 35.0,
    direct_incentive_cost_pct: float = 5.0,
    currency: str = "₹",
) -> dict[str, float | str]:
    """Quantify annual Swiggy/Zomato/OTA commission bleed and cash recovered via direct WhatsApp + UPI."""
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
            f"Shifting just {conversion_target_pct:.0f}% of Swiggy/Zomato/OTA orders to direct WhatsApp + UPI "
            f"saves net {format_indian_currency(net_monthly_saved, currency)}/month "
            f"({format_indian_currency(net_annual_saved, currency)}/year) — even after gifting a direct guest perk!"
        ),
    }


def generate_direct_conversion_slip_html(
    business_name: str,
    venue_type: str,
    direct_perk: str,
    direct_url_or_phone: str,
    promo_code: str = "DIRECTVIP",
    upi_id: str = "",
) -> str:
    """
    Generate a printable 4-up A4 sheet of Swiggy/Zomato Delivery-Bag Inserts (for F&B) or
    MakeMyTrip/Goibibo/Booking.com Checkout Cards (for Indian Homestays & Hotels).
    """
    esc = html.escape
    vt = venue_type.lower()
    is_hotel = "hotel" in vt or "homestay" in vt or "resort" in vt or "b&b" in vt
    badge = "Book Direct & Save • 0% OTA Fee" if is_hotel else "Skip Swiggy / Zomato Fees"
    headline = (
        "Next Time, Book Directly on WhatsApp!"
        if is_hotel
        else "Loved Your Food? Order Direct Next Time!"
    )
    sub = (
        "Booking portals like MakeMyTrip & Booking.com charge small Indian homestays 18–25% commission. "
        "Book direct with us next stay for the best tariff + your VIP perk:"
        if is_hotel
        else "Delivery apps take up to 30% from small local kitchens + add platform fees to your bill. "
        "Order directly on WhatsApp & pay via UPI next time to enjoy:"
    )
    upi_line = f"<span><strong>UPI (0% Fee):</strong> {esc(upi_id)}</span>" if upi_id.strip() else ""

    single_card = f"""
    <div class="slip">
      <div class="tag">{esc(badge)}</div>
      <h2>{esc(business_name)}</h2>
      <h3>{esc(headline)}</h3>
      <p>{esc(sub)}</p>
      <div class="perk">{esc(direct_perk)}</div>
      <div class="meta">
        <span><strong>Code:</strong> {esc(promo_code)}</span>
        <span><strong>Direct WhatsApp / Call:</strong> {esc(direct_url_or_phone)}</span>
        {upi_line}
      </div>
    </div>
    """

    return f"""<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>{esc(business_name)} — Direct Order / Booking Slips (4-Up Print Sheet)</title>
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
      letter-spacing: 0.08em;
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
  <p class="tip">Press <strong>Ctrl+P</strong> to print 4 cards per A4 page — staple onto every Swiggy/Zomato parcel or hand to MakeMyTrip/Booking.com guests at checkout!</p>
</body>
</html>
"""


# ---------------------------------------------------------------------------
# 2. Indian Festival, IPL & Seasonal Promo Playbook (Built-in Free Calendar)
# ---------------------------------------------------------------------------


def get_indian_festival_playbook(profile: BusinessProfile) -> list[dict[str, str]]:
    hero_1 = profile.signature_items[0] if profile.signature_items else "Signature Hero Item"
    vt = profile.venue_type.lower()
    is_stay = "hotel" in vt or "homestay" in vt or "resort" in vt

    return [
        {
            "Occasion": "🏏 IPL Cricket Season (Mar – May)",
            "When to Announce": "7 days before opening match",
            "High-Margin Promo Idea": (
                "Match-Night Weekend Stay + Rooftop Screening Package"
                if is_stay
                else f"IPL Powerplay Combo: '{hero_1}' + 2 Drinks / Starters via WhatsApp Direct Order (0% app fee)"
            ),
            "WhatsApp / RWA Hook": "Live match + zero delivery surge — pre-book your family/gang box by 6:30 PM!",
        },
        {
            "Occasion": "🌧️ Monsoon Chai & Comfort Season (Jun – Sep)",
            "When to Announce": "First week of rains",
            "High-Margin Promo Idea": (
                "Rainy-Day Midweek Workcation: Free Hot Kulhad Chai & Pakoras every evening"
                if is_stay
                else f"Baarish Special: Hot Chai/Filter Kaapi + '{hero_1}' Rainy Afternoon Combo (3 PM – 6 PM)"
            ),
            "WhatsApp / RWA Hook": "Raining outside? Skip soggy aggregator delays — direct warm delivery in your locality!",
        },
        {
            "Occasion": "🪔 Navratri & Dussehra (Sep – Oct)",
            "When to Announce": "10 days prior",
            "High-Margin Promo Idea": (
                "Festive Family Getaway + Satvik Breakfast & Garba Night Transfers"
                if is_stay
                else "Dedicated Satvik / No-Onion-No-Garlic Festive Thali & Post-Garba Late-Night Combos"
            ),
            "WhatsApp / RWA Hook": "100% pure kitchen-separated Navratri Thali pre-orders open on WhatsApp!",
        },
        {
            "Occasion": "✨ Diwali & Bhai Dooj (Oct – Nov)",
            "When to Announce": "21 days prior (corporate) / 10 days (families)",
            "High-Margin Promo Idea": (
                "Diwali Long-Weekend Direct Family Suite + Courtyard Diya Dinner"
                if is_stay
                else f"Artisanal Diwali Gift Hampers & Family Party Trays anchored around '{hero_1}' (UPI advance booking)"
            ),
            "WhatsApp / RWA Hook": "Bulk corporate & apartment gifting discounts — taste-test samples available this week!",
        },
        {
            "Occasion": "🎉 Holi, Eid & Long Weekends (Jan 26, Aug 15, Dec 25–31)",
            "When to Announce": "12 days prior",
            "High-Margin Promo Idea": (
                "3-Night Long-Weekend Direct Escape (Book Direct for Complimentary Sunset Dinner)"
                if is_stay
                else f"Festive Family Feast Box / Thandai / Biryani Handi Pre-Order featuring '{hero_1}'"
            ),
            "WhatsApp / RWA Hook": "48-hour VIP Early Bird for our WhatsApp Locals Club before public Instagram launch!",
        },
    ]


# ---------------------------------------------------------------------------
# 3. Free Menu / Package Profit Engineering Matrix (Replaces ₹50k+ Consultants)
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
                "Protect recipe consistency & highlight in a Chef's Special box on your menu & WhatsApp Catalog. "
                "Feature in Instagram Reels and train staff to recommend it."
            )
            upside_weekly += wk_profit * 0.08
        elif not high_profit and high_pop:
            cat = "Plowhorse"
            action = (
                "High demand, lower margin: test a gentle 5-8% price adjustment, tighten portion control, "
                "or pair it with a high-margin beverage/starter combo."
            )
            upside_weekly += item.price * 0.06 * item.weekly_units_sold
        elif high_profit and not high_pop:
            cat = "Puzzle"
            action = (
                "Hidden profit gem! High margin but under-ordered: add a crisp photo on Swiggy/Google/WhatsApp, "
                "give it a mouth-watering name, and feature it as your midweek combo hero."
            )
            upside_weekly += cm * max(3, int(item.weekly_units_sold * 0.35))
        else:
            cat = "Dog"
            action = (
                "Low profit & low demand: trim from the menu to reduce kitchen spoilage/inventory costs, "
                "or replace with a high-margin seasonal/festive special."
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
        "Fastest cash win: Push your Puzzles via WhatsApp Status, Instagram Reels, and waiter suggestions — every extra order earns above-average profit.",
        "Protect margins: Bundle your Plowhorses with high-margin drinks/add-ons instead of discounting them.",
    ]
    if counts["Dog"] > 0:
        takeaways.append(
            f"Cut wastage: Removing {counts['Dog']} Dog item(s) lowers raw material waste and speeds up kitchen prep during rush hours."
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
# 4. Free Google Maps / Zomato Review Reply Studio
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
    hero_1 = profile.signature_items[0] if profile.signature_items else "our signature favourites"
    city = profile.location.split(",")[0].split("-")[0].strip()

    if llm.is_live_llm:
        system_prompt = (
            "You are a warm, calm Indian hospitality owner replying to a public Google Maps, Zomato, or TripAdvisor review. "
            "Never sound defensive. Weave in the venue name and Indian locality naturally for free local SEO."
        )
        user_prompt = (
            f"Venue: {profile.name} ({profile.venue_type} in {profile.location})\n"
            f"Brand Voice: {profile.brand_voice} | Style: {profile.copy_language}\n"
            f"Reviewer: {reviewer_name or 'Guest'} | Rating: {rating}/5\n"
            f"Review: {review_text}\n\n"
            "Write a genuine, concise owner reply (60-110 words) plus a practical internal staff follow-up action."
        )
        try:
            return llm.generate_structured(system_prompt, user_prompt, ReviewReplyResult)
        except LLMError:
            pass

    guest = reviewer_name.strip() or "there"
    if rating >= 4:
        return ReviewReplyResult(
            tone_strategy="Warm Indian hospitality + repeat invite + Google Maps local SEO",
            reply_text=(
                f"Namaste {guest}, thank you so much for the generous {rating}-star review and for visiting "
                f"{profile.name} in {profile.location}! Our small team puts a lot of care into every detail, "
                f"and your kind words truly made our day. Next time you're around {city}, we'd love to host you "
                f"again for {hero_1} — do say hello to the team when you drop in!"
            ),
            internal_team_action="Share a screenshot in your staff WhatsApp group to appreciate the team and post it to Instagram Stories.",
            local_seo_keywords_used=[profile.name, profile.location, profile.venue_type, hero_1],
        )
    if rating == 3:
        return ReviewReplyResult(
            tone_strategy="Respectful, accountable, and inviting a second visit",
            reply_text=(
                f"Namaste {guest}, thank you for visiting {profile.name} in {profile.location} and sharing your "
                f"honest feedback. We're glad parts of your visit were enjoyable, and we've noted where we can do "
                f"better with our kitchen and service team today. We'd love a chance to give you a full 5-star "
                f"experience on your next visit in {city} — please ask for the manager when you come by!"
            ),
            internal_team_action="Discuss the specific delay or taste note during tomorrow's 5-minute pre-shift staff briefing.",
            local_seo_keywords_used=[profile.name, profile.location, city],
        )
    return ReviewReplyResult(
        tone_strategy="Calm empathy, zero argument, resolve gracefully offline to reassure future readers",
        reply_text=(
            f"Namaste {guest}, thank you for bringing this to our attention, and I am sincerely sorry we did not "
            f"meet the standards you expected at {profile.name}. As an independent {profile.venue_type.lower()} in "
            f"{profile.location}, every single guest means a lot to us. I have already reviewed this with our team "
            f"to ensure it doesn't happen again. Please reach out to us directly on WhatsApp or phone with your "
            f"visit details so I can personally make this right."
        ),
        internal_team_action="Check the shift/order log immediately, coach the team constructively, and keep a personal goodwill treat ready if the guest contacts you.",
        local_seo_keywords_used=[profile.name, profile.venue_type, profile.location],
    )


# ---------------------------------------------------------------------------
# 5. Zero-Agency India Meta & Google Local Ads Blueprint (in ₹)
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
    budget = max(6000.0 if cur == "₹" else 150.0, profile.monthly_marketing_budget)
    daily_meta = round((budget * 0.65) / 30.0)
    daily_google = round((budget * 0.35) / 30.0)

    return LocalAdBlueprint(
        monthly_budget_plan=(
            f"Self-managed {format_indian_currency(budget, cur)}/mo split (₹0 agency retainer): "
            f"65% ({format_indian_currency(daily_meta, cur)}/day) on hyper-local Instagram/WhatsApp Click Ads + "
            f"35% ({format_indian_currency(daily_google, cur)}/day) on high-intent Google Maps / Search."
        ),
        meta_ad_setup={
            "Campaign Objective": "Click-to-WhatsApp Messages (highest ROI in India!) — avoid generic 'Boost Post' likes",
            "Geo-Targeting": f"Strict 3-4 km radius pin dropped on {profile.location} (saves budget from far-off clicks)",
            "Schedule": f"Run heaviest 24 hours BEFORE slow days ({slow_str}) from 11 AM to 9 PM IST",
            "Primary Ad Copy": (
                f"Craving authentic {hero_1} in {profile.location}? Visit {profile.name} or tap WhatsApp below "
                f"to order/book direct with zero aggregator markup — mention code MIDWEEK for our locals treat!"
            ),
            "Headline": f"{profile.name} • {slow_str} Locals Special",
            "Creative": f"Your highest-saved 12-second organic smartphone Reel of {hero_1} (real food beats studio graphics).",
        },
        google_search_ad_setup={
            "Campaign Type": "Google Search / Local Maps Intent (turn OFF Display & Search Partners to prevent wasted rupees)",
            "Exact/Phrase Keywords": (
                f'"{profile.venue_type.lower()} near me", "best {profile.venue_type.lower()} {profile.location}", '
                f'"{hero_1.lower()} {profile.location.split(",")[0]}"'
            ),
            "Negative Keywords (Saves 30%+ Spend)": "jobs, vacancy, salary, recipe, franchise, wholesale, free, swiggy coupon",
            "Ad Headline 1": f"{profile.name} — {profile.location}",
            "Ad Headline 2": f"Famous for {hero_1}",
            "Ad Description": (
                f"Independent {profile.venue_type.lower()} in {profile.location}. "
                f"{profile.usp or 'Fresh Indian hospitality.'} Order/book direct on WhatsApp + UPI for VIP perks."
            ),
        },
        stop_loss_guardrails=[
            "Rule 1: Never spend ad money on a Reel that hasn't already earned strong organic saves/shares first.",
            f"Rule 2: Pause any ad after 4-5 days if Cost-Per-WhatsApp-Message exceeds 10% of your average bill ({format_indian_currency(profile.average_check * 0.10, cur)}).",
            "Rule 3: Turn OFF Meta 'Audience Network' and Google 'Display Network' — they silently waste small budgets on mobile game clicks.",
            "Rule 4: Track real ROI with spoken code 'MIDWEEK' or WhatsApp tag 'Ad Lead' — keep only ads returning 3x+ in direct sales.",
        ],
    )
