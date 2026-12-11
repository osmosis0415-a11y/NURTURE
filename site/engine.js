/* NURTURE v1.1 — India Community Edition Pure Client-Side Engine (100% Free, Zero Sign-In) */
(function (global) {
  "use strict";

  const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

  const VENUE_TYPES = [
    "Family Restaurant / Casual Dining",
    "Cafe / Chai & Coffee House",
    "Cloud Kitchen / Tiffin & Delivery",
    "Bakery / Mithai & Patisserie",
    "Pub / Microbrewery / Lounge",
    "Boutique Hotel / Homestay / Resort",
    "QSR / Street-Food Kitchen",
  ];

  const BRAND_VOICES = [
    "Warm Indian Hospitality (Athithi Devo Bhava)",
    "Friendly Hinglish & Youthful",
    "Upscale & Refined",
    "Artisanal & Craft-Focused",
    "Cozy & Heritage Boutique",
  ];

  const COPY_LANGUAGES = [
    "Indian English",
    "Hinglish (English + Hindi Vibe)",
  ];

  const DEFAULT_VENUES = [
    {
      id: "spice-route-hyd",
      name: "Spice Route Kitchen",
      venueType: "Family Restaurant / Casual Dining",
      location: "Hyderabad - Jubilee Hills",
      targetAudience: "Local families, IT professionals from HITEC City, and weekend biryani & grill lovers",
      signatureItems: [
        "Handi Hyderabadi Dum Biryani",
        "Guntur Gongura Chicken Starter",
        "Irani Chai & Osmania Biscuit Platter",
        "Smoked Paneer Tikka Masala",
      ],
      slowDays: ["Tuesday", "Wednesday"],
      peakDays: ["Friday", "Saturday", "Sunday"],
      averageCheck: 850,
      currency: "₹",
      monthlyBudget: 18000,
      brandVoice: "Warm Indian Hospitality (Athithi Devo Bhava)",
      copyLanguage: "Indian English",
      usp: "Slow-cooked copper-handi recipes, zero artificial colours, and warm family courtyard seating",
      upcomingEvents: "IPL Match Screening Nights, Festive Family Feast Boxes, Diwali Catering Pre-Orders",
      whatsappNumber: "+919848012345",
      upiId: "spiceroutekitchen@okaxis",
    },
    {
      id: "filter-crumb-blr",
      name: "Filter & Crumb Cafe",
      venueType: "Cafe / Chai & Coffee House",
      location: "Bengaluru - Indiranagar",
      targetAudience: "Startup founders, remote workers, college students, and weekend brunch groups",
      signatureItems: [
        "Chikmagalur Filter Kaapi Cold Brew",
        "Twice-Baked Cardamom Pistachio Croissant",
        "Ghee Podi Avocado Sourdough Toast",
        "Masala Chai Basque Cheesecake",
      ],
      slowDays: ["Tuesday", "Thursday"],
      peakDays: ["Saturday", "Sunday"],
      averageCheck: 480,
      currency: "₹",
      monthlyBudget: 15000,
      brandVoice: "Friendly Hinglish & Youthful",
      copyLanguage: "Hinglish (English + Hindi Vibe)",
      usp: "Single-estate Chikmagalur beans roasted weekly, fresh bakes at 7 AM, and power-socket coworking tables",
      upcomingEvents: "Monsoon Filter Kaapi & Bake Combos, Diwali Artisanal Gift Hampers, Weekend Latte Art Jams",
      whatsappNumber: "+919900112233",
      upiId: "filterandcrumb@okhdfcbank",
    },
    {
      id: "banyan-jaipur",
      name: "The Banyan Courtyard Homestay",
      venueType: "Boutique Hotel / Homestay / Resort",
      location: "Jaipur - C-Scheme",
      targetAudience: "Weekend road-trippers from Delhi-NCR, heritage travellers, and midweek workcation guests",
      signatureItems: [
        "Heritage Jharokha Courtyard Suite",
        "Rooftop Dal Baati & Sunset Kulhad Chai Experience",
        "Midweek Workcation 3-Night Direct Stay Package",
      ],
      slowDays: ["Monday", "Tuesday", "Wednesday"],
      peakDays: ["Friday", "Saturday", "Sunday"],
      averageCheck: 5200,
      currency: "₹",
      monthlyBudget: 25000,
      brandVoice: "Cozy & Heritage Boutique",
      copyLanguage: "Indian English",
      usp: "14-room restored haveli with lush banyan garden, home-cooked Rajasthani breakfast, and 0% direct-booking surcharge",
      upcomingEvents: "Long Weekend Getaways, Winter Heritage Season, Holi & Diwali Courtyard Celebrations",
      whatsappNumber: "+919829054321",
      upiId: "banyancourtyard@okicici",
    },
  ];

  function escHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function formatMoney(amount, currency) {
    const cur = currency || "₹";
    const num = Number(amount) || 0;
    if (cur !== "₹") {
      return cur + Math.round(num).toLocaleString("en-US");
    }
    const rounded = Math.round(num);
    const sign = rounded < 0 ? "-" : "";
    const s = String(Math.abs(rounded));
    if (s.length <= 3) return `${sign}₹${s}`;
    const last3 = s.slice(-3);
    let rest = s.slice(0, -3);
    const parts = [];
    while (rest.length > 2) {
      parts.unshift(rest.slice(-2));
      rest = rest.slice(0, -2);
    }
    if (rest) parts.unshift(rest);
    return `${sign}₹${parts.join(",")},${last3}`;
  }

  function slugTag(text) {
    const cleaned = String(text || "").replace(/[^a-zA-Z0-9]+/g, "");
    return cleaned ? "#" + cleaned : "#VocalForLocal";
  }

  function venueContext(v) {
    const vt = (v.venueType || "").toLowerCase();
    if (vt.includes("hotel") || vt.includes("homestay") || vt.includes("resort")) {
      return {
        unit: "room nights",
        visitNoun: "stay",
        actionVerb: "Book direct on WhatsApp",
        slowBundle: "Midweek Workcation Deal: Stay 2 Nights, Get Free Breakfast + Late Checkout (0% OTA Fee)",
        extraPerDay: 3,
        middlemen: "MakeMyTrip, Goibibo & Booking.com",
        isStay: true,
      };
    }
    if (vt.includes("cafe") || vt.includes("chai") || vt.includes("coffee")) {
      return {
        unit: "chai/coffee & snack orders",
        visitNoun: "chai/coffee break",
        actionVerb: "Drop in or WhatsApp pre-order",
        slowBundle: "Midweek Chai/Kaapi + Fresh Bake Combo (Save vs. Swiggy/Zomato)",
        extraPerDay: 22,
        middlemen: "Swiggy & Zomato",
        isStay: false,
      };
    }
    if (vt.includes("bakery") || vt.includes("mithai")) {
      return {
        unit: "box orders & counter visits",
        visitNoun: "sweet/bake order",
        actionVerb: "Pre-order direct on WhatsApp",
        slowBundle: "Midweek Family Assortment Box (Buy 3 Signature Bakes/Sweets, Get 1 Free)",
        extraPerDay: 18,
        middlemen: "Swiggy & Zomato",
        isStay: false,
      };
    }
    if (vt.includes("pub") || vt.includes("brewery") || vt.includes("lounge")) {
      return {
        unit: "table tabs",
        visitNoun: "evening out",
        actionVerb: "Reserve a table on WhatsApp",
        slowBundle: "Midweek Corporate Gang Deal (2 Craft Drinks + 1 Signature Starter)",
        extraPerDay: 14,
        middlemen: "Zomato Gold & EazyDiner",
        isStay: false,
      };
    }
    if (vt.includes("cloud") || vt.includes("tiffin") || vt.includes("qsr") || vt.includes("street")) {
      return {
        unit: "direct orders",
        visitNoun: "meal order",
        actionVerb: "Order direct via WhatsApp + UPI",
        slowBundle: "Zero-Commission Direct Meal Combo (Free Drink/Dessert via WhatsApp + UPI)",
        extraPerDay: 24,
        middlemen: "Swiggy & Zomato",
        isStay: false,
      };
    }
    return {
      unit: "covers / family tables",
      visitNoun: "dinner / lunch",
      actionVerb: "Book a table or order direct on WhatsApp",
      slowBundle: "Midweek Family Feast Pairing (Signature Main + Complimentary Starter/Dessert)",
      extraPerDay: 15,
      middlemen: "Swiggy, Zomato & Dineout",
      isStay: false,
    };
  }

  function buildWhatsAppLink(phone, message) {
    let digits = String(phone || "").replace(/\D+/g, "");
    if (digits.length === 10) digits = "91" + digits;
    const msg = encodeURIComponent(String(message || "").trim());
    return digits ? `https://wa.me/${digits}?text=${msg}` : `https://wa.me/?text=${msg}`;
  }

  function buildUpiLink(upiId, payeeName, amount, note) {
    const vpa = String(upiId || "").trim() || "yourbusiness@okaxis";
    const params = [
      "pa=" + encodeURIComponent(vpa),
      "pn=" + encodeURIComponent(String(payeeName || "Local Business").trim()),
      "cu=INR",
      "tn=" + encodeURIComponent(String(note || "Direct Order").trim()),
    ];
    if (amount && Number(amount) > 0) params.push("am=" + Number(amount).toFixed(2));
    return "upi://pay?" + params.join("&");
  }

  function generateStrategyPack(v, calendarDays) {
    const days = calendarDays || 14;
    const ctx = venueContext(v);
    const items = (v.signatureItems && v.signatureItems.length) ? v.signatureItems : ["House Signature Special"];
    const hero1 = items[0];
    const hero2 = items[1] || "House Special Pairing";
    const hero3 = items[2] || hero1;
    const slowDays = (v.slowDays && v.slowDays.length) ? v.slowDays : ["Tuesday", "Wednesday"];
    const peakDays = (v.peakDays && v.peakDays.length) ? v.peakDays : ["Friday", "Saturday", "Sunday"];
    const slowStr = slowDays.join(" & ");
    const firstSlow = slowDays[0];
    const peakStr = peakDays.join(" & ");
    const cur = v.currency || "₹";
    const avg = Number(v.averageCheck) || 650;
    const monthlyLift = ctx.extraPerDay * slowDays.length * 4 * avg;
    const eventHook = (v.upcomingEvents || "IPL & Festive Specials").split(",")[0].trim() || "Upcoming Festive Special";
    const isHinglish = (v.copyLanguage || "").toLowerCase().includes("hinglish");
    const cityRaw = (v.location || "India").split(",")[0].split("-")[0].trim();
    const cityTag = slugTag(cityRaw);
    const brandTag = slugTag(v.name);

    const budgetAllocation = (Number(v.monthlyBudget) || 0) <= 0
      ? [
          { label: "Instagram Reels & Local Food Creators (Barter)", pct: 40 },
          { label: "WhatsApp Business Broadcasts + UPI Direct Orders", pct: 35 },
          { label: "Google Maps (GBP) & In-Store Standees", pct: 25 },
        ]
      : [
          { label: "Organic Reels & Local Foodie Creators (Barter)", pct: 25 },
          { label: "Hyper-Local 3–4km Instagram / WhatsApp Ads", pct: 35 },
          { label: "WhatsApp Direct Orders & VIP Repeat Broadcasts", pct: 25 },
          { label: "Table Standees, Bag Inserts & Print", pct: 15 },
        ];

    const diagnostic = {
      executiveSummary: `${v.name} (${v.venueType} in ${v.location}) enjoys healthy demand on ${peakStr}, unlocking two immediate high-cash opportunities: filling ${slowStr} capacity and shifting repeat ${ctx.middlemen} guests onto 0%-commission direct WhatsApp + UPI ordering/booking. Leading with '${hero1}' can unlock an estimated ${formatMoney(monthlyLift, cur)}/month in extra ${ctx.unit}.`,
      positioning: `For ${v.targetAudience} in ${v.location}, ${v.name} is the trusted local ${v.venueType.toLowerCase()} known for ${v.usp || hero1}, delivering warm Indian hospitality and unbeatable value when guests dine or order direct.`,
      strengths: [
        `Crave-worthy hero items led by '${hero1}' and '${hero2}' built for Instagram Reels & word-of-mouth.`,
        `Authentic local positioning in ${v.location} with strong repeat potential across families & offices.`,
        `Peak ${peakStr} volume that can grow your free WhatsApp VIP Broadcast list every week.`,
      ],
      growthLeaks: [
        `Paying 18%–32% commissions to ${ctx.middlemen} on repeat guests who already know your brand.`,
        `Under-used capacity on ${slowStr} while rent, electricity, and staff salaries stay fixed.`,
        "Guests pay via UPI and leave without joining your free WhatsApp VIP Club or leaving a Google Maps review.",
      ],
      quickWins48h: [
        `Print 10 counter standees (free in Tab 6) with your WhatsApp VIP link + 0%-fee UPI perk for ${slowStr}.`,
        `Staple a 'Skip 30% App Fees — Order Direct on WhatsApp' slip (Tab 5) onto every ${ctx.middlemen} parcel/bill.`,
        `Upload 3 fresh natural-light photos of '${hero1}' to Google Maps (Google Business Profile) with '${v.location}'.`,
      ],
      budgetAllocation,
      kpis: [
        { metric: `${slowStr} ${ctx.unit} Lift`, baseline: "Current midweek avg", target: `+${ctx.extraPerDay} per slow day (+25%)`, track: "Daily POS / Petpooja / register tally" },
        { metric: "Direct WhatsApp + UPI Shift", baseline: `Mostly ${ctx.middlemen}`, target: "30%+ repeat orders at 0% commission", track: "WhatsApp Business Labels ('Direct VIP')" },
        { metric: "Average Bill / ADR Lift", baseline: formatMoney(avg, cur), target: `${formatMoney(avg * 1.12, cur)} (+12%)`, track: "Signature combo attachment rate" },
        { metric: "Google Maps Reviews", baseline: "Current rating", target: "+30 genuine local 5-star reviews", track: "Google Business Profile (Free)" },
      ],
    };

    const strategy = {
      northStar: `Fill ${slowStr} capacity by 25%, shift 30%+ repeat ${ctx.middlemen} guests to 0%-fee WhatsApp + UPI direct orders, and grow average bill toward ${formatMoney(avg * 1.12, cur)}.`,
      campaignHook: `Make ${v.name} the go-to local ritual in ${v.location} — famous for '${hero1}', zero app markups when ordering direct, and genuine Indian hospitality.`,
      estimatedImpact: `Adding +${ctx.extraPerDay} ${ctx.unit} per slow day across ${slowDays.length} slow day(s)/week adds ~${formatMoney(monthlyLift, cur)}/month — PLUS 20–30% saved on every order shifted off ${ctx.middlemen}.`,
      slowDayPlaybook: [
        `Skip margin-killing 40% aggregator discounts — run high-perceived-value direct combos: ${ctx.slowBundle}.`,
        `Send 1 warm WhatsApp Broadcast + Status 24 hours before ${firstSlow} at 4 PM IST (₹0 cost).`,
        `Share a crisp menu flyer in 3–5 nearby apartment RWA / MyGate / office groups in ${v.location}.`,
        `Hand weekend guests a '${firstSlow} Return Treat' slip at bill settlement.`,
      ],
      weeks: [
        {
          week: 1,
          theme: "WhatsApp VIP Club, 0%-Fee UPI Setup & Hero Spotlight",
          objective: `Capture happy guests onto your free WhatsApp Business list and spotlight '${hero1}'.`,
          promo: `Locals VIP Club: Message 'VIP' on WhatsApp for a free '${hero2}' perk on your next ${firstSlow} ${ctx.visitNoun}.`,
          slowTactic: `Launch a recurring '${firstSlow} Locals Ritual' built around ${ctx.slowBundle}.`,
          upsell: `Brief staff to recommend '${hero1}' + '${hero2}' as the House Favourite Combo.`,
          checklist: [
            "Set up free WhatsApp Business Greeting Message + Labels ('VIP', 'Direct Order', 'Corporate').",
            "Print 15 Counter Standees & 40 Direct-Order Slips directly from NURTURE (₹0 designer cost).",
            `Film 3 raw 12-second smartphone Reels of '${hero1}' in natural daylight.`,
            `Update Google Maps (GBP) photos, timings, and WhatsApp direct link for ${v.location}.`,
          ],
        },
        {
          week: 2,
          theme: `${slowStr} Recovery & Swiggy/Zomato/OTA Commission Escape`,
          objective: `Boost ${slowStr} cash flow and move repeat ${ctx.middlemen} buyers to direct WhatsApp + UPI.`,
          promo: `${ctx.slowBundle} — Direct / Dine-In Exclusive on ${slowStr}.`,
          slowTactic: `Send a 24-hour WhatsApp VIP flash invite before ${firstSlow} afternoon.`,
          upsell: "Highlight 0% platform markup + free signature pairing when paying direct via UPI.",
          checklist: [
            "Staple 4-up Direct-Order Slips onto 100% of delivery parcels or checkout folders.",
            `Invite 4 local micro food-creators in ${v.location} (3k–20k followers) on barter for midweek Reels.`,
            `Test a tight 3–4 km Click-to-WhatsApp Reel ad around ${v.location} (₹300–₹500/day on slow days only).`,
          ],
        },
        {
          week: 3,
          theme: "Gated Society / Office Partnerships & Google Maps Review Push",
          objective: "Win steady recurring orders from nearby apartments, IT parks, and colleges.",
          promo: `Neighbour & Office Perk: Show office ID or apartment group screenshot on ${slowStr} for a free '${hero2}'.`,
          slowTactic: "Post 1 neat WhatsApp menu card in 5 nearby apartment RWA / society groups.",
          upsell: "Introduce a limited-batch 'Chef's Secret Midweek Special' teased only on WhatsApp Status.",
          checklist: [
            "Deliver tasting samples + corporate combo card to 5 nearby offices or gated society coordinators.",
            "Reply personally to every Google Maps & Zomato review using NURTURE Tab 5.",
            "Publish a 4-slide Guest Love Carousel on Instagram featuring real 5-star reviews.",
          ],
        },
        {
          week: 4,
          theme: `Festival / Event Anchor (${eventHook}) & Advance UPI Pre-Orders`,
          objective: `Lock in advance UPI pre-orders/bookings for '${eventHook}' before competitors advertise.`,
          promo: `48-Hour VIP Early Bird for '${eventHook}' — priority slots & festive treat via WhatsApp.`,
          slowTactic: "Include a bounce-back card on weekend bills valid only on next month's slow days.",
          upsell: `Pre-paid '${eventHook}' Family/Group Feast Box featuring '${hero1}' + '${hero2}'.`,
          checklist: [
            `Send VIP WhatsApp early-access invite for '${eventHook}' 10 days ahead.`,
            "Compare this month's Swiggy/Zomato/OTA commission bill vs. last month to measure cash saved.",
            "Keep your top-performing slow-day combo running every week automatically.",
          ],
        },
      ],
    };

    const postTemplates = isHinglish
      ? [
          {
            pillar: "Hero Crave / Sizzle",
            format: "Instagram Reel / YT Short (12–15s)",
            hook: `Bhai, ${cityRaw} mein isse better ${hero1} kahin nahi milega! 🔥`,
            caption: `Freshly made in ${v.location} — ek baar ${hero1} + ${hero2} try karo at ${v.name}, phir har week aane ka mann karega! 😍\n\nDirect WhatsApp pe order/book karo — zero app markup, full pyaar!`,
            visual: `Slow-motion steam/pour close-up of '${hero1}' in natural window light + first-bite reaction.`,
            cta: "Tag your foodie gang & tap our WhatsApp link in bio!",
            time: "12:15 PM IST",
            promo: "Hero Spotlight",
          },
          {
            pillar: "Slow-Day Ritual Promo",
            format: "Carousel (4 Slides) + WhatsApp Status",
            hook: `Weekend ka wait kyun? ${slowStr} ka sabse best plan sorted! ✨`,
            caption: `Zero bheed, full sukoon, aur hamara locals-only ${ctx.slowBundle} sirf ${slowStr} ko! '${hero1}' + '${hero2}' ke saath midweek mood set karo at ${v.name}, ${v.location}.\n\nCounter pe bolo 'MIDWEEK' ya WhatsApp DM karo!`,
            visual: `Slide 1 bold Hinglish hook; Slide 2 '${hero1}'; Slide 3 '${hero2}'; Slide 4 direct WhatsApp & timings.`,
            cta: `Save karo & ${firstSlow} ka plan abhi lock karo!`,
            time: "4:30 PM IST",
            promo: `${slowStr} Ritual`,
          },
          {
            pillar: "Commission Escape / Direct Order",
            format: "Owner Face-to-Camera Reel (20s)",
            hook: "Small business owners ke liye ek honest baat — skip the 30% app fees! 🙏",
            caption: `Jab aap ${v.name} se direct WhatsApp + UPI pe order ya book karte ho, aapko milta hai lower price + free VIP treat, aur humara local team grow hota hai. Vocal for Local in ${v.location}! 🇮🇳`,
            visual: "Friendly owner/chef holding fresh parcel or smiling in the venue — authentic, unscripted.",
            cta: "Save our WhatsApp number from bio for 0%-fee direct orders!",
            time: "6:30 PM IST",
            promo: "Order Direct & Save",
          },
          {
            pillar: "Behind the Kitchen & Craft",
            format: "ASMR Prep Reel (15s)",
            hook: `Subah prep hour at ${v.name} — asli freshness yahan se shuru hoti hai! 👨‍🍳`,
            caption: `No shortcuts, no stale stock — har din fresh '${hero2}' aur '${hero3}' tayaar hota hai aapke liye in ${v.location}. Aaj shaam milte hain!`,
            visual: "Crisp ASMR clips: spices sizzling / filter coffee pouring / fresh baking tray coming out.",
            cta: "Comment your all-time favourite item below!",
            time: "11:00 AM IST",
            promo: "Brand Trust",
          },
          {
            pillar: "Festival / IPL / Weekend Buzz",
            format: "High-Energy Reel (12s)",
            hook: `Is weekend ${v.location} ka sabse tasty adda — ${v.name}! 🎉`,
            caption: `Family dinner ho ya doston ke saath chill — '${hero1}' aur ${eventHook} aapka wait kar raha hai! Prime slots jaldi fill ho jaati hain, WhatsApp pe pehle book kar lo.`,
            visual: "Upbeat beat-synced cuts: sizzling plates, clinking glasses/kulhads, happy crowd.",
            cta: `${ctx.actionVerb} via bio link!`,
            time: "5:00 PM IST",
            promo: eventHook,
          },
          {
            pillar: "Social Proof & Google Reviews",
            format: "Review Graphic + Story Poll",
            hook: `"Best spot in ${v.location} — 10/10 vibe & taste!" ⭐⭐⭐⭐⭐`,
            caption: `Dil se thank you ${cityRaw}! Aapke pyaar aur 5-star Google Maps reviews se hi humara din banta hai. Next visit pe '${hero3}' zaroor try karna!`,
            visual: "Warm venue photo with clean 5-star Google Maps review card overlay.",
            cta: "DM 'VIP' for our Locals Club midweek surprise!",
            time: "7:00 PM IST",
            promo: "VIP List Growth",
          },
        ]
      : [
          {
            pillar: "Hero Crave / Sizzle",
            format: "Instagram Reel / YT Short (12–18s)",
            hook: `POV: Fresh ${hero1} just landed on your table at ${v.name}...`,
            caption: `Crafted fresh every day in ${v.location} — our ${hero1} paired with ${hero2} is why locals keep coming back. ${v.usp || "Authentic ingredients, zero shortcuts."}\n\n${ctx.actionVerb} via bio link (0% third-party markup).`,
            visual: `Slow-motion close-up of '${hero1}' steam/pour/plating in natural daylight.`,
            cta: "Tag who you're bringing this week & tap bio link!",
            time: "12:15 PM IST",
            promo: "Hero Spotlight",
          },
          {
            pillar: "Slow-Day Ritual Promo",
            format: "Carousel (4 Slides) + WhatsApp Status",
            hook: `Skip the weekend rush — meet our ${slowStr} Locals Ritual in ${cityRaw}.`,
            caption: `Why wait for Sunday? Every ${slowStr}, enjoy our ${ctx.slowBundle} featuring '${hero1}' at ${v.name}, ${v.location}. Unhurried hospitality & direct-guest perks!\n\nMention code MIDWEEK at checkout or on WhatsApp.`,
            visual: `Slide 1 clean headline; Slide 2 '${hero1}'; Slide 3 '${hero2}'; Slide 4 WhatsApp & timings.`,
            cta: `Save this post & claim your ${firstSlow} spot!`,
            time: "4:30 PM IST",
            promo: `${slowStr} Ritual`,
          },
          {
            pillar: "Commission Escape / Direct Order",
            format: "Owner Face-to-Camera Reel (20s)",
            hook: `A quick request from an independent ${cityRaw} small business owner...`,
            caption: `Aggregators like ${ctx.middlemen} charge small independent venues 20–32% per order. When you order or book directly on WhatsApp + UPI with ${v.name}, you save money, get a free VIP perk, and directly support our local team in ${v.location}.`,
            visual: "Warm, genuine 20-second clip of the owner/chef welcoming guests from the venue.",
            cta: "Tap our WhatsApp link in bio to order/book direct!",
            time: "6:30 PM IST",
            promo: "Order Direct & Save",
          },
          {
            pillar: "Behind the Craft & Team",
            format: "Vertical Prep Video (15s)",
            hook: `Inside morning prep at ${v.name} before doors open in ${v.location}.`,
            caption: `Real taste starts hours before service. Watch our kitchen/crew prepare fresh '${hero2}' and '${hero3}' from scratch. Come say hello this week!`,
            visual: "Handheld ASMR clips of fresh prep, sizzling spices/coffee pour, smiling staff.",
            cta: "Tell us your go-to order in the comments!",
            time: "11:00 AM IST",
            promo: "Brand Affinity",
          },
          {
            pillar: "Festival / IPL / Weekend Buzz",
            format: "High-Energy Reel (12s)",
            hook: `Your weekend plans in ${v.location}, officially sorted.`,
            caption: `Prime slots fill quickly on ${peakStr}! Treat your family & friends to '${hero1}' + '${hero2}' — and don't miss ${eventHook}.`,
            visual: "Upbeat beat-synced cuts of signature offerings, warm lighting, and happy guests.",
            cta: `${ctx.actionVerb} before prime slots fill up!`,
            time: "5:00 PM IST",
            promo: eventHook,
          },
          {
            pillar: "Social Proof & Google Reviews",
            format: "Photo Carousel + 5-Star Review Overlay",
            hook: `"Hands down our favourite spot in ${v.location}!" ⭐⭐⭐⭐⭐`,
            caption: `Grateful for every local guest who shares kind words on Google Maps! Have you joined our free WhatsApp Locals Club for secret ${firstSlow} perks yet?`,
            visual: "Candid venue shot with clean 5-star Google review quote overlay + hero close-up.",
            cta: "DM 'VIP' or tap bio link to join our free WhatsApp Club.",
            time: "7:00 PM IST",
            promo: "VIP List Growth",
          },
        ];

    const platforms = ["Instagram", "YouTube Shorts", "WhatsApp Status"];
    const posts = [];
    const targetPosts = Math.max(6, Math.round(days * 0.72));
    for (let d = 1; d <= days && posts.length < targetPosts; d++) {
      if (d % 7 === 0) continue;
      const idx = posts.length;
      const tpl = postTemplates[idx % postTemplates.length];
      posts.push({
        dayOffset: d,
        weekNumber: Math.min(4, Math.floor((d - 1) / 7) + 1),
        dayOfWeek: DAYS[(d - 1) % 7],
        platform: platforms[idx % platforms.length],
        format: tpl.format,
        pillar: tpl.pillar,
        hook: tpl.hook,
        caption: tpl.caption,
        visual: tpl.visual,
        cta: tpl.cta,
        time: tpl.time,
        promo: tpl.promo,
        hashtags: [
          brandTag,
          cityTag,
          ctx.isStay ? `${cityTag}Stay` : `${cityTag}Foodies`,
          ctx.isStay ? "#IncredibleIndia" : `${cityTag}Eats`,
          "#VocalForLocal",
          "#SupportLocalIndia",
        ],
      });
    }

    const waSlow = isHinglish
      ? `Namaste {first_name}! 🙏 Is ${firstSlow} ko ${v.name} (${v.location}) mein hamare Locals VIP Club ke liye special perk hai: ${ctx.slowBundle} featuring ${hero1} + complimentary ${hero2} on the house! Bas 'YES' reply karo ya bill ke time ye message dikhao. Direct WhatsApp + UPI = zero extra app charges!`
      : `Namaste {first_name}! 🙏 Saving a few favourite spots for our Locals VIP Club this ${firstSlow} at ${v.name}, ${v.location}. Enjoy our ${ctx.slowBundle} featuring ${hero1} — plus a complimentary ${hero2} on the house when you reply 'COUNT ME IN' or show this message. Valid ${slowStr}!`;

    const retention = {
      philosophy: `In India, WhatsApp is opened 10x more than email and costs ₹0 with WhatsApp Business Broadcast Lists. Capturing guest numbers during peak ${peakStr} rush and accepting 0%-fee UPI payments lets ${v.name} own its customers without paying ${ctx.middlemen} forever.`,
      listTactics: [
        `Place a printed Counter Standee (Tab 6): "Join ${v.name} WhatsApp VIP Club — Unlock ${firstSlow} Treats & 0%-Fee Direct Orders."`,
        `Staple a 4-up Direct-Order Slip (Tab 5) onto every ${ctx.middlemen} parcel or room key folder.`,
        "Post daily fresh dish/courtyard clips on WhatsApp Business Status (₹0 reach to saved regulars).",
        `Share 1 clean monthly menu flyer in 3–5 nearby gated apartment RWA groups in ${v.location}.`,
      ],
      campaigns: [
        {
          name: `${firstSlow} WhatsApp VIP Flash Invite`,
          channel: "WhatsApp",
          trigger: "Weekly Slow-Day Fill (Free Broadcast List)",
          segment: "Opted-in Local Regulars",
          timing: `24 hours before ${firstSlow} at 4:00 PM IST`,
          offer: `Complimentary upgrade with ${ctx.slowBundle}`,
          lift: `~${formatMoney(avg * 16, cur)} per blast (per 100 contacts)`,
          body: waSlow,
        },
        {
          name: "Skip App Commissions — Direct WhatsApp + UPI Switch",
          channel: "WhatsApp",
          trigger: `After First ${ctx.middlemen} Order / Stay`,
          segment: "Recent Aggregator / OTA Guests",
          timing: "3 days after visit/order at 11:30 AM IST",
          offer: "0% platform markup + free signature pairing on first direct order",
          lift: `Saves ~${formatMoney(avg * 25 * 0.25, cur)}/month per 25 shifted orders`,
          body: `Hi {first_name}! Thank you for trying ${v.name} in ${v.location}. Quick tip for next time: ordering/booking directly with us on WhatsApp (pay easily via UPI) saves you platform markups AND unlocks a complimentary ${hero2} with ${hero1}! Just message 'DIRECT' anytime.`,
        },
        {
          name: "48-Hour Post-Visit Thank You & Google Maps Review",
          channel: "WhatsApp / SMS",
          trigger: "2 Days After Visit / Checkout",
          segment: "Recent Happy Guests",
          timing: "48 hours post-visit at 11:00 AM IST",
          offer: "Google Maps SEO boost + midweek bounce-back treat",
          lift: `~${formatMoney(avg * 18, cur)}/month in repeat local visits`,
          body: `Namaste {first_name}, thank you for visiting ${v.name} in ${v.location}! A quick 10-second Google Maps review helps our independent local team hugely: {google_review_link}. P.S. Mention code BACKSOON on any ${firstSlow} this month for a VIP treat with ${hero1}!`,
        },
        {
          name: `Festival & Event VIP Early Access — ${eventHook}`,
          channel: "WhatsApp",
          trigger: "10 Days Before Indian Festival / IPL / Long Weekend",
          segment: "All VIP Broadcast Regulars & Corporate Contacts",
          timing: "10 days prior at 10:30 AM IST",
          offer: "Priority festive/match slots with advance UPI confirmation",
          lift: `~${formatMoney(avg * 25, cur)} in pre-booked festive revenue`,
          body: `Namaste {first_name}! ✨ Before we announce ${eventHook} on Instagram, our WhatsApp VIP family gets 48-hour early booking priority at ${v.name}. Featuring ${hero1} & ${hero2} crafted fresh in ${v.location}. Reply with your date & group size to block your slot via UPI!`,
        },
        {
          name: "We Miss You — 45-Day Lapsed Regular Win-Back",
          channel: "Email / WhatsApp",
          trigger: "No Visit / Order in 45 Days",
          segment: "Past Regulars & Corporate Clients",
          timing: "Thursday at 11:00 AM IST",
          offer: "Warm hospitality check-in + midweek chef's pairing",
          lift: `~${formatMoney(avg * 14, cur)}/month recovered`,
          body: `Namaste {first_name},\n\nIt's been a little while since we last hosted you at ${v.name} in ${v.location}! This week we're featuring fresh ${hero1} alongside ${hero2}, plus gearing up for ${eventHook}. Show code WELCOMEBACK on any ${slowStr} for a complimentary pairing on the house.\n\nWarm regards,\nThe ${v.name} Team`,
        },
      ],
    };

    const zeroCostStack = [
      { category: "Delivery & OTA Commissions", replaces: `${ctx.middlemen} (20%–32%)`, cost: "₹25,000 – ₹1,50,000/mo", free: "WhatsApp Business Catalog + Direct UPI (0% MDR) + Own/Local Rider", how: `Shift repeat ${v.location} guests using NURTURE's printable bag inserts.` },
      { category: "Digital Marketing Agency", replaces: "Local Agency Retainer", cost: "₹20,000 – ₹60,000/mo", free: "NURTURE (100% Free Forever, Zero Sign-In)", how: `Build ${slowStr} plans, Hinglish/English calendars & festive promos in 2 mins.` },
      { category: "Paid CRM & Bulk SMS", replaces: "Paid Hospitality CRM / SMS SaaS", cost: "₹4,000 – ₹15,000/mo", free: "WhatsApp Business App (Free) + Labels + Broadcast Lists", how: `Tag regulars ('VIP', 'Midweek') and send 1 weekly ${firstSlow} invite for ₹0.` },
      { category: "Designers & Print Flyers", replaces: "Freelance Designer / Canva Pro", cost: "₹3,000 – ₹15,000/mo", free: "Canva Free + NURTURE Printable Standee & Slip Builders", how: "Print A5 counter standees & 4-up bag inserts via browser Ctrl+P for ₹0." },
      { category: "Social Media Scheduler", replaces: "Hootsuite / Later / Buffer", cost: "₹2,500 – ₹10,000/mo", free: "Meta Business Suite (100% Free)", how: `Batch-schedule Instagram & Facebook posts for ${v.name} every Sunday.` },
      { category: "Local SEO & Discovery", replaces: "Paid Directory / Aggregator Ads", cost: "₹8,000 – ₹25,000/mo", free: "Google Business Profile (Google Maps India — 100% Free)", how: `Upload 2 fresh photos weekly & reply to every review with '${v.location}'.` },
    ];

    const microLessons = [
      {
        id: "lesson-commission",
        title: "Stop Losing 30% to Swiggy/Zomato/OTAs — The WhatsApp + UPI Playbook",
        skill: "Commission Escape",
        mins: 6,
        why: `At ₹2,00,000/month on ${ctx.middlemen} (28% fee), you lose ₹6,72,000/year. Shifting just 35% of repeat buyers to WhatsApp + 0%-fee UPI keeps ₹2,00,000+ cash in your business.`,
        steps: [
          "Treat aggregators ONLY as discovery — never as your permanent repeat-order channel.",
          "Print 4-up Direct-Order Slips from Tab 5 and staple one onto every parcel or checkout bill.",
          "Offer zero platform markup + a low-cost complimentary treat on direct WhatsApp + UPI orders.",
          "Save direct buyers under WhatsApp Business Label 'Direct VIP' and update WhatsApp Status daily.",
        ],
        exercise: `Print 10 Direct-Order Slips from Tab 5 and attach them to tonight's outgoing orders at ${v.name}.`,
      },
      {
        id: "lesson-combos",
        title: "Why Value Combos Beat 40%-Off Aggregator Discounts Every Time",
        skill: "Profit-First Pricing",
        mins: 5,
        why: "Flat 30–40% discounts destroy net profit and attract one-time deal hunters. A complimentary ₹35–₹60 add-on with full-price spend feels generous while protecting margins.",
        steps: [
          `Keep '${hero1}' at full menu price as your anchor item.`,
          "Pair it with a low-cost, high-margin add-on (chai, starter, dessert, or late checkout).",
          `Restrict the combo strictly to ${slowStr} so weekend profits stay untouched.`,
          "Verify profit per bill in NURTURE's Free Margin Calculator (Tab 6) before printing.",
        ],
        exercise: "Run the Free Margin Calculator in Tab 6 to compare a 25% discount vs. a free add-on combo.",
      },
      {
        id: "lesson-maps",
        title: "Rank Top on Google Maps India 'Near Me' Searches for ₹0",
        skill: "Free Local SEO",
        mins: 5,
        why: `Locals in ${v.location} search Google Maps daily before dining or booking. Active profiles with weekly photos and owner replies rank above paid ads — for free.`,
        steps: [
          "Verify pin location, timings, phone/WhatsApp link, and clear menu photos on Google Business Profile.",
          "Upload 2 real smartphone photos every week (steaming food, warm ambience, smiling team).",
          "Reply to every single review within 48 hours using Tab 5's Free Review Reply Studio.",
          "Keep a small 'Loved it? Rate us on Google Maps' card near the billing counter.",
        ],
        exercise: `Reply to your last 3 Google Maps reviews using Tab 5 and upload 2 photos of '${hero1}'.`,
      },
      {
        id: "lesson-festivals",
        title: "Turn IPL Nights, Indian Festivals & Apartment RWAs Into Advance UPI Cash",
        skill: "Community & Seasonal Growth",
        mins: 6,
        why: "IPL, Monsoon, Navratri, Diwali, Holi, Eid, and Long Weekends drive massive group orders. Taking advance UPI pre-orders 10 days early eliminates kitchen wastage.",
        steps: [
          "Pick the next occasion from Tab 5's Indian Festival & IPL Playbook 14 days early.",
          "Bundle a simple Family/Group Pre-Order Box with 100% advance UPI booking.",
          "Share 1 clean flyer in 3–5 nearby gated apartment RWA groups & your WhatsApp VIP Broadcast.",
          "Close pre-orders 24 hours ahead so prep is calm and zero food is wasted.",
        ],
        exercise: `Draft 1 pre-order combo for your next festival or weekend in ${v.location}.`,
      },
    ];

    return { diagnostic, strategy, calendar: { posts, days }, retention, diy: { zeroCostStack, microLessons } };
  }

  function calcCommissionSavings(monthlyRev, commPct, convPct, perkPct, currency) {
    const monthlyLost = monthlyRev * (commPct / 100);
    const annualLost = monthlyLost * 12;
    const shifted = monthlyRev * (convPct / 100);
    const netMonthly = Math.max(0, shifted * (commPct / 100) - shifted * (perkPct / 100));
    const netAnnual = netMonthly * 12;
    return {
      monthlyLost,
      annualLost,
      netMonthly,
      netAnnual,
      summary: `Shifting just ${convPct}% of Swiggy/Zomato/OTA orders to direct WhatsApp + UPI saves net ${formatMoney(netMonthly, currency)}/month (${formatMoney(netAnnual, currency)}/year) — even after gifting a direct guest perk!`,
    };
  }

  function calcPromoMargin(basePrice, unitCost, discPct, bonusCost, extraUnits) {
    const normalProfit = Math.max(0, basePrice - unitCost);
    const normalPct = basePrice > 0 ? (normalProfit / basePrice) * 100 : 0;
    const discPrice = basePrice * (1 - discPct / 100);
    const discProfit = discPrice - unitCost;
    const discMarginPct = discPrice > 0 ? (discProfit / discPrice) * 100 : 0;
    const bundleProfit = basePrice - unitCost - bonusCost;
    const bundlePct = basePrice > 0 ? (bundleProfit / basePrice) * 100 : 0;
    const monthlyLift = bundleProfit * extraUnits * 4;
    let advice = "Value-Added Combo wins! You protect full menu pricing and keep higher profit on every bill.";
    if (discProfit <= 0) advice = "Warning: That flat discount loses money on every bill! Switch to a low-cost complimentary add-on.";
    else if (bundleProfit < discProfit) advice = "Both are profitable, though value combos protect brand value far better than discounts.";
    return { normalProfit, normalPct, discProfit, discMarginPct, bundleProfit, bundlePct, monthlyLift, advice };
  }

  function analyzeMenuMatrix(items) {
    const valid = items.filter((i) => i.name && i.price > 0);
    if (!valid.length) return { avgCm: 0, totalWeekly: 0, monthlyUpside: 0, rows: [] };
    const totalUnits = valid.reduce((s, i) => s + i.sold, 0);
    const totalWeekly = valid.reduce((s, i) => s + (i.price - i.cost) * i.sold, 0);
    const avgCm = totalUnits > 0 ? totalWeekly / totalUnits : valid.reduce((s, i) => s + (i.price - i.cost), 0) / valid.length;
    const popThresh = totalUnits > 0 ? (totalUnits / valid.length) * 0.7 : 1;
    let upsideWk = 0;

    const rows = valid.map((i) => {
      const cm = i.price - i.cost;
      const pct = (cm / i.price) * 100;
      const hiP = cm >= avgCm;
      const hiPop = i.sold >= popThresh;
      let category, action;
      if (hiP && hiPop) {
        category = "Star";
        action = "Highlight in Chef's Special box, feature in Instagram Reels & protect quality.";
        upsideWk += cm * i.sold * 0.08;
      } else if (!hiP && hiPop) {
        category = "Plowhorse";
        action = "Popular but lower margin: test +5–8% price tweak or bundle with high-margin drink/starter.";
        upsideWk += i.price * 0.06 * i.sold;
      } else if (hiP && !hiPop) {
        category = "Puzzle";
        action = "Hidden profit gem! Add crisp photo on Google/WhatsApp & make it your midweek combo hero.";
        upsideWk += cm * Math.max(3, Math.round(i.sold * 0.35));
      } else {
        category = "Dog";
        action = "Low margin & slow mover: remove to cut raw material wastage or replace with seasonal special.";
        upsideWk += Math.max(0, avgCm * 2);
      }
      return { ...i, cm, pct, category, action };
    });
    return { avgCm, totalWeekly, monthlyUpside: upsideWk * 4, rows };
  }

  function getIndianFestivals(v) {
    const hero1 = (v.signatureItems && v.signatureItems[0]) || "Signature Hero Item";
    const isStay = venueContext(v).isStay;
    return [
      { occasion: "IPL Cricket Season (Mar–May)", when: "7 days before opener", idea: isStay ? "Match-Night Weekend Stay + Rooftop Screening Package" : `IPL Powerplay Combo: '${hero1}' + 2 Drinks/Starters via Direct WhatsApp (0% app fee)`, hook: "Zero delivery surge — pre-book your family/gang box by 6:30 PM." },
      { occasion: "Monsoon Chai & Comfort (Jun–Sep)", when: "First week of rains", idea: isStay ? "Rainy-Day Midweek Workcation + Free Evening Kulhad Chai & Pakoras" : `Baarish Special: Hot Chai/Filter Kaapi + '${hero1}' Rainy Afternoon Combo (3–6 PM)`, hook: "Raining outside? Skip soggy app delays — warm direct delivery nearby." },
      { occasion: "Navratri & Dussehra (Sep–Oct)", when: "10 days prior", idea: isStay ? "Festive Family Getaway + Satvik Breakfast & Garba Transfers" : "Dedicated Satvik / No-Onion-No-Garlic Festive Thali & Late-Night Garba Combos", hook: "Pure kitchen-separated Navratri Thali pre-orders open on WhatsApp." },
      { occasion: "Diwali & Bhai Dooj (Oct–Nov)", when: "21 days (corporate) / 10 days (families)", idea: isStay ? "Diwali Long-Weekend Family Suite + Courtyard Diya Dinner" : `Artisanal Diwali Gift Hampers & Party Trays anchored around '${hero1}' (UPI advance)`, hook: "Corporate & apartment gifting discounts — taste-test samples available." },
      { occasion: "Holi, Eid & Long Weekends", when: "12 days prior", idea: isStay ? "3-Night Long-Weekend Direct Escape + Complimentary Sunset Dinner" : `Festive Family Feast Box / Thandai / Biryani Handi Pre-Order featuring '${hero1}'`, hook: "48-hour WhatsApp VIP Early Bird before Instagram announcement." },
    ];
  }

  function draftReviewReply(v, guestName, rating) {
    const guest = (guestName || "").trim() || "there";
    const hero1 = (v.signatureItems && v.signatureItems[0]) || "our signature favourites";
    const city = (v.location || "our city").split(",")[0].split("-")[0].trim();
    if (rating >= 4) {
      return {
        strategy: "Warm Indian hospitality + gentle repeat invite + Google Maps local SEO",
        reply: `Namaste ${guest}, thank you so much for the generous ${rating}-star review and for visiting ${v.name} in ${v.location}! Our small team puts a lot of heart into every detail, and your kind words truly made our day. Next time you're around ${city}, we'd love to welcome you back for ${hero1} — do say hello to the team!`,
        teamAction: "Share a screenshot in your staff WhatsApp group to appreciate the team and post it to Instagram Stories.",
      };
    }
    if (rating === 3) {
      return {
        strategy: "Respectful, accountable & inviting a 5-star second visit",
        reply: `Namaste ${guest}, thank you for visiting ${v.name} in ${v.location} and sharing your honest feedback. We're glad parts of your experience stood out, and we've shared your suggestions with our kitchen and service team today. We'd love a chance to earn all 5 stars on your next visit in ${city} — please ask for the manager when you drop in!`,
        teamAction: "Discuss the specific friction point during tomorrow's 5-minute pre-shift huddle.",
      };
    }
    return {
      strategy: "Calm empathy, zero defensiveness, move resolution offline to reassure future readers",
      reply: `Namaste ${guest}, thank you for bringing this to our attention, and I am sincerely sorry we did not meet the experience you expected at ${v.name}. As an independent ${v.venueType.toLowerCase()} in ${v.location}, every guest means a great deal to us. I have already reviewed this with our team so it does not repeat. Please reach out directly on WhatsApp or phone with your visit details so I can personally make this right.`,
      teamAction: "Check the shift/order log immediately, coach constructively, and prepare a personal goodwill recovery treat.",
    };
  }

  function getLocalAdBlueprint(v) {
    const hero1 = (v.signatureItems && v.signatureItems[0]) || "House Signature";
    const slowStr = (v.slowDays && v.slowDays.length ? v.slowDays : ["Tuesday", "Wednesday"]).join(" & ");
    const cur = v.currency || "₹";
    const budget = Math.max(6000, Number(v.monthlyBudget) || 15000);
    const metaDaily = Math.round((budget * 0.65) / 30);
    const googleDaily = Math.round((budget * 0.35) / 30);
    return {
      plan: `Self-managed ${formatMoney(budget, cur)}/month split (₹0 agency fee): 65% (${formatMoney(metaDaily, cur)}/day) on Click-to-WhatsApp Instagram Reels + 35% (${formatMoney(googleDaily, cur)}/day) on Google Maps / Local Search.`,
      meta: [
        ["Objective", "Click-to-WhatsApp Messages (highest ROI in India!) — avoid generic 'Boost Post'"],
        ["Geo-Radius", `Strict 3–4 km pin dropped directly on ${v.location}`],
        ["Schedule", `Heaviest 24 hours BEFORE slow days (${slowStr}), 11 AM – 9 PM IST`],
        ["Headline", `${v.name} • ${slowStr} Locals Special`],
        ["Ad Copy", `Craving authentic ${hero1} in ${v.location}? Visit ${v.name} or tap WhatsApp below to order/book direct with 0% aggregator markup — mention code MIDWEEK!`],
      ],
      google: [
        ["Campaign", "Local Search Intent Only (turn OFF Display & Search Partners to prevent wasted rupees)"],
        ["Keywords", `"${v.venueType.toLowerCase()} near me", "best ${v.venueType.toLowerCase()} ${v.location}", "${hero1.toLowerCase()} ${v.location.split("-")[0].trim()}"`],
        ["Negative Keywords", "jobs, vacancy, salary, recipe, franchise, wholesale, free, swiggy coupon"],
        ["Headline", `${v.name} — ${v.location} | Famous for ${hero1}`],
      ],
      guardrails: [
        "Rule 1: Only put ad budget behind a Reel that already got strong organic saves/shares.",
        `Rule 2: Pause any ad after 4–5 days if Cost-Per-WhatsApp-Message exceeds 10% of average bill (${formatMoney((v.averageCheck || 650) * 0.1, cur)}).`,
        "Rule 3: Turn OFF Meta 'Audience Network' and Google 'Display Network' — they waste small budgets on mobile games.",
        "Rule 4: Track spoken code 'MIDWEEK' or WhatsApp tag 'Ad Lead' — keep only ads returning 3x+ sales.",
      ],
    };
  }

  function renderPrintableStandeeHtml(v, headline, offer, code, waUrl, upiId) {
    const upiBlock = upiId ? `<div class="upi">0% Fee Direct UPI: <strong>${escHtml(upiId)}</strong> (GPay · PhonePe · Paytm)</div>` : "";
    return `<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8"/><title>${escHtml(v.name)} — Counter Standee</title>
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Newsreader:opsz,wght@6..72,500;6..72,600&display=swap" rel="stylesheet"/>
<style>@page{size:A5 portrait;margin:12mm}*{box-sizing:border-box}body{font-family:'Inter',system-ui,sans-serif;background:#F8F7F4;margin:0;padding:24px;display:flex;justify-content:center;color:#181715}
.card{width:148mm;min-height:192mm;background:#FFFFFF;border:1px solid #D4CFC6;border-top:4px solid #B44B27;border-radius:8px;padding:30px 26px;text-align:center;display:flex;flex-direction:column;justify-content:space-between}
.kicker{font-size:11px;font-weight:600;letter-spacing:.12em;text-transform:uppercase;color:#B44B27}
h1{font-family:'Newsreader',Georgia,serif;font-size:32px;font-weight:600;margin:8px 0 4px;letter-spacing:-0.01em}.loc{font-size:13px;color:#7C766E}
.hl{font-family:'Newsreader',Georgia,serif;font-size:22px;font-weight:600;color:#181715;margin:10px 0 8px}.det{font-size:14.5px;line-height:1.55;color:#4D4943;max-width:92%;margin:0 auto 14px}
.code{border:1px dashed #B44B27;background:#FDF4F0;border-radius:6px;padding:10px 20px;display:inline-block;margin:8px auto}.code small{font-size:10px;letter-spacing:.1em;color:#7C766E;display:block}.code strong{display:block;font-size:24px;letter-spacing:.12em;color:#181715;margin-top:2px}
.upi{margin-top:12px;font-size:12px;background:#F2F9F4;color:#166534;border:1px solid #CFE7D6;border-radius:6px;padding:7px 12px}
.cta{margin-top:14px;padding:12px 14px;background:#F8F7F4;border:1px solid #E5E2DC;border-radius:6px;font-size:11.5px;color:#4D4943;word-break:break-all}.foot{font-size:11px;color:#7C766E;margin-top:12px}
@media print{body{background:#fff;padding:0}.tip{display:none}}</style></head>
<body><div><div class="card"><div><div class="kicker">Locals VIP Club · Vocal For Local</div><h1>${escHtml(v.name)}</h1><div class="loc">${escHtml(v.location)}</div></div>
<div><div class="hl">${escHtml(headline)}</div><p class="det">${escHtml(offer)}</p><div class="code"><small>MENTION CODE AT BILLING</small><strong>${escHtml(code)}</strong></div>${upiBlock}</div>
<div><div class="cta"><strong style="color:#181715">Join Free on WhatsApp</strong><br/>${escHtml(waUrl)}</div><div class="foot">Thank you for supporting an independent Indian business.</div></div></div>
<p class="tip" style="text-align:center;font-size:12px;color:#7C766E;margin-top:10px">Press <strong>Ctrl+P</strong> (or Cmd+P) to print or Save as PDF.</p></div></body></html>`;
  }

  function renderPrintableSlipsHtml(v, perk, contact) {
    const isStay = venueContext(v).isStay;
    const badge = isStay ? "Book Direct · 0% OTA Fee" : "Order Direct · 0% App Markup";
    const title = isStay ? "Next Time, Book Directly on WhatsApp" : "Loved Your Meal? Order Direct Next Time";
    const sub = isStay
      ? "Portals like MakeMyTrip & Booking.com charge independent Indian homestays 18–25% commission. Book direct for best tariff & VIP perk:"
      : "Delivery apps take up to 30% from local kitchens and add platform fees. Order directly on WhatsApp & pay via UPI for:";
    const upiLine = v.upiId ? `<div><strong>UPI (0% Fee):</strong> ${escHtml(v.upiId)}</div>` : "";
    const card = `<div class="slip"><div class="tag">${escHtml(badge)}</div><h2>${escHtml(v.name)}</h2><h3>${escHtml(title)}</h3><p>${escHtml(sub)}</p><div class="perk">${escHtml(perk)}</div><div class="meta"><div><strong>Code:</strong> DIRECTVIP</div><div><strong>WhatsApp / Call:</strong> ${escHtml(contact)}</div>${upiLine}</div></div>`;
    return `<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8"/><title>${escHtml(v.name)} — Direct Order Slips</title>
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Newsreader:opsz,wght@6..72,600&display=swap" rel="stylesheet"/>
<style>@page{size:A4 portrait;margin:10mm}*{box-sizing:border-box}body{font-family:'Inter',system-ui,sans-serif;background:#F8F7F4;margin:0;padding:16px;color:#181715}
.grid{display:grid;grid-template-columns:1fr 1fr;gap:10mm;max-width:190mm;margin:0 auto}
.slip{background:#FFFFFF;border:1px dashed #B44B27;border-radius:8px;padding:16px;text-align:center}
.tag{font-size:10px;font-weight:700;text-transform:uppercase;letter-spacing:.09em;color:#B44B27;margin-bottom:4px}
h2{font-family:'Newsreader',Georgia,serif;margin:2px 0 4px;font-size:19px}h3{margin:0 0 8px;font-size:13px;font-weight:600;color:#4D4943}p{font-size:11.5px;line-height:1.45;color:#5C5852;margin:0 0 10px}
.perk{background:#FDF4F0;border:1px solid #F2D3C6;border-radius:6px;padding:8px 10px;font-size:12.5px;font-weight:600;color:#181715;margin-bottom:10px}
.meta{font-size:11px;color:#4D4943;line-height:1.5;word-break:break-all}@media print{body{background:#fff;padding:0}.tip{display:none}}</style></head>
<body><div class="grid">${card.repeat(4)}</div><p class="tip" style="text-align:center;font-size:12px;color:#7C766E;margin-top:12px">Press <strong>Ctrl+P</strong> to print 4 cards per A4 sheet and staple onto outgoing parcels or checkout folders.</p></body></html>`;
  }

  function renderPlaybookMarkdown(v, pack) {
    const lines = [
      `# NURTURE Marketing Playbook — ${v.name}`,
      `- **Venue:** ${v.venueType} • **Locality:** ${v.location} • **Style:** ${v.copyLanguage}`,
      `- **Slow Days:** ${(v.slowDays || []).join(", ")} • **Avg Bill:** ${formatMoney(v.averageCheck, v.currency)}`,
      "",
      "## 1. Business Diagnostic",
      pack.diagnostic.executiveSummary,
      "",
      `> **Positioning:** ${pack.diagnostic.positioning}`,
      "",
      "### 48-Hour Quick Wins",
      ...pack.diagnostic.quickWins48h.map((x) => `- [ ] ${x}`),
      "",
      "## 2. 30-Day Growth Roadmap",
      `- **North Star:** ${pack.strategy.northStar}`,
      `- **Estimated Monthly Impact:** ${pack.strategy.estimatedImpact}`,
      "",
    ];
    pack.strategy.weeks.forEach((w) => {
      lines.push(`### Week ${w.week}: ${w.theme}`);
      lines.push(`- **Objective:** ${w.objective}`);
      lines.push(`- **Signature Promo:** ${w.promo}`);
      lines.push(`- **Slow-Day Tactic:** ${w.slowTactic}`);
      w.checklist.forEach((c) => lines.push(`  - [ ] ${c}`));
      lines.push("");
    });
    lines.push("## 3. Social Media & Promo Calendar");
    pack.calendar.posts.forEach((p) => {
      lines.push(`### Day ${p.dayOffset} (${p.dayOfWeek}) — ${p.platform} | ${p.format}`);
      lines.push(`- **Hook:** ${p.hook}`);
      lines.push(`- **Visual:** ${p.visual}`);
      lines.push(`- **Caption:** ${p.caption}`);
      lines.push(`- **Hashtags:** ${p.hashtags.join(" ")}`);
      lines.push("");
    });
    lines.push("## 4. WhatsApp & Guest Retention Campaigns");
    pack.retention.campaigns.forEach((c) => {
      lines.push(`### [${c.channel}] ${c.name}`);
      lines.push(`- **Timing:** ${c.timing} | **Est. Lift:** ${c.lift}`);
      lines.push("```text\n" + c.body + "\n```");
      lines.push("");
    });
    return lines.join("\n");
  }

  function renderCalendarCsv(posts) {
    const q = (s) => '"' + String(s || "").replace(/"/g, '""') + '"';
    const header = ["Day", "Week", "DayOfWeek", "Platform", "Format", "Pillar", "BestTime", "Hook", "Caption", "VisualDirection", "CTA", "Hashtags"];
    const rows = posts.map((p) =>
      [p.dayOffset, p.weekNumber, p.dayOfWeek, p.platform, p.format, p.pillar, p.time, p.hook, p.caption, p.visual, p.cta, p.hashtags.join(" ")].map(q).join(",")
    );
    return [header.join(","), ...rows].join("\n");
  }

  global.NurtureEngine = {
    DAYS,
    VENUE_TYPES,
    BRAND_VOICES,
    COPY_LANGUAGES,
    DEFAULT_VENUES,
    escHtml,
    formatMoney,
    venueContext,
    buildWhatsAppLink,
    buildUpiLink,
    generateStrategyPack,
    calcCommissionSavings,
    calcPromoMargin,
    analyzeMenuMatrix,
    getIndianFestivals,
    draftReviewReply,
    getLocalAdBlueprint,
    renderPrintableStandeeHtml,
    renderPrintableSlipsHtml,
    renderPlaybookMarkdown,
    renderCalendarCsv,
  };
})(window);
