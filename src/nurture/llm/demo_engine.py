from __future__ import annotations

import re
from typing import Any

from nurture.models import (
    BusinessDiagnostic,
    BusinessProfile,
    CalendarPost,
    DIYGrowthToolkit,
    DiagnosticKPI,
    FreeToolReplacement,
    OwnerMicroLesson,
    PromoCalendar,
    RetentionCampaign,
    RetentionSuite,
    ThirtyDayStrategy,
    WeeklyPlan,
)


DAYS_OF_WEEK = [
    "Monday",
    "Tuesday",
    "Wednesday",
    "Thursday",
    "Friday",
    "Saturday",
    "Sunday",
]


def _slug_tag(text: str) -> str:
    cleaned = re.sub(r"[^a-zA-Z0-9]+", "", text)
    return f"#{cleaned}" if cleaned else "#LocalHospitality"


def _fmt_money(amount: float, currency: str) -> str:
    if amount >= 1000:
        return f"{currency}{amount:,.0f}"
    return f"{currency}{amount:,.2f}".rstrip("0").rstrip(".")


def _venue_context(profile: BusinessProfile) -> dict[str, str]:
    vt = profile.venue_type
    if vt == "Boutique Hotel / B&B":
        return {
            "unit": "room nights",
            "guest": "travelers & repeat guests",
            "visit_noun": "stay",
            "action_verb": "Book direct",
            "peak_slot": "weekend getaways",
            "slow_bundle": "Stay 2 Midweek Nights, Get Late Checkout + Welcome Wine",
            "upsell_focus": "direct-booking perks (breakfast, early check-in, spa/dining credit)",
            "extra_units_per_slow_day": "4",
        }
    if vt == "Cafe / Coffee Shop":
        return {
            "unit": "morning & afternoon orders",
            "guest": "coffee regulars & remote workers",
            "visit_noun": "coffee run",
            "action_verb": "Drop in",
            "peak_slot": "weekend brunch rush",
            "slow_bundle": "Midweek Pastry + Signature Brew Pairing",
            "upsell_focus": "take-home beans, pastry add-ons, and afternoon coworking passes",
            "extra_units_per_slow_day": "22",
        }
    if vt == "Bakery / Patisserie":
        return {
            "unit": "box orders & counter visits",
            "guest": "pastry lovers & local gift buyers",
            "visit_noun": "bake drop",
            "action_verb": "Pre-order",
            "peak_slot": "Saturday morning bake-out",
            "slow_bundle": "Midweek Tasting Box (4 Signature Bakes for the Price of 3)",
            "upsell_focus": "office treat boxes, celebration pre-orders, and coffee pairings",
            "extra_units_per_slow_day": "18",
        }
    if vt == "Bar / Brewery":
        return {
            "unit": "bar tabs",
            "guest": "neighborhood regulars & after-work groups",
            "visit_noun": "night out",
            "action_verb": "Grab a seat",
            "peak_slot": "Friday & Saturday nights",
            "slow_bundle": "Craft Flight + Shareable Bites Table Deal",
            "upsell_focus": "group pitchers, signature cocktail upgrades, and trivia/vinyl nights",
            "extra_units_per_slow_day": "16",
        }
    if vt == "Fast Casual / Cloud Kitchen":
        return {
            "unit": "direct orders",
            "guest": "busy locals & office teams",
            "visit_noun": "order",
            "action_verb": "Order direct",
            "peak_slot": "Friday dinner & weekend delivery",
            "slow_bundle": "Midweek Feast-for-Two Direct Order Combo (0% aggregator markup)",
            "upsell_focus": "direct-order QR inserts inside delivery bags to convert app buyers",
            "extra_units_per_slow_day": "20",
        }
    return {
        "unit": "covers",
        "guest": "diners & neighborhood regulars",
        "visit_noun": "dinner",
        "action_verb": "Reserve a table",
        "peak_slot": "weekend dinner service",
        "slow_bundle": "Midweek Chef's Pairing (Signature Dish + Drink for Two)",
        "upsell_focus": "signature cocktails, shareable starters, and dessert flights",
        "extra_units_per_slow_day": "15",
    }


