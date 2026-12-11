from __future__ import annotations

import html
import re
from urllib.parse import quote


def build_whatsapp_link(phone_number: str, prefilled_message: str) -> str:
    """Build a 100% free WhatsApp Click-to-Chat (wa.me) link for table tents & bios."""
    digits = re.sub(r"\D+", "", phone_number)
    encoded_msg = quote(prefilled_message.strip())
    if digits:
        return f"https://wa.me/{digits}?text={encoded_msg}"
    return f"https://wa.me/?text={encoded_msg}"


def calculate_promo_margin(
    base_price: float,
    food_or_unit_cost: float,
    discount_pct: float = 0.0,
    free_bonus_cost: float = 0.0,
    expected_extra_units: int = 15,
) -> dict[str, float | str]:
    """
    Compare a flat discount vs. a value-added bundle so small business owners
    never accidentally lose money on a promotion.
    """
    normal_profit = max(0.0, base_price - food_or_unit_cost)
    normal_margin_pct = (normal_profit / base_price * 100.0) if base_price > 0 else 0.0

    discounted_price = base_price * (1.0 - discount_pct / 100.0)
    discount_profit = discounted_price - food_or_unit_cost
    discount_margin_pct = (discount_profit / discounted_price * 100.0) if discounted_price > 0 else 0.0

    bundle_profit = base_price - food_or_unit_cost - free_bonus_cost
    bundle_margin_pct = (bundle_profit / base_price * 100.0) if base_price > 0 else 0.0

    extra_units_needed_for_discount = (
        round((normal_profit / discount_profit - 1.0) * 100.0, 1)
        if discount_profit > 0 and normal_profit > 0
        else 999.0
    )

    monthly_bundle_profit_lift = bundle_profit * expected_extra_units * 4

    recommendation = (
        "Value-Added Bundle wins! You keep full menu price integrity and earn higher profit per guest."
        if bundle_profit >= discount_profit
        else "Both offers are profitable, though bundles typically protect brand positioning better."
    )
    if discount_profit <= 0:
        recommendation = "Warning: That flat discount loses money on every sale! Switch to a low-cost value-added bonus instead."

    return {
        "normal_profit": round(normal_profit, 2),
        "normal_margin_pct": round(normal_margin_pct, 1),
        "discounted_price": round(discounted_price, 2),
        "discount_profit": round(discount_profit, 2),
        "discount_margin_pct": round(discount_margin_pct, 1),
        "extra_volume_needed_pct": extra_units_needed_for_discount,
        "bundle_profit": round(bundle_profit, 2),
        "bundle_margin_pct": round(bundle_margin_pct, 1),
        "monthly_bundle_profit_lift": round(monthly_bundle_profit_lift, 2),
        "recommendation": recommendation,
    }


def generate_printable_table_tent_html(
    business_name: str,
    location: str,
    headline: str,
    offer_details: str,
    promo_code: str,
    cta_label: str,
    action_url: str,
    accent_color: str = "#92400e",
) -> str:
    """
    Generate a clean, self-contained, print-ready A5 table tent / counter card HTML file.
    Owners can open it in any browser and print or save as PDF for $0 (no Canva Pro or designer needed).
    """
    esc = html.escape
    safe_url = esc(action_url.strip() or "https://example.com")
    return f"""<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>{esc(business_name)} — Printable Table Tent</title>
  <style>
    @page {{ size: A5 portrait; margin: 12mm; }}
    * {{ box-sizing: border-box; }}
    body {{
      font-family: 'Segoe UI', system-ui, -apple-system, sans-serif;
      background: #f5f5f4;
      margin: 0;
      padding: 24px;
      display: flex;
      justify-content: center;
      color: #1c1917;
    }}
    .card {{
      width: 148mm;
      min-height: 195mm;
      background: #fffdf9;
      border: 3px solid {esc(accent_color)};
      border-radius: 18px;
      padding: 28px 24px;
      text-align: center;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      box-shadow: 0 10px 30px rgba(0, 0, 0, 0.08);
    }}
    .badge {{
      display: inline-block;
      background: {esc(accent_color)};
      color: #ffffff;
      font-size: 12px;
      font-weight: 700;
      letter-spacing: 0.12em;
      text-transform: uppercase;
      padding: 6px 14px;
      border-radius: 999px;
      margin-bottom: 12px;
    }}
    h1 {{
      font-size: 30px;
      margin: 8px 0 6px 0;
      color: #1c1917;
      line-height: 1.15;
    }}
    .loc {{
      font-size: 13px;
      color: #78716c;
      margin-bottom: 18px;
    }}
    .headline {{
      font-size: 22px;
      font-weight: 800;
      color: {esc(accent_color)};
      margin: 10px 0 12px 0;
      line-height: 1.25;
    }}
    .details {{
      font-size: 16px;
      line-height: 1.5;
      color: #44403c;
      margin: 0 auto 18px auto;
      max-width: 90%;
    }}
    .code-box {{
      border: 2px dashed {esc(accent_color)};
      background: #fffbeb;
      border-radius: 12px;
      padding: 12px 16px;
      margin: 12px auto;
      display: inline-block;
    }}
    .code-label {{
      font-size: 11px;
      text-transform: uppercase;
      letter-spacing: 0.1em;
      color: #78716c;
    }}
    .code-val {{
      font-size: 24px;
      font-weight: 900;
      letter-spacing: 0.1em;
      color: #1c1917;
      margin-top: 2px;
    }}
    .cta-panel {{
      margin-top: 18px;
      padding: 16px;
      background: #f5f5f4;
      border-radius: 12px;
    }}
    .cta-title {{
      font-size: 15px;
      font-weight: 700;
      margin-bottom: 6px;
    }}
    .url-text {{
      font-size: 12px;
      word-break: break-all;
      color: #57534e;
      font-family: Consolas, monospace;
    }}
    .footer {{
      font-size: 11px;
      color: #a8a29e;
      margin-top: 16px;
    }}
    .print-tip {{
      margin-top: 12px;
      font-size: 12px;
      color: #78716c;
    }}
    @media print {{
      body {{ background: #ffffff; padding: 0; }}
      .card {{ box-shadow: none; }}
      .print-tip {{ display: none; }}
    }}
  </style>
</head>
<body>
  <div>
    <div class="card">
      <div>
        <div class="badge">Locals VIP Club</div>
        <h1>{esc(business_name)}</h1>
        <div class="loc">{esc(location)}</div>
      </div>

      <div>
        <div class="headline">{esc(headline)}</div>
        <p class="details">{esc(offer_details)}</p>
        <div class="code-box">
          <div class="code-label">Show or Mention Code</div>
          <div class="code-val">{esc(promo_code)}</div>
        </div>
      </div>

      <div>
        <div class="cta-panel">
          <div class="cta-title">{esc(cta_label)}</div>
          <div class="url-text">{safe_url}</div>
        </div>
        <div class="footer">
          Thank you for supporting an independent local business!
        </div>
      </div>
    </div>
    <p class="print-tip" style="text-align:center;">
      Tip: Press <strong>Ctrl+P</strong> (or Cmd+P) to print or save as PDF for free. Paste the link above into any free QR generator if you'd like to print a QR sticker!
    </p>
  </div>
</body>
</html>
"""
