from __future__ import annotations

import re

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
    return f"#{cleaned}" if cleaned else "#VocalForLocal"


def format_indian_currency(amount: float, currency: str = "₹") -> str:
    """Format INR using Indian comma grouping (e.g., ₹1,25,000) or standard formatting for other currencies."""
    if currency != "₹":
        if amount >= 1000:
            return f"{currency}{amount:,.0f}"
        return f"{currency}{amount:,.2f}".rstrip("0").rstrip(".")

    rounded = int(round(amount))
    sign = "-" if rounded < 0 else ""
    s = str(abs(rounded))
    if len(s) <= 3:
        return f"{sign}₹{s}"
    last3 = s[-3:]
    rest = s[:-3]
    parts = []
    while len(rest) > 2:
        parts.append(rest[-2:])
        rest = rest[:-2]
    if rest:
        parts.append(rest)
    formatted = ",".join(reversed(parts)) + "," + last3
    return f"{sign}₹{formatted}"


def _venue_context(profile: BusinessProfile) -> dict[str, str]:
    vt = profile.venue_type.lower()
    if "hotel" in vt or "homestay" in vt or "resort" in vt or "b&b" in vt:
        return {
            "unit": "room nights",
            "guest": "weekend travellers, families & midweek workcation guests",
            "visit_noun": "stay",
            "action_verb": "Book direct on WhatsApp",
            "peak_slot": "long weekends & Friday-Sunday stays",
            "slow_bundle": "Midweek Workcation Deal: Stay 2 Nights, Get Free Breakfast + Late Checkout (0% OTA Fee)",
            "upsell_focus": "direct-booking perks (complimentary breakfast, sunset chai/snacks, room upgrade)",
            "extra_units_per_slow_day": "3",
            "middlemen": "MakeMyTrip, Goibibo & Booking.com",
        }
    if "cafe" in vt or "chai" in vt or "coffee" in vt:
        return {
            "unit": "chai/coffee & snack orders",
            "guest": "office regulars, students & remote workers",
            "visit_noun": "chai/coffee break",
            "action_verb": "Drop in or WhatsApp pre-order",
            "peak_slot": "weekend brunch & evening adda",
            "slow_bundle": "Midweek Chai/Kaapi + Fresh Bake Combo (Save vs. Swiggy/Zomato)",
            "upsell_focus": "take-home roast packs, fresh bakes, and afternoon workspace combos",
            "extra_units_per_slow_day": "22",
            "middlemen": "Swiggy & Zomato",
        }
    if "bakery" in vt or "mithai" in vt or "patisserie" in vt:
        return {
            "unit": "box orders & counter visits",
            "guest": "local families, festive gift buyers & corporate offices",
            "visit_noun": "sweet/bake order",
            "action_verb": "Pre-order direct on WhatsApp",
            "peak_slot": "weekends, birthdays & Indian festivals",
            "slow_bundle": "Midweek Family Assortment Box (Buy 3 Signature Bakes/Sweets, Get 1 Free)",
            "upsell_focus": "corporate gift hampers, Diwali/festival pre-orders & birthday cakes",
            "extra_units_per_slow_day": "18",
            "middlemen": "Swiggy & Zomato",
        }
    if "pub" in vt or "bar" in vt or "brewery" in vt or "lounge" in vt:
        return {
            "unit": "table tabs",
            "guest": "corporate teams, cricket fans & weekend groups",
            "visit_noun": "evening out",
            "action_verb": "Reserve a table on WhatsApp",
            "peak_slot": "Friday-Saturday nights & IPL match days",
            "slow_bundle": "Midweek Corporate Gang Deal (2 Craft Drinks + 1 Signature Starter)",
            "upsell_focus": "group pitchers, IPL match platters & corporate team bookings",
            "extra_units_per_slow_day": "14",
            "middlemen": "Zomato Gold & EazyDiner",
        }
    if "cloud" in vt or "tiffin" in vt or "qsr" in vt or "street" in vt or "fast" in vt:
        return {
            "unit": "direct orders",
            "guest": "busy families, bachelors & nearby tech parks/offices",
            "visit_noun": "meal order",
            "action_verb": "Order direct via WhatsApp + UPI",
            "peak_slot": "Friday dinner, IPL nights & weekend lunches",
            "slow_bundle": "Zero-Commission Direct Meal Combo (Free Drink/Dessert via WhatsApp + UPI)",
            "upsell_focus": "delivery-bag insert slips converting Swiggy/Zomato buyers to 0%-fee direct orders",
            "extra_units_per_slow_day": "24",
            "middlemen": "Swiggy & Zomato",
        }
    return {
        "unit": "covers / family tables",
        "guest": "local families, office teams & neighbourhood foodies",
        "visit_noun": "dinner / lunch",
        "action_verb": "Book a table or order direct on WhatsApp",
        "peak_slot": "Friday-Sunday family dinners",
        "slow_bundle": "Midweek Family Feast Pairing (Signature Main + Complimentary Starter/Dessert)",
        "upsell_focus": "signature starters, mocktails/chai platters & family combos",
        "extra_units_per_slow_day": "15",
        "middlemen": "Swiggy, Zomato & Dineout",
    }