def generate_demo_diagnostic(profile: BusinessProfile) -> BusinessDiagnostic:
    ctx = _venue_context(profile)
    hero_1 = profile.signature_items[0] if profile.signature_items else "House Signature Offering"
    hero_2 = (
        profile.signature_items[1]
        if len(profile.signature_items) > 1
        else "High-Margin Beverage / Add-on"
    )
    slow_str = " & ".join(profile.slow_days) if profile.slow_days else "midweek shifts"
    peak_str = " & ".join(profile.peak_days) if profile.peak_days else "weekends"
    extra_per_day = int(ctx["extra_units_per_slow_day"])
    slow_day_count = max(1, len(profile.slow_days))
    monthly_lift = extra_per_day * slow_day_count * 4 * profile.average_check

    budget = profile.monthly_marketing_budget
    if budget <= 0:
        allocation = {
            "Organic Social Reels & Stories": 45,
            "WhatsApp / SMS / Email Retention": 35,
            "In-Venue QR & Referral Collaterals": 20,
        }
    else:
        allocation = {
            "Organic Content & Local Creator Tastings": 30,
            "Hyper-Local Geo-Targeted Ads (3-5km radius)": 35,
            "Guest Retention (WhatsApp / SMS / Email VIPs)": 20,
            "In-Venue Table Tents, QR Capture & Print": 15,
        }

    return BusinessDiagnostic(
        executive_summary=(
            f"{profile.name} ({profile.venue_type} in {profile.location}) has strong weekend momentum on "
            f"{peak_str}, creating an immediate revenue opportunity by redirecting attention to {slow_str}. "
            f"Centering campaigns around high-margin hero items like '{hero_1}' and capturing first-party "
            f"guest contacts can unlock an estimated {_fmt_money(monthly_lift, profile.currency)}/month in "
            f"incremental {ctx['unit']} without heavy discounting."
        ),
        positioning_statement=(
            f"For {profile.target_audience} in {profile.location}, {profile.name} is the go-to "
            f"{profile.venue_type.lower()} known for {profile.usp or hero_1}, delivered with a "
            f"{profile.brand_voice.lower()} experience worth returning to every week."
        ),
        strengths=[
            f"Distinctive hero offerings led by '{hero_1}' and '{hero_2}' that photograph well and anchor margins.",
            f"Clear {profile.brand_voice.lower()} brand identity suited for organic neighborhood word-of-mouth.",
            f"Built-in demand peaks on {peak_str} that can be used to capture VIP contacts for {slow_str} fill.",
        ],
        growth_leaks=[
            f"Under-utilized capacity on {slow_str} leaves fixed labor and overhead under-leveraged.",
            "Weekend guests leave without joining a WhatsApp/SMS/Email VIP list, losing free repeat-visit reach.",
            f"Menu/package upsell potential around {ctx['upsell_focus']} is rarely merchandised before arrival.",
        ],
        quick_wins_48h=[
            f"Place QR 'Join the {profile.name} Locals Club' cards on every check/keycard offering a complimentary upgrade on {slow_str}.",
            f"Pin a 15-second behind-the-scenes Reel showcasing '{hero_1}' to the top of Instagram with a direct '{ctx['action_verb']}' CTA.",
            f"Update Google Business Profile & Instagram bio with your {slow_str} signature ritual and direct link.",
        ],
        budget_allocation=allocation,
        kpi_targets=[
            DiagnosticKPI(
                metric=f"{slow_str} {ctx['unit'].title()} Lift",
                baseline_assumption="Current midweek average",
                target_30_day=f"+{extra_per_day} {ctx['unit']} per slow day (+20-30%)",
                how_to_track="POS / PMS weekly day-of-week report",
            ),
            DiagnosticKPI(
                metric="VIP Retention List Growth",
                baseline_assumption="Existing repeat contacts",
                target_30_day="+150 to +250 opted-in local guests",
                how_to_track="QR signup sheet / WhatsApp broadcast / email CRM",
            ),
            DiagnosticKPI(
                metric="Average Check / ADR Lift",
                baseline_assumption=_fmt_money(profile.average_check, profile.currency),
                target_30_day=_fmt_money(profile.average_check * 1.12, profile.currency) + " (+12%)",
                how_to_track="Bundle & signature item attachment rate in POS",
            ),
            DiagnosticKPI(
                metric="Direct Promo Redemptions",
                baseline_assumption="0 tracked codes",
                target_30_day="40+ code redemptions across social & VIP blasts",
                how_to_track="Simple code word at checkout (e.g., LOCALS / MIDWEEK)",
            ),
        ],
    )


