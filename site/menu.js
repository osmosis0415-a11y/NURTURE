/* NURTURE — Menu import & menu insights (runs fully in the browser, no server).
 *
 * Owners open their Petpooja / Zomato / Swiggy / any online menu on their phone,
 * Select All → Copy, and paste here. The parser finds categories, items, prices
 * and "Out of Stock" labels. Plain lists ("Masala Dosa - 90", "Tea,20") work too.
 */
(function () {
  "use strict";

  const PRICE_ONLY = /^(?:₹|rs\.?|inr)\s*([\d,]+(?:\.\d{1,2})?)\s*(?:\/-)?$/i;
  const INLINE_PRICE = /^(.{2,90}?)\s*(?:[-–:|,@]\s*)?(?:₹|rs\.?|inr)?\s*([\d,]{2,6}(?:\.\d{1,2})?)\s*(?:\/-)?$/i;
  const CATEGORY = /^([A-Za-z][A-Za-z0-9 &'’,.\/()-]{1,60}?)\s*\((\d{1,3})\)\s*$/;
  const NOISE = new Set([
    "view", "customisable", "customizable", "add", "add +", "+", "read more", "bestseller", "must try",
    "veg", "non-veg", "egg", "filters", "home", "menu", "new", "chef's special", "out of stock",
    "sold out", "currently unavailable", "unavailable", "next available",
  ]);
  const OOS = /^(out of stock|sold out|currently unavailable|unavailable)$/i;

  function clean(line) {
    return String(line || "").replace(/ /g, " ").replace(/\s+/g, " ").trim();
  }

  function isNoise(line) {
    const l = line.toLowerCase();
    return !l || NOISE.has(l) || /read more$/i.test(line) || /^\d+\s*(items?|ratings?|votes?)$/i.test(l);
  }

  function titleCase(s) {
    return s
      .toLowerCase()
      .replace(/(^|[\s(\/&-])([a-z])/g, (m, p, c) => p + c.toUpperCase());
  }

  function toNumber(s) {
    return Number(String(s).replace(/,/g, ""));
  }

  /** Parse pasted menu text into [{name, price, category, outOfStock}]. */
  function parseMenuText(text) {
    const lines = String(text || "").split(/\r?\n/).map(clean);
    const items = [];
    let category = "Menu";
    let lastNameIdx = -1;

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      if (!line) continue;

      const cat = line.match(CATEGORY);
      if (cat && !PRICE_ONLY.test(line)) {
        category = titleCase(cat[1].trim());
        continue;
      }

      if (OOS.test(line)) {
        if (items.length) items[items.length - 1].outOfStock = true;
        continue;
      }

      const priceOnly = line.match(PRICE_ONLY);
      if (priceOnly) {
        // Item name = nearest earlier line that is not noise and not already used.
        let j = i - 1;
        while (j > lastNameIdx && (isNoise(lines[j]) || PRICE_ONLY.test(lines[j]))) j--;
        if (j > lastNameIdx && lines[j] && !CATEGORY.test(lines[j])) {
          items.push({ name: lines[j], price: toNumber(priceOnly[1]), category, outOfStock: false });
          lastNameIdx = i;
        }
        continue;
      }

      // "Masala Dosa - 90", "Tea, 20", "Cold Coffee ₹195"
      const inline = line.match(INLINE_PRICE);
      if (inline && /[a-z]/i.test(inline[1]) && !isNoise(inline[1])) {
        const price = toNumber(inline[2]);
        let k = i + 1;
        while (k < lines.length && !lines[k]) k++;
        // "Sichuan 65" / "Wok 555" followed by a price line is a dish name, not a price.
        const nextIsPrice = PRICE_ONLY.test(lines[k] || "");
        if (price >= 5 && price <= 20000 && !nextIsPrice) {
          items.push({ name: inline[1].replace(/[-–:|,@]\s*$/, "").trim(), price, category, outOfStock: false });
          lastNameIdx = i;
        }
      }
    }

    // Drop exact duplicate rows (same name, price and category) produced by copy-paste.
    const seen = new Set();
    return items.filter((it) => {
      const key = `${it.name.toLowerCase()}|${it.price}|${it.category}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }

  /* Rough Indian food-cost % by category, used only as a starting estimate the owner can edit. */
  const COST_RULES = [
    [/\b(coffee|kaapi|kaafi|tea|chai|latte|brew|frappe|mocha|cappuccino|espresso|americano)\b/i, 0.25, "drink"],
    [/\b(refreshers?|mocktails?|juices?|shakes?|smoothies?|lassi|soda|mojito|coolers?|fizz|lemonade)\b/i, 0.22, "drink"],
    [/\b(bottled|water bottle|can|soft drink|red bull|diet coke)\b/i, 0.6, "resale"],
    [/\b(desserts?|sundaes?|cakes?|brownies?|ice ?cream|soft serve|cookies?|sweets?|tres leches|tiramisu|mithai|kulfi|halwa)\b/i, 0.3, "dessert"],
    [/\b(breads?|roti|naan|parathas?|paratas?|kulcha)\b/i, 0.2, "side"],
    [/\b(soups?|shorbas?|marag)\b/i, 0.25, "starter"],
    [/\b(fries|small plates?|snacks?|munch(es)?|chaat)\b/i, 0.25, "snack"],
    [/\b(rice|noodles|chinese|pulaos?|biryanis?)\b/i, 0.35, "main"],
    [/\b(mutton|prawns?|fish|seafood|grill|tandoor|kebabs?)\b/i, 0.4, "main"],
    [/\b(starters?|chicken|paneer|curry|curries|gravy|gravies|vepudu|fry)\b/i, 0.35, "main"],
  ];

  function estimateCostPct(item) {
    const hay = `${item.category} ${item.name}`;
    for (const [re, pct] of COST_RULES) if (re.test(hay)) return pct;
    return 0.33;
  }

  function kindOf(item) {
    const hay = `${item.category} ${item.name}`;
    for (const [re, , kind] of COST_RULES) if (re.test(hay)) return kind;
    return "main";
  }

  function median(nums) {
    if (!nums.length) return 0;
    const s = [...nums].sort((a, b) => a - b);
    const m = Math.floor(s.length / 2);
    return s.length % 2 ? s[m] : Math.round((s[m - 1] + s[m]) / 2);
  }

  function normName(n) {
    return n.toLowerCase().replace(/[^a-z0-9]/g, "");
  }

  /** Summarise a parsed menu: categories, price bands, problems and ideas. */
  function analyzeMenu(items) {
    const inStock = items.filter((i) => !i.outOfStock);
    const prices = inStock.map((i) => i.price);
    const byCat = {};
    items.forEach((it) => {
      (byCat[it.category] = byCat[it.category] || []).push(it);
    });
    const categories = Object.entries(byCat).map(([name, list]) => {
      const p = list.filter((i) => !i.outOfStock).map((i) => i.price);
      const pct = list.reduce((a, i) => a + estimateCostPct(i), 0) / list.length;
      return {
        name,
        count: list.length,
        outOfStock: list.filter((i) => i.outOfStock).length,
        min: p.length ? Math.min(...p) : 0,
        max: p.length ? Math.max(...p) : 0,
        median: median(p),
        estMarginPct: Math.round((1 - pct) * 100),
      };
    });

    const dupMap = {};
    items.forEach((i) => {
      const k = normName(i.name);
      (dupMap[k] = dupMap[k] || []).push(i);
    });
    const duplicates = Object.values(dupMap).filter((l) => l.length > 1).map((l) => l[0].name);

    const cheapest = (kind) =>
      inStock.filter((i) => kindOf(i) === kind).sort((a, b) => a.price - b.price)[0];
    const priciest = (kind) =>
      inStock.filter((i) => kindOf(i) === kind).sort((a, b) => b.price - a.price)[0];

    const ideas = [];
    const drink = cheapest("drink");
    const dessert = cheapest("dessert");
    if (drink && dessert) {
      const total = drink.price + dessert.price;
      ideas.push({
        title: "Slow-afternoon combo",
        text: `${drink.name} + ${dessert.name} for ₹${Math.round((total * 0.85) / 5) * 5} (normally ₹${total}). Both are low-cost items, so the discount still leaves a healthy margin.`,
      });
    }
    const isAddOn = (i) => /\b(extra|add[- ]?on|piece|portion)\b/i.test(i.name);
    const main = inStock
      .filter((i) => /\b(biryani|pulao|thali|meals?)\b/i.test(i.name) && !isAddOn(i))
      .sort((a, b) => a.price - b.price)[0];
    const cooler = cheapest("drink");
    if (main && cooler) {
      ideas.push({
        title: "Lunch meal deal",
        text: `${main.name} + ${cooler.name} at ₹${Math.round(((main.price + cooler.price) * 0.9) / 5) * 5} (normally ₹${main.price + cooler.price}). Adds a high-margin drink to an everyday main.`,
      });
    }
    const premiumDrink = priciest("drink");
    if (premiumDrink) {
      ideas.push({
        title: "Push your best-margin drink",
        text: `Feature ${premiumDrink.name} (₹${premiumDrink.price}) in Reels and on the table tent — drinks typically cost 20–25% of price to make.`,
      });
    }

    const warnings = [];
    if (items.length > 80) warnings.push(`${items.length} items is a very large menu. Big menus slow the kitchen and raise wastage; consider trimming the slowest 20–30%.`);
    const oos = items.filter((i) => i.outOfStock);
    if (oos.length) warnings.push(`${oos.length} items are marked Out of Stock. Hide them on the online menu, or remove them if they are often unavailable.`);
    if (duplicates.length) warnings.push(`Listed more than once: ${duplicates.slice(0, 6).join(", ")}.`);
    const tiny = categories.filter((c) => c.count === 1).map((c) => c.name);
    if (tiny.length) warnings.push(`Sections with only one item: ${tiny.join(", ")}. Merge them into another section.`);

    return {
      itemCount: items.length,
      inStockCount: inStock.length,
      categoryCount: categories.length,
      minPrice: prices.length ? Math.min(...prices) : 0,
      maxPrice: prices.length ? Math.max(...prices) : 0,
      medianPrice: median(prices),
      // A typical order: one main-ish item plus one drink or side.
      estAvgBillPerPerson: Math.round((median(prices) * 1.6) / 10) * 10,
      categories,
      duplicates,
      outOfStock: oos.map((i) => i.name),
      ideas,
      warnings,
    };
  }

  /** Turn parsed items into menu-matrix rows with an editable cost estimate. */
  function toMatrixItems(items) {
    return items
      .filter((i) => !i.outOfStock)
      .map((i) => ({
        name: i.name,
        price: i.price,
        cost: Math.round(i.price * estimateCostPct(i)),
        sold: 0,
        category: i.category,
      }));
  }

  window.NurtureMenu = { parseMenuText, analyzeMenu, estimateCostPct, toMatrixItems };
})();