def generate_demo_diagnostic(profile: BusinessProfile) -> BusinessDiagnostic:
    ctx = _venue_context(profile)
    hero_1 = profile.signature_items[0] if profile.signature_items else "House Signature Special"
    hero_2 = (
        profile.signature_items[1]
        if len(profile.signature_items) > 1
        else "High-Margin Beverage / Starter"
    )
    slow_str = " & ".join(profile.slow_days) if profile.slow_days else "Tuesday & Wednesday"
    peak_str = " & ".join(profile.peak_days) if profile.peak_days else "weekends"
    extra_per_day = int(ctx["extra_units_per_slow_day"])
    slow_day_count = max(1, len(profile.slow_days))
    monthly_lift = extra_per_day * slow_day_count * 4 * profile.average_check

    budget = profile.monthly_marketing_budget
    if budget <= 0:
        allocation = {
            "Instagram Reels & Local Food Creators": 40,
            "WhatsApp Business Broadcasts + UPI Direct Orders": 35,
            "Google Maps (GBP) & In-Store QR Standees": 25,
        }
    else:
        allocation = {
            "Organic Reels & Local Foodie Creators (Barter)": 25,
            "Hyper-Local 3-5km Instagram/Meta Ads": 35,
            "WhatsApp Direct Orders & VIP Repeat Broadcasts": 25,
            "Table Standees, Bag Inserts & Print": 15,
        }

    return BusinessDiagnostic(
        executive_summary=(
            f"{profile.name} ({profile.venue_type} in {profile.location}) enjoys strong demand on "
            f"{peak_str}, giving you two immediate high-cash opportunities: filling {slow_str} capacity and "
            f"shifting repeat {ctx['middlemen']} guests onto 0%-commission direct WhatsApp + UPI ordering/booking. "
            f"Leading with high-margin hero items like '{hero_1}' can unlock an estimated "
            f"{format_indian_currency(monthly_lift, profile.currency)}/month in extra {ctx['unit']}."
        ),
        positioning_statement=(
            f"For {profile.target_audience} in {profile.location}, {profile.name} is the trusted local "
            f"{profile.venue_type.lower()} celebrated for {profile.usp or hero_1}, offering warm Indian hospitality "
            f"and unbeatable value when guests dine or order direct."
        ),
        strengths=[
            f"Crave-worthy hero offerings led by '{hero_1}' and '{hero_2}' built for Instagram Reels & word-of-mouth.",
            f"Authentic local appeal in {profile.location} with strong repeat potential across families & nearby offices.",
            f"Healthy {peak_str} footfall that can feed your free WhatsApp VIP list for {slow_str} fill.",
        ],
        growth_leaks=[
            f"Paying 18%-32% commissions to {ctx['middlemen']} on repeat guests who already know and love your brand.",
            f"Empty capacity on {slow_str} while rent, electricity, and staff salaries stay fixed.",
            "Guests pay via UPI and leave without joining your free WhatsApp Broadcast list or dropping a Google Maps review.",
        ],
        quick_wins_48h=[
            f"Print 10 counter standees (free from NURTURE) with your WhatsApp VIP link + UPI direct perk for {slow_str}.",
            f"Staple a 'Skip 30% App Fees — Order Direct on WhatsApp' slip onto every {ctx['middlemen']} bag/bill today.",
            f"Upload 3 fresh natural-light photos of '{hero_1}' to Google Maps (Google Business Profile) with your locality name.",
        ],
        budget_allocation=allocation,
        kpi_targets=[
            DiagnosticKPI(
                metric=f"{slow_str} {ctx['unit'].title()} Lift",
                baseline_assumption="Current midweek average",
                target_30_day=f"+{extra_per_day} {ctx['unit']} per slow day (+25%)",
                how_to_track="Daily POS / Petpooja / register day-of-week tally",
            ),
            DiagnosticKPI(
                metric="Direct WhatsApp + UPI Orders/Bookings",
                baseline_assumption="Mostly Swiggy/Zomato/OTA",
                target_30_day="Shift 30%+ of repeat orders to 0%-commission direct",
                how_to_track="WhatsApp Business Labels ('Direct VIP', 'Midweek')",
            ),
            DiagnosticKPI(
                metric="Average Bill / Room ADR Lift",
                baseline_assumption=format_indian_currency(profile.average_check, profile.currency),
                target_30_day=format_indian_currency(profile.average_check * 1.12, profile.currency) + " (+12%)",
                how_to_track="Combo & signature item attachment rate",
            ),
            DiagnosticKPI(
                metric="Google Maps Reviews Growth",
                baseline_assumption="Current Google rating",
                target_30_day="+30 genuine local 5-star reviews in 30 days",
                how_to_track="Google Business Profile dashboard (100% free)",
            ),
        ],
    )