def generate_demo_strategy(
    profile: BusinessProfile, diagnostic: BusinessDiagnostic
) -> ThirtyDayStrategy:
    ctx = _venue_context(profile)
    hero_1 = profile.signature_items[0] if profile.signature_items else "Signature Hero Item"
    hero_2 = (
        profile.signature_items[1]
        if len(profile.signature_items) > 1
        else "House Favorite Pairing"
    )
    slow_str = " & ".join(profile.slow_days) if profile.slow_days else "Tuesday & Wednesday"
    first_slow = profile.slow_days[0] if profile.slow_days else "Tuesday"
    extra_per_day = int(ctx["extra_units_per_slow_day"])
    slow_day_count = max(1, len(profile.slow_days))
    monthly_lift = extra_per_day * slow_day_count * 4 * profile.average_check
    event_hook = (
        profile.upcoming_events.split(",")[0].strip()
        if profile.upcoming_events
        else "Seasonal Signature Drop"
    )

    weeks = [
        WeeklyPlan(
            week_number=1,
            theme="Foundation, Hero Spotlight & VIP List Capture",
            primary_objective=f"Turn peak-day foot traffic into a reusable VIP guest list and spotlight '{hero_1}'.",
            signature_promo=f"Locals Club Launch: Join via QR for a complimentary perk on your next {first_slow} {ctx['visit_noun']}.",
            slow_day_tactic=f"Announce a recurring '{first_slow} Ritual' built around {ctx['slow_bundle']}.",
            upsell_or_bundle=f"Pair '{hero_1}' + '{hero_2}' as a featured Server/Front-Desk Recommendation.",
            owner_checklist=[
                "Print 20 table tents / counter cards with QR code to join WhatsApp/Email VIP Club.",
                f"Film 3 raw 15-second vertical clips of '{hero_1}' being prepared during prep hour.",
                "Brief staff on the 1-sentence upsell script for the signature pairing.",
                "Refresh Instagram bio, highlight covers, and Google Business Profile photos.",
            ],
        ),
        WeeklyPlan(
            week_number=2,
            theme=f"{slow_str} Recovery Sprint",
            primary_objective=f"Drive immediate midweek bookings/visits on {slow_str} using value-added bundles instead of deep discounts.",
            signature_promo=f"{ctx['slow_bundle']} — available exclusively on {slow_str} (limited spots).",
            slow_day_tactic=f"Send a WhatsApp/SMS flash invite 24 hours before {first_slow} to all VIP list members.",
            upsell_or_bundle=f"Highlight {ctx['upsell_focus']} at booking confirmation and arrival.",
            owner_checklist=[
                f"Launch geo-targeted local post boost (3km around {profile.location}) promoting the {slow_str} bundle.",
                "Invite 3-5 local micro-creators (2k-15k followers) for a midweek tasting in exchange for Reels.",
                f"Track redemptions of code 'MIDWEEK' on {slow_str} to measure exact ROI.",
            ],
        ),
        WeeklyPlan(
            week_number=3,
            theme="Community Proof, Neighborhood Partnerships & Repeat Visits",
            primary_objective="Build social proof and tap nearby offices, gyms, or boutique neighbors for steady referrals.",
            signature_promo=f"Bring-a-Neighbor Perk: Regulars who bring a first-timer on {slow_str} unlock a complimentary '{hero_2}'.",
            slow_day_tactic="Drop 25 'Neighbor VIP Passes' at 3 nearby complementary businesses (boutiques, studios, offices).",
            upsell_or_bundle="Introduce a limited-run 'Off-Menu Secret Item' teased exclusively in Stories and VIP WhatsApp.",
            owner_checklist=[
                "Collect 5 guest testimonials / UGC photos and turn them into a carousel post.",
                f"Walk into 3 nearby businesses in {profile.location} with sample bites or neighbor passes.",
                "Send Week 3 VIP 'Secret Menu' message to trigger repeat visits within 14 days.",
            ],
        ),
        WeeklyPlan(
            week_number=4,
            theme=f"Seasonal Anchor ({event_hook}) & High-Ticket Pre-Bookings",
            primary_objective=f"Lock in advance revenue around '{event_hook}' and convert 30-day first-timers into loyalists.",
            signature_promo=f"Early-Access VIP Booking for '{event_hook}' — 48-hour head start before public announcement.",
            slow_day_tactic="Offer a bounce-back voucher on weekend receipts valid only on next month's slow days.",
            upsell_or_bundle=f"Pre-paid '{event_hook}' upgrade package featuring '{hero_1}' + '{hero_2}'.",
            owner_checklist=[
                f"Open pre-orders / early reservations for '{event_hook}' to VIP list 48 hours early.",
                "Review POS slow-day revenue vs. Week 1 baseline and identify top-performing offer.",
                "Lock in next month's top 2 recurring promos inside the Automated Weekly Autopilot.",
            ],
        ),
    ]

    return ThirtyDayStrategy(
        north_star_goal=(
            f"Fill {slow_str} capacity by 20-30%, grow average check toward "
            f"{_fmt_money(profile.average_check * 1.12, profile.currency)}, and build a 200+ guest direct VIP list."
        ),
        core_campaign_hook=(
            f"Make {profile.name} the signature midweek ritual in {profile.location} — "
            f"celebrating '{hero_1}' and unforgettable {profile.brand_voice.lower()} hospitality."
        ),
        slow_day_recovery_playbook=[
            f"Replace percentage-off discounting with high-perceived-value bundling: {ctx['slow_bundle']}.",
            f"Trigger an automated WhatsApp/SMS '24-Hour Midweek Table/Spot Alert' every {DAYS_OF_WEEK[(DAYS_OF_WEEK.index(first_slow) - 1) % 7] if first_slow in DAYS_OF_WEEK else 'Monday'} afternoon.",
            f"Hand out weekend 'Come Back on {first_slow}' bounce-back cards to every happy peak-day guest.",
            f"Partner with 3 nearby local offices/studios in {profile.location} for exclusive midweek neighbor perks.",
        ],
        weekly_roadmap=weeks,
        estimated_monthly_impact=(
            f"Targeting +{extra_per_day} {ctx['unit']} per slow day across {slow_day_count} slow day(s)/week "
            f"equals ~{_fmt_money(monthly_lift, profile.currency)}/month in incremental revenue "
            f"(plus 10-15% check lift from bundled upsells)."
        ),
    )


def generate_demo_calendar(
    profile: BusinessProfile,
    strategy: ThirtyDayStrategy,
    days: int = 14,
) -> PromoCalendar:
    ctx = _venue_context(profile)
    hero_1 = profile.signature_items[0] if profile.signature_items else "House Signature"
    hero_2 = (
        profile.signature_items[1]
        if len(profile.signature_items) > 1
        else hero_1
    )
    hero_3 = (
        profile.signature_items[2]
        if len(profile.signature_items) > 2
        else hero_1
    )
    slow_str = " & ".join(profile.slow_days) if profile.slow_days else "Tuesday & Wednesday"
    first_slow = profile.slow_days[0] if profile.slow_days else "Tuesday"
    city_tag = _slug_tag(profile.location.split(",")[0].split("-")[0].strip())
    brand_tag = _slug_tag(profile.name)
    venue_tag = _slug_tag(profile.venue_type.split("/")[0].strip())
    event_hook = (
        profile.upcoming_events.split(",")[0].strip()
        if profile.upcoming_events
        else "Seasonal Special"
    )

    social_platforms = [
        p for p in profile.channels if p in ("Instagram", "TikTok", "Facebook")
    ] or ["Instagram", "TikTok"]

    templates = [
        {
            "pillar": "Hero Crave / Sizzle",
            "format": "Short-Form Reel (12-18s)",
            "hook": f"POV: You just ordered the {hero_1} at {profile.name}...",
            "caption": (
                f"Crafted fresh in {profile.location} — our {hero_1} is the reason locals keep coming back. "
                f"Pair it with {hero_2} this week and taste why {profile.usp or 'our craft stands apart'}.\n\n"
                f"{ctx['action_verb']} via the link in bio."
            ),
            "visual": f"Tight slow-motion close-up of '{hero_1}' steam/pour/plating in natural light, cut to smiling guest reaction.",
            "cta": f"Tag who you're bringing this week & {ctx['action_verb'].lower()} in bio.",
            "time": "11:30 AM",
            "promo": "Hero Item Spotlight",
        },
        {
            "pillar": "Slow-Day Ritual Promo",
            "format": "Carousel (4 Slides) + Story Reminder",
            "hook": f"Skip the weekend wait. Here's our {slow_str} secret...",
            "caption": (
                f"Why wait for {profile.peak_days[0] if profile.peak_days else 'Friday'}? "
                f"Every {slow_str}, we run our locals-only {ctx['slow_bundle']}. "
                f"Cozy vibes, zero rush, and our favorite '{hero_1}' front and center.\n\n"
                f"Mention code MIDWEEK when you arrive."
            ),
            "visual": f"Slide 1 bold headline over warm venue shot; Slide 2 '{hero_1}'; Slide 3 '{hero_2}'; Slide 4 clear offer & hours.",
            "cta": f"Save this post & claim your {first_slow} spot via bio link.",
            "time": "4:30 PM",
            "promo": f"{slow_str} Bundle",
        },
        {
            "pillar": "Behind the Craft & Team",
            "format": "Vertical Video / TikTok Storytime (20s)",
            "hook": f"60 seconds inside prep hour at {profile.name} before doors open.",
            "caption": (
                f"Great hospitality starts hours before the first guest walks in. "
                f"Here's how our team preps '{hero_2}' and sets the mood in {profile.location}. "
                f"Come say hi to the crew this week!"
            ),
            "visual": "Fast-cut handheld clips: lights turning on, signature prep sounds (ASMR), team smiling at camera.",
            "cta": "Drop a comment with your go-to order!",
            "time": "10:00 AM",
            "promo": "Brand Affinity",
        },
        {
            "pillar": "Social Proof & Local Love",
            "format": "Photo Carousel + Review Overlay",
            "hook": f"\"Hands down our favorite spot in {profile.location}.\"",
            "caption": (
                f"Nothing beats hearing how much you love {hero_3} and our {profile.brand_voice.lower()} vibe. "
                f"Thank you to every neighbor who dined, stayed, or shared a photo with us this week!\n\n"
                f"Want VIP invites to secret specials? Join our Locals Club in bio."
            ),
            "visual": "Candid guest/atmosphere photo with clean 5-star review quote overlay + close-up of hero dish/space.",
            "cta": "Join the Locals VIP Club (link in bio) for midweek perks.",
            "time": "5:30 PM",
            "promo": "VIP List Growth",
        },
        {
            "pillar": "Weekend Anticipation & Upsell",
            "format": "High-Energy Reel (10-15s)",
            "hook": f"Your weekend plans in {profile.location}, officially sorted.",
            "caption": (
                f"Tables and spots fill fast on {' & '.join(profile.peak_days) if profile.peak_days else 'weekends'}! "
                f"Treat yourself to '{hero_1}' + '{hero_2}' — and don't miss our upcoming {event_hook}."
            ),
            "visual": "Quick upbeat transitions matching audio beat: clinking glasses, bustling ambiance, hero showcase.",
            "cta": f"{ctx['action_verb']} now before prime slots fill up.",
            "time": "3:00 PM",
            "promo": event_hook,
        },
        {
            "pillar": "Interactive Story & Poll",
            "format": "Instagram Stories (3 Frames)",
            "hook": f"Help us pick next {first_slow}'s VIP perk!",
            "caption": (
                f"Frame 1: Poll — '{hero_1}' vs '{hero_2}'?\n"
                f"Frame 2: Countdown sticker for {event_hook} early access.\n"
                f"Frame 3: Direct link sticker to reserve/order."
            ),
            "visual": "Split-screen photo comparison with native Instagram Poll & Countdown stickers.",
            "cta": "Vote in Stories & DM us 'VIP' for the secret code.",
            "time": "1:00 PM",
            "promo": "Engagement & DM Trigger",
        },
        {
            "pillar": "Seasonal & Event Teaser",
            "format": "Editorial Photo + Carousel",
            "hook": f"First look: {event_hook} is almost here.",
            "caption": (
                f"We've been perfecting something special for {profile.location}: {event_hook}. "
                f"Our Locals Club gets 48-hour early access before spots open to the public.\n\n"
                f"Featuring limited-edition twists alongside '{hero_3}'."
            ),
            "visual": "Moody editorial shot of seasonal setup/offering with warm lighting and clean date overlay.",
            "cta": "Tap bio link to get on the 48-hour Early Access list.",
            "time": "6:00 PM",
            "promo": event_hook,
        },
    ]

    posts: list[CalendarPost] = []
    # Post 5 days per week (skip heavy friction, focus on sustainable owner cadence)
    post_schedule_offsets = [d for d in range(1, days + 1) if (d % 7) not in (0,)]
    # Cap nicely so 14 days -> ~10-12 posts, 7 days -> 5-6 posts, 30 days -> ~22 posts
    for idx, day_offset in enumerate(post_schedule_offsets):
        if len(posts) >= max(5, int(days * 0.72)):
            break
        tpl = templates[idx % len(templates)]
        week_num = min(4, ((day_offset - 1) // 7) + 1)
        dow = DAYS_OF_WEEK[(day_offset - 1) % 7]
        platform = social_platforms[idx % len(social_platforms)]
        hashtags = [
            brand_tag,
            city_tag,
            f"{city_tag}Eats" if profile.venue_type != "Boutique Hotel / B&B" else f"{city_tag}Stay",
            venue_tag,
            "#SupportLocal",
            _slug_tag(hero_1.split()[0]),
        ]
        posts.append(
            CalendarPost(
                day_offset=day_offset,
                week_number=week_num,
                day_of_week=dow,
                platform=platform,
                format=tpl["format"],
                content_pillar=tpl["pillar"],
                hook=tpl["hook"],
                caption=tpl["caption"],
                visual_direction=tpl["visual"],
                cta=tpl["cta"],
                hashtags=hashtags,
                best_post_time=tpl["time"],
                promo_tie_in=tpl["promo"],
            )
        )

    return PromoCalendar(
        cadence_summary=(
            f"{len(posts)} high-impact posts across {days} days (~5 posts/week) balanced across "
            f"{', '.join(social_platforms)} — engineered to take under 90 minutes/week to film and publish."
        ),
        content_pillars=[
            "Hero Crave / Sizzle",
            "Slow-Day Ritual Promo",
            "Behind the Craft & Team",
            "Social Proof & Local Love",
            "Seasonal & Event Teaser",
        ],
        seasonal_tie_ins=[
            t.strip() for t in profile.upcoming_events.split(",") if t.strip()
        ]
        or ["Midweek Locals Ritual", "Weekend Preview Drop", "Monthly Seasonal Special"],
        posts=posts,
    )


def generate_demo_retention(
    profile: BusinessProfile, strategy: ThirtyDayStrategy
) -> RetentionSuite:
    ctx = _venue_context(profile)
    hero_1 = profile.signature_items[0] if profile.signature_items else "our signature favorite"
    hero_2 = (
        profile.signature_items[1]
        if len(profile.signature_items) > 1
        else "a house-crafted pairing"
    )
    slow_str = " & ".join(profile.slow_days) if profile.slow_days else "Tuesday & Wednesday"
    first_slow = profile.slow_days[0] if profile.slow_days else "Tuesday"
    event_hook = (
        profile.upcoming_events.split(",")[0].strip()
        if profile.upcoming_events
        else "our upcoming seasonal special"
    )
    avg = profile.average_check
    cur = profile.currency

    campaigns = [
        RetentionCampaign(
            name=f"{first_slow} Slow-Night Flash Invite",
            channel="WhatsApp",
            trigger_type="Weekly Automated Slow-Day Fill",
            target_segment="Opted-in Local VIPs (visited in last 60 days)",
            send_timing=f"24 hours before {first_slow} at 3:30 PM",
            subject_or_preview=f"Psst — Locals-only {first_slow} perk at {profile.name}",
            message_body=(
                f"Hey {{first_name}}! 👋 We're saving a few favorite spots for our Locals Club this {first_slow} "
                f"at {profile.name}. Come in for our {ctx['slow_bundle']} featuring {hero_1} — and enjoy "
                f"a complimentary {hero_2} upgrade on the house when you reply 'COUNT ME IN' or show this message. "
                f"Valid {slow_str} only!"
            ),
            offer_mechanic=f"Complimentary upgrade / pairing with {ctx['slow_bundle']} (protects base check)",
            expected_redemption_rate="12% - 18% of active WhatsApp list",
            estimated_revenue_lift=f"~{_fmt_money(avg * 14, cur)} per blast (assuming 100-member list)",
        ),
        RetentionCampaign(
            name="48-Hour Post-Visit Thank You & Bounce-Back",
            channel="SMS",
            trigger_type="2 Days After Visit / Checkout",
            target_segment="Recent First-Time Guests",
            send_timing="48 hours post-visit at 11:00 AM",
            subject_or_preview=f"Thank you for visiting {profile.name}!",
            message_body=(
                f"Hi {{first_name}}, thanks so much for visiting {profile.name} in {profile.location}! "
                f"If you loved your {ctx['visit_noun']}, a quick Google review means the world to our small team: {{review_link}}. "
                f"P.S. Show code BACKSOON on any {first_slow} this month for a VIP treat with your {hero_1}."
            ),
            offer_mechanic="Review request + midweek bounce-back incentive valid for 21 days",
            expected_redemption_rate="10% - 15% repeat conversion within 3 weeks",
            estimated_revenue_lift=f"~{_fmt_money(avg * 18, cur)}/month in repeat visits",
        ),
        RetentionCampaign(
            name="We Miss You — 45-Day Lapsed Guest Win-Back",
            channel="Email",
            trigger_type="No Visit / Order in 45 Days",
            target_segment="Lapsed Past Guests",
            send_timing="Thursday at 10:30 AM (ahead of weekend planning)",
            subject_or_preview=f"Your favorite seat (& {hero_1}) misses you at {profile.name}",
            message_body=(
                f"Hi {{first_name}},\n\n"
                f"It's been a little while since we last welcomed you at {profile.name} — and we've been busy in {profile.location}!\n\n"
                f"This week we're featuring {hero_1} alongside {hero_2}, plus getting ready for {event_hook}. "
                f"We'd love to welcome you back with a VIP Locals perk: mention code WELCOMEBACK on your next {slow_str} {ctx['visit_noun']} "
                f"for our chef/host's complimentary pairing.\n\n"
                f"{ctx['action_verb']} here: {{booking_link}}\n\n"
                f"Warmly,\nThe {profile.name} Team"
            ),
            offer_mechanic="Warm personal check-in + midweek complimentary pairing",
            expected_redemption_rate="6% - 10% win-back rate",
            estimated_revenue_lift=f"~{_fmt_money(avg * 12, cur)}/month recovered",
        ),
        RetentionCampaign(
            name=f"VIP Early Access — {event_hook}",
            channel="Email",
            trigger_type="48 Hours Before Public Event/Menu Launch",
            target_segment="All VIP Subscribers & High-Spend Regulars",
            send_timing="10 days prior to event/launch at 9:00 AM",
            subject_or_preview=f"[VIP 48h Early Access] {event_hook} at {profile.name}",
            message_body=(
                f"Hi {{first_name}},\n\n"
                f"Before we announce {event_hook} on Instagram, we always open doors to our VIP regulars first.\n\n"
                f"Highlights include {hero_1}, {hero_2}, and exclusive seasonal touches crafted for our {profile.location} community. "
                f"Spots are limited — lock yours in over the next 48 hours to receive priority seating/perks.\n\n"
                f"Reserve your VIP spot: {{booking_link}}\n\n"
                f"See you soon,\n{profile.name}"
            ),
            offer_mechanic="Scarcity & VIP priority access (zero discounting required)",
            expected_redemption_rate="15% - 22% open-to-booking among top regulars",
            estimated_revenue_lift=f"~{_fmt_money(avg * 25, cur)} in pre-committed revenue",
        ),
        RetentionCampaign(
            name="Birthday / Celebration VIP Concierge",
            channel="WhatsApp",
            trigger_type="10 Days Before Guest Birthday or Anniversary",
            target_segment="VIP Members with Celebration Date",
            send_timing="10 days prior at 12:00 PM",
            subject_or_preview=f"Let us celebrate you at {profile.name}!",
            message_body=(
                f"Happy early celebration, {{first_name}}! 🎉 We'd love to host you and your favorite people at {profile.name}. "
                f"Book a group of 2+ anytime this month and enjoy a complimentary {hero_2} on us. "
                f"Just reply with your preferred date and party size — we'll handle the rest!"
            ),
            offer_mechanic="Complimentary celebration item for parties of 2+ (high group check multiplier)",
            expected_redemption_rate="20% - 30% redemption with 2.8x average group check",
            estimated_revenue_lift=f"~{_fmt_money(avg * 2.8 * 8, cur)}/month from group celebrations",
        ),
    ]

    return RetentionSuite(
        retention_philosophy=(
            f"Acquiring a brand-new guest in {profile.location} costs 5x more than inviting a happy past guest back. "
            f"By capturing contacts during peak {(' & '.join(profile.peak_days)) if profile.peak_days else 'weekend'} volume "
            f"and messaging via {', '.join([c for c in profile.channels if c in ('WhatsApp', 'SMS', 'Email')] or ['WhatsApp', 'Email'])}, "
            f"{profile.name} builds an owned demand switch for {slow_str}."
        ),
        list_building_tactics=[
            f"Table-tent / check-presenter QR code: 'Join the {profile.name} Locals Club — get secret midweek perks.'",
            "Wi-Fi splash screen or booking confirmation checkbox asking for birthday month + WhatsApp/Email opt-in.",
            "Staff 5-second script for happy repeat faces: 'Are you on our VIP list for early seasonal invites?'",
            "Direct-order bag inserts (for takeaway/delivery) offering a VIP bonus on the next direct order.",
        ],
        campaigns=campaigns,
    )


def generate_demo_diy_toolkit(profile: BusinessProfile) -> DIYGrowthToolkit:
    ctx = _venue_context(profile)
    hero_1 = profile.signature_items[0] if profile.signature_items else "your signature offering"
    slow_str = " & ".join(profile.slow_days) if profile.slow_days else "Tuesday & Wednesday"
    first_slow = profile.slow_days[0] if profile.slow_days else "Tuesday"

    zero_cost_stack = [
        FreeToolReplacement(
            category="Marketing Agency / Strategy Retainer",
            paid_tool_replaced="Freelance / Local Marketing Agency",
            typical_monthly_cost="$800 - $2,000 / mo",
            free_alternative="This Open-Source AI Marketing Strategist (Offline Demo or Free Ollama Local AI)",
            how_to_use_for_venue=f"Generate weekly slow-day promos for {slow_str}, social calendars, and guest messages in 2 minutes.",
        ),
        FreeToolReplacement(
            category="Social Media Scheduling",
            paid_tool_replaced="Hootsuite / Sprout Social / Later Pro",
            typical_monthly_cost="$49 - $199 / mo",
            free_alternative="Meta Business Suite (100% Free)",
            how_to_use_for_venue=f"Batch-schedule all Instagram & Facebook posts for {profile.name} every Sunday in 20 minutes.",
        ),
        FreeToolReplacement(
            category="Graphic Design & Menus",
            paid_tool_replaced="Paid Designer / Canva Pro",
            typical_monthly_cost="$15 - $300 / mo",
            free_alternative="Canva Free + Built-In Printable Table-Tent Generator (in this app)",
            how_to_use_for_venue=f"Print your {slow_str} VIP table tents directly from this dashboard as PDF for $0.",
        ),
        FreeToolReplacement(
            category="Short-Form Video (Reels/TikTok)",
            paid_tool_replaced="Videographer / Adobe Premiere",
            typical_monthly_cost="$250 - $800 / mo",
            free_alternative="Smartphone + Instagram Edits / CapCut Free",
            how_to_use_for_venue=f"Film 12-second natural-light clips of '{hero_1}' during prep hour—raw authentic clips outperform studio ads.",
        ),
        FreeToolReplacement(
            category="Guest VIP Messaging & CRM",
            paid_tool_replaced="Twilio SMS Blasts / Paid Hospitality CRM",
            typical_monthly_cost="$60 - $250 / mo",
            free_alternative="WhatsApp Business App (Free) + Google Sheets + Built-In wa.me Link Generator",
            how_to_use_for_venue=f"Use WhatsApp Business Labels ('VIP', 'Midweek Regular') and Broadcast Lists to invite guests back on {first_slow}.",
        ),
        FreeToolReplacement(
            category="Local SEO & Discovery",
            paid_tool_replaced="Paid Local Directory / SEO Retainer",
            typical_monthly_cost="$150 - $500 / mo",
            free_alternative="Google Business Profile (100% Free)",
            how_to_use_for_venue=f"Upload 2 fresh photos weekly, post your {slow_str} ritual under Updates, and reply to every review within 48 hours.",
        ),
    ]

    micro_lessons = [
        OwnerMicroLesson(
            title="Why Value Bundles Beat 20%-Off Discounts Every Time",
            skill_area="Profit-First Pricing",
            duration_minutes=5,
            why_it_matters=(
                "A 20% flat discount slashes your profit margin by 40-60% and trains guests to wait for sales. "
                "A value-added bundle (like a low-cost drink/pastry/perk included with full-price spend) feels generous while protecting cash."
            ),
            step_by_step=[
                f"Pick one high-margin anchor item ('{hero_1}') that guests already love.",
                "Pair it with a low-cost, high-perceived-value bonus (costing you under 10% of the check).",
                f"Restrict the bundle strictly to {slow_str} so peak-day margins stay untouched.",
                "Test the exact numbers in the Free Offer Margin Calculator inside this tab before launching.",
            ],
            practice_exercise=f"Open the Offer Margin Calculator below and compare a 20% discount vs. a {ctx['slow_bundle']} bundle for {profile.name}.",
        ),
        OwnerMicroLesson(
            title="Film a Scroll-Stopping 12-Second Reel on Any Phone",
            skill_area="DIY Content Creation",
            duration_minutes=7,
            why_it_matters=(
                "Local diners and travelers trust real, warm, imperfect kitchen/venue moments far more than polished stock graphics."
            ),
            step_by_step=[
                "Wipe your phone lens (single biggest quality boost) and stand near natural window light.",
                f"Record 3 short clips (3-4 seconds each) of '{hero_1}': prep action, final plating/pour, and a warm venue shot.",
                "Add a 1-line hook on screen in the first 2 seconds (copy directly from Tab 3).",
                "Tag your exact neighborhood location so Instagram/TikTok serves it to locals within 5km.",
            ],
            practice_exercise=f"Film a single 10-second vertical clip of '{hero_1}' during tomorrow's prep hour—no tripod or editing software needed.",
        ),
        OwnerMicroLesson(
            title="Build a Free 200-Guest WhatsApp VIP List Without Paid Ads",
            skill_area="Owned Audience & Retention",
            duration_minutes=6,
            why_it_matters=(
                "Social algorithms only show your posts to ~5-10% of followers. A free WhatsApp Business or email VIP list reaches 70%+ of your best guests for $0."
            ),
            step_by_step=[
                "Install the free WhatsApp Business app and turn on a friendly Greeting Message.",
                f"Use the Free WhatsApp Link Builder below to create a 1-tap 'Join {profile.name} Locals Club' link.",
                "Generate and print a free Table Tent card from this tab and place it at checkout/tables.",
                f"Message your VIP list at most once per week (24h before {first_slow}) with a genuine locals perk.",
            ],
            practice_exercise="Generate your custom WhatsApp VIP invite link and print 2 test table-tent cards today.",
        ),
        OwnerMicroLesson(
            title="The 30-Day Free Google Business Profile Traffic Loop",
            skill_area="Free Local SEO",
            duration_minutes=5,
            why_it_matters=(
                f"When someone searches 'best {profile.venue_type.lower()} near me' in {profile.location}, "
                "Google ranks active profiles with recent photos and owner replies at the top—completely free."
            ),
            step_by_step=[
                "Open Google Business Profile and verify hours, phone, menu/booking link, and attributes.",
                "Upload 2 smartphone photos every week (fresh dishes, cozy corners, smiling team).",
                "Reply to every review (good or bad) using your venue name + neighborhood naturally.",
                "Send your free Google Review link 48 hours after happy visits using the Tab 4 SMS template.",
            ],
            practice_exercise=f"Reply to your 3 most recent Google reviews and upload 2 fresh photos of '{hero_1}' today.",
        ),
    ]

    return DIYGrowthToolkit(
        empowerment_summary=(
            f"You don't need an expensive agency or monthly SaaS subscriptions to market {profile.name}. "
            f"By combining this free strategist with 6 zero-cost tools and 25 minutes of practical owner skills, "
            f"you keep full ownership of your guest list, your margins, and your growth."
        ),
        estimated_monthly_savings="$1,300 - $3,800 / month saved vs. agencies & paid marketing SaaS",
        zero_cost_stack=zero_cost_stack,
        micro_lessons=micro_lessons,
    )