def generate_demo_strategy(
    profile: BusinessProfile, diagnostic: BusinessDiagnostic
) -> ThirtyDayStrategy:
    ctx = _venue_context(profile)
    hero_1 = profile.signature_items[0] if profile.signature_items else "Signature Hero Dish"
    hero_2 = (
        profile.signature_items[1]
        if len(profile.signature_items) > 1
        else "House Special Pairing"
    )
    slow_str = " & ".join(profile.slow_days) if profile.slow_days else "Tuesday & Wednesday"
    first_slow = profile.slow_days[0] if profile.slow_days else "Tuesday"
    extra_per_day = int(ctx["extra_units_per_slow_day"])
    slow_day_count = max(1, len(profile.slow_days))
    monthly_lift = extra_per_day * slow_day_count * 4 * profile.average_check
    event_hook = (
        profile.upcoming_events.split(",")[0].strip()
        if profile.upcoming_events
        else "Upcoming Indian Festival & IPL Special"
    )

    weeks = [
        WeeklyPlan(
            week_number=1,
            theme="WhatsApp VIP Club, UPI Direct Setup & Hero Spotlight",
            primary_objective=f"Capture every happy guest onto your free WhatsApp Business list and spotlight '{hero_1}'.",
            signature_promo=f"Locals VIP Club: Message 'VIP' on WhatsApp for a free '{hero_2}' perk on your next {first_slow} {ctx['visit_noun']}.",
            slow_day_tactic=f"Launch a recurring '{first_slow} Locals Ritual' built around {ctx['slow_bundle']}.",
            upsell_or_bundle=f"Train staff to suggest '{hero_1}' + '{hero_2}' as the House Favourite Combo.",
            owner_checklist=[
                "Set up free WhatsApp Business Greeting Message + Labels ('VIP', 'Direct Order', 'Corporate').",
                "Print 15 Table Standees & 40 Direct-Order Bag Inserts straight from NURTURE (zero designer cost).",
                f"Film 3 raw 12-second Reels of '{hero_1}' steaming/freshly served in natural light.",
                f"Update Google Maps (GBP) menu photos, hours, and WhatsApp link for {profile.location}.",
            ],
        ),
        WeeklyPlan(
            week_number=2,
            theme=f"{slow_str} Fill & Swiggy/Zomato/OTA Commission Escape",
            primary_objective=f"Boost {slow_str} revenue and move repeat {ctx['middlemen']} customers to 0%-commission direct orders.",
            signature_promo=f"{ctx['slow_bundle']} — Direct / Dine-in Exclusive on {slow_str}.",
            slow_day_tactic=f"Send a warm WhatsApp Broadcast 24 hours before {first_slow} afternoon (zero SMS fees).",
            upsell_or_bundle=f"Offer 0% platform markup + free upgrade when guests pay direct via UPI.",
            owner_checklist=[
                "Staple Direct-Order Slips on 100% of delivery parcels or OTA checkout folders.",
                f"Invite 4 local micro food-bloggers in {profile.location} (3k-20k followers) on barter for midweek Reels.",
                f"Run a tight 3-4km Instagram Reel boost around {profile.location} (₹300-₹500/day max) on slow days only.",
            ],
        ),
        WeeklyPlan(
            week_number=3,
            theme="Tech Park / Society Partnerships & Google Maps Review Push",
            primary_objective="Tap nearby gated communities (RWAs), offices, and colleges for steady recurring orders.",
            signature_promo=f"Society & Office Neighbour Perk: Show office ID or society group screenshot on {slow_str} for a complimentary '{hero_2}'.",
            slow_day_tactic="Share a single crisp WhatsApp flyer in 5 nearby apartment RWA groups (MyGate / NoBrokerHood / WhatsApp groups).",
            upsell_or_bundle="Introduce a limited-batch 'Chef's Secret Midweek Special' teased only on WhatsApp Status & Instagram Stories.",
            owner_checklist=[
                "Message 5 nearby office admins / gated society coordinators with a free tasting sample & corporate combo menu.",
                "Reply personally to every Google Maps & Zomato review using your locality keywords.",
                "Post a 4-slide Guest Love Carousel on Instagram showcasing real reviews & happy tables.",
            ],
        ),
        WeeklyPlan(
            week_number=4,
            theme=f"Festival / Event Anchor ({event_hook}) & Pre-Order Revenue",
            primary_objective=f"Lock in advance UPI pre-orders/bookings for '{event_hook}' before competitors start advertising.",
            signature_promo=f"48-Hour VIP Early Bird for '{event_hook}' — Priority slots & complimentary festive add-on via WhatsApp.",
            slow_day_tactic="Hand out weekend bounce-back coupons valid only on next month's slow days.",
            upsell_or_bundle=f"Pre-paid '{event_hook}' Family/Group Feast Box featuring '{hero_1}' + '{hero_2}'.",
            owner_checklist=[
                f"Send VIP WhatsApp early-access invite for '{event_hook}' 10 days before the date.",
                "Audit your Swiggy/Zomato/OTA commission statement vs. Week 1 to see cash saved via direct orders.",
                "Lock in your winning slow-day combo inside NURTURE's Weekly Autopilot.",
            ],
        ),
    ]

    return ThirtyDayStrategy(
        north_star_goal=(
            f"Fill {slow_str} capacity by 25%, shift 30%+ of repeat {ctx['middlemen']} guests to 0%-fee direct "
            f"WhatsApp + UPI orders, and lift average bill to {format_indian_currency(profile.average_check * 1.12, profile.currency)}."
        ),
        core_campaign_hook=(
            f"Make {profile.name} the favourite local ritual in {profile.location} — celebrated for '{hero_1}', "
            f"zero middleman markups when ordering direct, and genuine Indian hospitality."
        ),
        slow_day_recovery_playbook=[
            f"Never run margin-killing 40% aggregator discounts — run high-value direct combos: {ctx['slow_bundle']}.",
            f"Post a fresh WhatsApp Business Status + Broadcast every {DAYS_OF_WEEK[(DAYS_OF_WEEK.index(first_slow) - 1) % 7] if first_slow in DAYS_OF_WEEK else 'Monday'} at 4 PM.",
            f"Partner with 3 nearby gated societies / offices in {profile.location} for exclusive {slow_str} neighbour perks.",
            "Give every weekend guest a 'Midweek Return Treat' card at bill settlement.",
        ],
        weekly_roadmap=weeks,
        estimated_monthly_impact=(
            f"Adding +{extra_per_day} {ctx['unit']} per slow day across {slow_day_count} slow day(s)/week "
            f"adds ~{format_indian_currency(monthly_lift, profile.currency)}/month in direct revenue — PLUS "
            f"20-30% saved on every order shifted away from {ctx['middlemen']}."
        ),
    )


def generate_demo_calendar(
    profile: BusinessProfile,
    strategy: ThirtyDayStrategy,
    days: int = 14,
) -> PromoCalendar:
    ctx = _venue_context(profile)
    is_hinglish = "hinglish" in profile.copy_language.lower()
    hero_1 = profile.signature_items[0] if profile.signature_items else "House Signature"
    hero_2 = profile.signature_items[1] if len(profile.signature_items) > 1 else hero_1
    hero_3 = profile.signature_items[2] if len(profile.signature_items) > 2 else hero_1
    slow_str = " & ".join(profile.slow_days) if profile.slow_days else "Tuesday & Wednesday"
    first_slow = profile.slow_days[0] if profile.slow_days else "Tuesday"
    city_raw = profile.location.split(",")[0].split("-")[0].strip()
    city_tag = _slug_tag(city_raw)
    brand_tag = _slug_tag(profile.name)
    event_hook = (
        profile.upcoming_events.split(",")[0].strip()
        if profile.upcoming_events
        else "Festive & IPL Specials"
    )

    social_platforms = [
        p for p in profile.channels if p in ("Instagram", "YouTube Shorts", "Facebook", "TikTok")
    ] or ["Instagram", "YouTube Shorts"]

    if is_hinglish:
        templates = [
            {
                "pillar": "Hero Crave / Sizzle",
                "format": "Instagram Reel / YT Short (12-15s)",
                "hook": f"Bhai, {city_raw} mein isse better {hero_1} kahin nahi milega! 🔥",
                "caption": (
                    f"Freshly made in {profile.location} — ek baar {hero_1} + {hero_2} try karo at {profile.name}, "
                    f"phir har week aane ka mann karega! 😍\n\n"
                    f"Direct WhatsApp pe order/book karo — zero app markup, full pyaar. Link in bio!"
                ),
                "visual": f"Slow-motion steam/pour close-up of '{hero_1}' in natural daylight + first bite reaction.",
                "cta": "Tag your foodie gang & WhatsApp us via bio link!",
                "time": "12:15 PM",
                "promo": "Hero Item Spotlight",
            },
            {
                "pillar": "Slow-Day Ritual Promo",
                "format": "Carousel (4 Slides) + WhatsApp Status",
                "hook": f"Weekend ka wait kyun? {slow_str} ka sabse best plan sorted! ✨",
                "caption": (
                    f"Zero bheed, full sukoon, aur hamara locals-only {ctx['slow_bundle']} sirf {slow_str} ko! "
                    f"'{hero_1}' + '{hero_2}' ke saath midweek mood set karo at {profile.name}, {profile.location}.\n\n"
                    f"Counter pe bolo 'MIDWEEK' ya WhatsApp DM karo!"
                ),
                "visual": f"Slide 1 bold Hinglish headline; Slide 2 '{hero_1}'; Slide 3 '{hero_2}'; Slide 4 direct WhatsApp & timings.",
                "cta": f"Save karo & {first_slow} ka plan abhi lock karo!",
                "time": "4:30 PM",
                "promo": f"{slow_str} Locals Ritual",
            },
            {
                "pillar": "Direct Order / Commission Escape",
                "format": "Owner Face-to-Camera Reel (20s)",
                "hook": "Small business owners ke liye ek honest baat — skip the 30% app fees! 🙏",
                "caption": (
                    f"Jab aap {profile.name} se direct WhatsApp + UPI pe order ya book karte ho, "
                    f"aapko milta hai lower price + free VIP treat, aur humara chhota local team grow hota hai. "
                    f"Vocal for Local in {profile.location}! 🇮🇳"
                ),
                "visual": "Friendly owner/chef holding fresh parcel or smiling in courtyard — authentic, unscripted vibe.",
                "cta": "Save our WhatsApp number from bio for direct 0%-fee orders!",
                "time": "6:30 PM",
                "promo": "Order Direct & Save",
            },
            {
                "pillar": "Behind the Kitchen & Craft",
                "format": "ASMR Prep Reel (15s)",
                "hook": f"Subah prep hour at {profile.name} — asli freshness yahan se shuru hoti hai! 👨‍🍳",
                "caption": (
                    f"No shortcuts, no stale stock — har din fresh '{hero_2}' aur '{hero_3}' tayaar hota hai "
                    f"aapke liye in {profile.location}. Aaj shaam milte hain!"
                ),
                "visual": "Crisp ASMR clips: spices sizzling / coffee pouring / fresh baking tray coming out.",
                "cta": "Comment your all-time favourite order below!",
                "time": "11:00 AM",
                "promo": "Brand Trust",
            },
            {
                "pillar": "Weekend / IPL / Festival Buzz",
                "format": "High-Energy Reel (12s)",
                "hook": f"Is weekend {profile.location} ka sabse tasty adda — {profile.name}! 🎉",
                "caption": (
                    f"Family dinner ho ya doston ke saath chill — '{hero_1}' aur {event_hook} aapka wait kar raha hai! "
                    f"Prime tables jaldi fill ho jaati hain, WhatsApp pe pehle book kar lo."
                ),
                "visual": "Fast upbeat cuts: sizzling plates, clinking glasses/kulhads, happy crowd.",
                "cta": f"{ctx['action_verb']} via bio link!",
                "time": "5:00 PM",
                "promo": event_hook,
            },
            {
                "pillar": "Social Proof & Google Reviews",
                "format": "Review Graphic + Story Poll",
                "hook": f"\"Best spot in {profile.location} — 10/10 vibe & taste!\" ⭐⭐⭐⭐⭐",
                "caption": (
                    f"Dil se thank you {city_raw}! Aapke pyaar aur 5-star Google reviews se hi humara din banta hai. "
                    f"Next visit pe '{hero_3}' zaroor try karna!"
                ),
                "visual": "Warm venue shot with real 5-star Google Maps review card overlay.",
                "cta": "DM 'VIP' for our Locals Club midweek surprise!",
                "time": "7:00 PM",
                "promo": "VIP List Growth",
            },
        ]
    else:
        templates = [
            {
                "pillar": "Hero Crave / Sizzle",
                "format": "Instagram Reel / YT Short (12-18s)",
                "hook": f"POV: Fresh {hero_1} just landed on your table at {profile.name}...",
                "caption": (
                    f"Crafted fresh every day in {profile.location} — our {hero_1} paired with {hero_2} "
                    f"is why locals keep coming back. {profile.usp or 'Authentic ingredients, zero shortcuts.'}\n\n"
                    f"{ctx['action_verb']} via link in bio (0% third-party markup)."
                ),
                "visual": f"Slow-motion close-up of '{hero_1}' steam/pour/plating in natural window light.",
                "cta": "Tag who you're bringing this week & tap bio link!",
                "time": "12:15 PM",
                "promo": "Hero Item Spotlight",
            },
            {
                "pillar": "Slow-Day Ritual Promo",
                "format": "Carousel (4 Slides) + WhatsApp Status",
                "hook": f"Skip the weekend rush — meet our {slow_str} Locals Ritual in {city_raw}.",
                "caption": (
                    f"Why wait for Sunday? Every {slow_str}, enjoy our {ctx['slow_bundle']} featuring '{hero_1}' "
                    f"at {profile.name}, {profile.location}. Unhurried hospitality & direct-guest perks!\n\n"
                    f"Mention code MIDWEEK at checkout or on WhatsApp."
                ),
                "visual": f"Slide 1 clean headline; Slide 2 '{hero_1}'; Slide 3 '{hero_2}'; Slide 4 timings & WhatsApp details.",
                "cta": f"Save this post & claim your {first_slow} spot!",
                "time": "4:30 PM",
                "promo": f"{slow_str} Locals Ritual",
            },
            {
                "pillar": "Direct Order / Commission Escape",
                "format": "Owner Face-to-Camera Reel (20s)",
                "hook": f"A quick request from an independent {city_raw} small business owner...",
                "caption": (
                    f"Aggregators like {ctx['middlemen']} charge small independent venues 20-32% per order. "
                    f"When you order or book directly on WhatsApp + UPI with {profile.name}, you save money, "
                    f"get a complimentary VIP perk, and directly support our local team in {profile.location}."
                ),
                "visual": "Warm, genuine 20-second clip of the owner/chef welcoming guests from the venue.",
                "cta": "Tap our WhatsApp link in bio to order/book direct!",
                "time": "6:30 PM",
                "promo": "Order Direct & Save",
            },
            {
                "pillar": "Behind the Craft & Team",
                "format": "Vertical Prep Video (15s)",
                "hook": f"Inside morning prep at {profile.name} before doors open in {profile.location}.",
                "caption": (
                    f"Real taste starts hours before service. Watch our kitchen/crew prepare fresh '{hero_2}' "
                    f"and '{hero_3}' from scratch. Come say hello this week!"
                ),
                "visual": "Handheld ASMR clips of fresh prep, sizzling spices/espresso pour, smiling staff.",
                "cta": "Tell us your go-to order in the comments!",
                "time": "11:00 AM",
                "promo": "Brand Affinity",
            },
            {
                "pillar": "Festival / IPL / Weekend Anticipation",
                "format": "High-Energy Reel (12s)",
                "hook": f"Your weekend plans in {profile.location}, officially sorted.",
                "caption": (
                    f"Prime slots fill quickly on {' & '.join(profile.peak_days) if profile.peak_days else 'weekends'}! "
                    f"Treat your family & friends to '{hero_1}' + '{hero_2}' — and don't miss {event_hook}."
                ),
                "visual": "Upbeat beat-synced cuts of signature offerings, warm lighting, and happy guests.",
                "cta": f"{ctx['action_verb']} before prime slots fill up!",
                "time": "5:00 PM",
                "promo": event_hook,
            },
            {
                "pillar": "Social Proof & Google Reviews",
                "format": "Photo Carousel + 5-Star Review Overlay",
                "hook": f"\"Hands down our favourite spot in {profile.location}!\" ⭐⭐⭐⭐⭐",
                "caption": (
                    f"Grateful for every local guest who shares kind words on Google Maps! "
                    f"Have you joined our free WhatsApp Locals Club for secret {first_slow} perks yet?"
                ),
                "visual": "Candid venue shot with clean 5-star Google review quote overlay + hero close-up.",
                "cta": "DM 'VIP' or tap bio link to join our free WhatsApp Club.",
                "time": "7:00 PM",
                "promo": "VIP List Growth",
            },
        ]

    posts: list[CalendarPost] = []
    post_schedule_offsets = [d for d in range(1, days + 1) if (d % 7) != 0]
    for idx, day_offset in enumerate(post_schedule_offsets):
        if len(posts) >= max(5, int(days * 0.72)):
            break
        tpl = templates[idx % len(templates)]
        week_num = min(4, ((day_offset - 1) // 7) + 1)
        dow = DAYS_OF_WEEK[(day_offset - 1) % 7]
        platform = social_platforms[idx % len(social_platforms)]
        is_stay = "hotel" in profile.venue_type.lower() or "homestay" in profile.venue_type.lower()
        hashtags = [
            brand_tag,
            city_tag,
            f"{city_tag}Stay" if is_stay else f"{city_tag}Foodies",
            f"{city_tag}Eats" if not is_stay else "#IncredibleIndia",
            "#VocalForLocal",
            "#SupportLocalIndia",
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
            f"{len(posts)} India-tuned posts ({profile.copy_language}) across {days} days (~5 posts/week) "
            f"for {', '.join(social_platforms)} + WhatsApp Status — takes under 90 minutes/week on a smartphone."
        ),
        content_pillars=[
            "Hero Crave / Sizzle",
            "Slow-Day Ritual Promo",
            "Direct Order / Commission Escape",
            "Behind the Craft & Team",
            "Festival / IPL / Weekend Buzz",
        ],
        seasonal_tie_ins=[
            t.strip() for t in profile.upcoming_events.split(",") if t.strip()
        ]
        or ["IPL Match Nights", "Monsoon Specials", "Festive Family Hampers"],
        posts=posts,
    )


def generate_demo_retention(
    profile: BusinessProfile, strategy: ThirtyDayStrategy
) -> RetentionSuite:
    ctx = _venue_context(profile)
    is_hinglish = "hinglish" in profile.copy_language.lower()
    hero_1 = profile.signature_items[0] if profile.signature_items else "our signature favourite"
    hero_2 = (
        profile.signature_items[1]
        if len(profile.signature_items) > 1
        else "a house-special treat"
    )
    slow_str = " & ".join(profile.slow_days) if profile.slow_days else "Tuesday & Wednesday"
    first_slow = profile.slow_days[0] if profile.slow_days else "Tuesday"
    event_hook = (
        profile.upcoming_events.split(",")[0].strip()
        if profile.upcoming_events
        else "our upcoming Festive Special"
    )
    avg = profile.average_check
    cur = profile.currency

    wa_slow_body = (
        (
            f"Namaste {{first_name}}! 🙏 Is {first_slow} ko {profile.name} ({profile.location}) mein "
            f"hamare Locals VIP Club ke liye special perk hai: {ctx['slow_bundle']} featuring {hero_1} + "
            f"complimentary {hero_2} on the house! Bas 'YES' reply karo ya bill ke time ye message dikhao. "
            f"Direct WhatsApp + UPI = zero extra app charges!"
        )
        if is_hinglish
        else (
            f"Namaste {{first_name}}! 🙏 Saving a few favourite spots for our Locals VIP Club this {first_slow} "
            f"at {profile.name}, {profile.location}. Come enjoy our {ctx['slow_bundle']} featuring {hero_1} — "
            f"plus a complimentary {hero_2} on the house when you reply 'COUNT ME IN' or show this message. "
            f"Valid {slow_str} (direct dine-in / WhatsApp + UPI orders only)!"
        )
    )

    campaigns = [
        RetentionCampaign(
            name=f"{first_slow} WhatsApp VIP Flash Invite",
            channel="WhatsApp",
            trigger_type="Weekly Automated Slow-Day Fill (Free Broadcast List)",
            target_segment="Opted-in Local Regulars & Nearby Residents",
            send_timing=f"24 hours before {first_slow} at 4:00 PM IST",
            subject_or_preview=f"Locals-only {first_slow} treat at {profile.name}",
            message_body=wa_slow_body,
            offer_mechanic=f"Complimentary upgrade with {ctx['slow_bundle']} (protects menu margins)",
            expected_redemption_rate="14% - 22% on active Indian WhatsApp Broadcast lists",
            estimated_revenue_lift=f"~{format_indian_currency(avg * 16, cur)} per blast (per 100 contacts)",
        ),
        RetentionCampaign(
            name="Skip App Commissions — Direct WhatsApp + UPI Switch",
            channel="WhatsApp",
            trigger_type="After First Delivery / OTA Stay",
            target_segment=f"Recent {ctx['middlemen']} Guests",
            send_timing="3 days after first order/stay at 11:30 AM IST",
            subject_or_preview=f"Save on your next {profile.name} order (0% platform fees!)",
            message_body=(
                f"Hi {{first_name}}! Thank you for trying {profile.name} in {profile.location}. "
                f"Quick tip for next time: ordering/booking directly with us on this WhatsApp number (pay easily via UPI) "
                f"saves you platform markups AND unlocks a complimentary {hero_2} with {hero_1}! "
                f"Just message 'DIRECT' anytime you're craving us."
            ),
            offer_mechanic="Zero middleman markup + complimentary signature pairing on first direct order",
            expected_redemption_rate="20% - 30% direct conversion of repeat buyers",
            estimated_revenue_lift=f"Saves 20-30% commission (~{format_indian_currency(avg * 25 * 0.25, cur)}/month saved per 25 orders)",
        ),
        RetentionCampaign(
            name="48-Hour Post-Visit Thank You & Google Maps Review",
            channel="SMS",
            trigger_type="2 Days After Visit / Checkout",
            target_segment="Recent Happy Guests",
            send_timing="48 hours post-visit at 11:00 AM IST",
            subject_or_preview=f"Thank you for visiting {profile.name}!",
            message_body=(
                f"Namaste {{first_name}}, thank you for visiting {profile.name} in {profile.location}! "
                f"A quick 10-second Google Maps review helps our independent local team hugely: {{review_link}}. "
                f"P.S. Mention code BACKSOON on any {first_slow} this month for a VIP treat with {hero_1}!"
            ),
            offer_mechanic="Google Maps SEO review boost + midweek bounce-back incentive",
            expected_redemption_rate="12% - 18% review + repeat conversion",
            estimated_revenue_lift=f"~{format_indian_currency(avg * 18, cur)}/month in repeat local visits",
        ),
        RetentionCampaign(
            name=f"Festival & Event VIP Early Access — {event_hook}",
            channel="WhatsApp",
            trigger_type="10 Days Before Indian Festival / IPL / Long Weekend",
            target_segment="All VIP Broadcast Regulars & Corporate Contacts",
            send_timing="10 days prior at 10:30 AM IST",
            subject_or_preview=f"[VIP 48h Early Access] {event_hook} at {profile.name}",
            message_body=(
                f"Namaste {{first_name}}! ✨ Before we announce {event_hook} on Instagram, "
                f"our WhatsApp VIP family gets 48-hour early booking priority at {profile.name}.\n\n"
                f"Featuring {hero_1}, {hero_2}, and limited-edition festive touches crafted in {profile.location}. "
                f"Reply with your date & group size to block your slot with easy UPI confirmation!"
            ),
            offer_mechanic="Priority festive/match-night slots with advance UPI booking (zero discounting)",
            expected_redemption_rate="18% - 25% among regulars",
            estimated_revenue_lift=f"~{format_indian_currency(avg * 25, cur)} in pre-booked festive revenue",
        ),
        RetentionCampaign(
            name="We Miss You — 45-Day Lapsed Regular Win-Back",
            channel="Email",
            trigger_type="No Visit / Order in 45 Days",
            target_segment="Past Guests & Corporate Clients",
            send_timing="Thursday at 11:00 AM IST",
            subject_or_preview=f"Your favourite {hero_1} misses you at {profile.name}!",
            message_body=(
                f"Namaste {{first_name}},\n\n"
                f"It's been a little while since we last hosted you at {profile.name} in {profile.location}!\n\n"
                f"This week our kitchen/team is featuring fresh {hero_1} alongside {hero_2}, plus gearing up for {event_hook}. "
                f"Show code WELCOMEBACK on any {slow_str} for a complimentary chef's pairing on the house.\n\n"
                f"Book or order direct on WhatsApp: {{booking_link}}\n\n"
                f"Warm regards,\nThe {profile.name} Team"
            ),
            offer_mechanic="Warm hospitality check-in + midweek complimentary pairing",
            expected_redemption_rate="8% - 12% win-back rate",
            estimated_revenue_lift=f"~{format_indian_currency(avg * 14, cur)}/month recovered",
        ),
    ]

    return RetentionSuite(
        retention_philosophy=(
            f"In India, WhatsApp is opened 10x more than email and costs ₹0 with WhatsApp Business Broadcast Lists. "
            f"By capturing guest numbers during peak {' & '.join(profile.peak_days) if profile.peak_days else 'weekend'} rush "
            f"and accepting 0%-fee UPI direct payments, {profile.name} owns its customer base without paying {ctx['middlemen']} forever."
        ),
        list_building_tactics=[
            f"UPI + Counter Standee: 'Join {profile.name} WhatsApp VIP Club — Unlock {first_slow} Treats & Direct 0%-Fee Orders.'",
            f"Staple a printed Direct-Order slip (generated free in NURTURE) onto every {ctx['middlemen']} parcel or room key folder.",
            "Post daily fresh visuals on WhatsApp Business Status (free, seen by regulars who saved your number).",
            "Share a monthly RWA / gated-society WhatsApp menu in 3-5 nearby residential apartments.",
        ],
        campaigns=campaigns,
    )


def generate_demo_diy_toolkit(profile: BusinessProfile) -> DIYGrowthToolkit:
    ctx = _venue_context(profile)
    hero_1 = profile.signature_items[0] if profile.signature_items else "your signature dish"
    slow_str = " & ".join(profile.slow_days) if profile.slow_days else "Tuesday & Wednesday"
    first_slow = profile.slow_days[0] if profile.slow_days else "Tuesday"

    zero_cost_stack = [
        FreeToolReplacement(
            category="Delivery & OTA Commission Bleed",
            paid_tool_replaced=f"{ctx['middlemen']} (18%–32% per order)",
            typical_monthly_cost="₹25,000 – ₹1,50,000 / mo",
            free_alternative="WhatsApp Business Catalog + Direct UPI (0% MDR) + Porter/Dunzo/Own Rider",
            how_to_use_for_venue=f"Convert repeat {profile.location} guests to direct WhatsApp orders using NURTURE's printable bag inserts.",
        ),
        FreeToolReplacement(
            category="Digital Marketing Agency",
            paid_tool_replaced="Local Social Media / Marketing Agency",
            typical_monthly_cost="₹20,000 – ₹60,000 / mo",
            free_alternative="NURTURE (100% Free Offline Engine or Local Ollama / Gemini Free Tier)",
            how_to_use_for_venue=f"Generate weekly {slow_str} plans, Hinglish/English Reels calendars, and festive promos in 2 minutes.",
        ),
        FreeToolReplacement(
            category="Paid CRM & SMS Blasts",
            paid_tool_replaced="Paid Hospitality CRM / Bulk SMS / WhatsApp API SaaS",
            typical_monthly_cost="₹4,000 – ₹15,000 / mo",
            free_alternative="WhatsApp Business App (Free) + Labels + Broadcast Lists + Google Sheets",
            how_to_use_for_venue=f"Save opted-in regulars with Labels ('VIP', 'Midweek') and send 1 weekly {first_slow} invite for ₹0.",
        ),
        FreeToolReplacement(
            category="Graphic Design & Print Flyers",
            paid_tool_replaced="Freelance Designer / Canva Pro",
            typical_monthly_cost="₹3,000 – ₹15,000 / mo",
            free_alternative="Canva Free + NURTURE Built-In Printable Standee & Bag-Slip Generator",
            how_to_use_for_venue="Print A5 counter standees and 4-up bag inserts straight from any browser (Ctrl+P -> PDF) for ₹0.",
        ),
        FreeToolReplacement(
            category="Social Media Scheduling",
            paid_tool_replaced="Hootsuite / Later / Buffer Pro",
            typical_monthly_cost="₹2,500 – ₹10,000 / mo",
            free_alternative="Meta Business Suite (100% Free)",
            how_to_use_for_venue=f"Schedule all Instagram & Facebook posts for {profile.name} every Sunday in 20 minutes.",
        ),
        FreeToolReplacement(
            category="Local SEO & Discovery",
            paid_tool_replaced="Paid Local SEO / JustDial / Aggregator Ads",
            typical_monthly_cost="₹8,000 – ₹25,000 / mo",
            free_alternative="Google Business Profile (Google Maps India — 100% Free)",
            how_to_use_for_venue=f"Post 2 fresh smartphone photos weekly & reply to every review with '{profile.location}' keywords.",
        ),
    ]

    micro_lessons = [
        OwnerMicroLesson(
            title="Stop Losing 30% to Swiggy/Zomato/OTAs — The Direct WhatsApp + UPI Playbook",
            skill_area="Commission Escape",
            duration_minutes=6,
            why_it_matters=(
                f"If you do ₹2,00,000/month on {ctx['middlemen']} at 28% commission, you lose ₹6,72,000 every year. "
                "Converting even 35% of repeat regulars to direct WhatsApp + UPI keeps ₹2,00,000+ cash in your pocket."
            ),
            step_by_step=[
                "Treat Swiggy/Zomato/OTAs ONLY as customer discovery—never as your repeat-order channel.",
                "Print 4-up Direct-Order Slips from NURTURE Tab 5 and staple one onto every outgoing parcel/bill.",
                "Offer a genuine win-win: zero platform price markup + a small free item when ordering on WhatsApp + UPI.",
                "Save every direct buyer's number in WhatsApp Business under Label 'Direct VIP' and post weekly Statuses.",
            ],
            practice_exercise=f"Download & print 10 Direct-Order Slips from NURTURE Tab 5 and attach them to tonight's orders for {profile.name}.",
        ),
        OwnerMicroLesson(
            title="Why Value Combos Beat 40%-Off Aggregator Discounts Every Time",
            skill_area="Profit-First Pricing",
            duration_minutes=5,
            why_it_matters=(
                "Deep flat discounts eat 50-70% of your net profit and attract one-time deal hunters. "
                "A high-perceived-value combo (free chai/starter/dessert costing ₹25-₹60) feels generous while protecting cash."
            ),
            step_by_step=[
                f"Pick your high-margin hero item ('{hero_1}') as the full-price anchor.",
                "Bundle a low-cost, high-margin add-on (chai, mocktail, starter, or late checkout) worth under 10% of the bill.",
                f"Offer the combo exclusively on {slow_str} so weekend margins stay at 100%.",
                "Verify exact profit per bill in NURTURE's Free Margin Calculator before printing any offer.",
            ],
            practice_exercise="Test a 25% discount vs. a free ₹40 add-on inside NURTURE's Offer Margin Calculator right now.",
        ),
        OwnerMicroLesson(
            title="Win 'Near Me' Searches on Google Maps India for ₹0",
            skill_area="Free Local SEO",
            duration_minutes=5,
            why_it_matters=(
                f"Thousands of locals in {profile.location} search 'best {profile.venue_type.lower()} near me' on Google Maps every week. "
                "Active profiles with recent photos and owner replies rank at the top completely free."
            ),
            step_by_step=[
                "Add your direct WhatsApp/menu link, exact pin, parking/veg-nonveg attributes, and clear menu photos on Google Business Profile.",
                "Upload 2 smartphone photos every week (fresh dishes, warm lighting, smiling staff).",
                "Reply to every single review within 48 hours using NURTURE's Free Review Reply Studio.",
                "Place a small 'Loved it? Rate us on Google Maps' QR card near the billing counter.",
            ],
            practice_exercise=f"Reply to your 3 latest Google Maps reviews using NURTURE Tab 5 and upload 2 fresh photos of '{hero_1}'.",
        ),
        OwnerMicroLesson(
            title="Turn Indian Festivals, IPL Nights & Gated Societies Into Predictable Sales",
            skill_area="Community & Seasonal Growth",
            duration_minutes=6,
            why_it_matters=(
                "India has massive built-in celebration peaks—IPL, Navratri, Diwali, Holi, Eid, Rakhi, Monsoon, and Long Weekends. "
                "Announcing pre-orders 10 days early to WhatsApp VIPs & apartment RWA groups locks in guaranteed cash."
            ),
            step_by_step=[
                "Pick 1 upcoming festival or IPL/weekend hook from NURTURE's Indian Calendar 14 days ahead.",
                "Create a simple Pre-Order Family Feast Box or Group Package with advance UPI booking.",
                "Share a crisp 1-image menu + UPI/WhatsApp link in 3-5 nearby gated apartment groups & your VIP Broadcast.",
                "Close pre-orders 24 hours early so kitchen prep has zero wastage.",
            ],
            practice_exercise=f"Plan 1 pre-order combo for your next festival or weekend in {profile.location} and draft its WhatsApp invite.",
        ),
    ]

    return DIYGrowthToolkit(
        empowerment_summary=(
            f"Built for India's independent F&B and hospitality owners: you do not need a ₹40,000/month agency "
            f"or permanent 30% app commissions to grow {profile.name}. Combine NURTURE with WhatsApp Business, "
            f"0%-fee UPI, and Google Maps to keep your hard-earned profits inside your business."
        ),
        estimated_monthly_savings="₹55,000 – ₹1,85,000 / month saved vs. agencies, SaaS & app commissions",
        zero_cost_stack=zero_cost_stack,
        micro_lessons=micro_lessons,
    )
