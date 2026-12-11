from __future__ import annotations

import html
import re
from urllib.parse import quote


def build_whatsapp_link(phone_number: str, prefilled_message: str, default_country_code: str = "91") -> str:
    """
    Build a 100% free WhatsApp Click-to-Chat (wa.me) link for counter standees & Instagram bios.
    Automatically prefixes +91 for 10-digit Indian mobile numbers.
    """
    digits = re.sub(r"\D+", "", phone_number)
    if len(digits) == 10 and default_country_code:
        digits = f"{default_country_code}{digits}"
    encoded_msg = quote(prefilled_message.strip())
    if digits:
        return f"https://wa.me/{digits}?text={encoded_msg}"
    return f"https://wa.me/?text={encoded_msg}"


def build_upi_payment_link(
    upi_id: str,
    payee_name: str,
    amount_inr: float | None = None,
    note: str = "Direct Order",
) -> str:
    """
    Build a standard NPCI UPI deep link (0% MDR fee — works with GPay, PhonePe, Paytm, BHIM).
    """
    vpa = upi_id.strip()
    if not vpa:
        vpa = "yourbusiness@okaxis"
    params = [
        f"pa={quote(vpa)}",
        f"pn={quote(payee_name.strip() or 'Local Business')}",
        "cu=INR",
        f"tn={quote(note.strip() or 'Direct Order')}",
    ]
    if amount_inr is not None and amount_inr > 0:
        params.append(f"am={amount_inr:.2f}")
    return "upi://pay?" + "&".join(params)


def calculate_promo_margin(
    base_price: float,
    food_or_unit_cost: float,
    discount_pct: float = 0.0,
    free_bonus_cost: float = 0.0,
    expected_extra_units: int = 15,
) -> dict[str, float | str]:
    """
    Compare a flat discount vs. a value-added combo/bundle so Indian F&B & hotel owners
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
        "Value-Added Combo wins! You keep full menu price integrity and earn higher profit per guest."
        if bundle_profit >= discount_profit
        else "Both offers are profitable, though combos protect brand positioning far better than flat discounts."
    )
    if discount_profit <= 0:
        recommendation = "Warning: That flat discount loses money on every bill! Switch to a low-cost complimentary add-on instead."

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
    upi_id: str = "",
    accent_color: str = "#92400e",
) -> str:
    """
    Generate a clean, self-contained, print-ready A5 counter standee / table tent HTML file.
    Owners can open it in Chrome and press Ctrl+P to print or save as PDF for ₹0.
    """
    esc = html.escape
    safe_url = esc(action_url.strip() or "https://wa.me/")
    upi_block = (
        f'<div class="upi-pill">0% Fee Direct UPI: <strong>{esc(upi_id.strip())}</strong> (GPay • PhonePe • Paytm)</div>'
        if upi_id.strip()
        else ""
    )
    return f"""<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>{esc(business_name)} — Printable Counter Standee (NURTURE)</title>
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
      padding: 26px 22px;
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
      margin-bottom: 10px;
    }}
    h1 {{ font-size: 30px; margin: 8px 0 6px 0; color: #1c1917; line-height: 1.15; }}
    .loc {{ font-size: 13px; color: #78716c; margin-bottom: 14px; }}
    .headline {{ font-size: 21px; font-weight: 800; color: {esc(accent_color)}; margin: 8px 0 12px 0; line-height: 1.25; }}
    .details {{ font-size: 15px; line-height: 1.5; color: #44403c; margin: 0 auto 16px auto; max-width: 92%; }}
    .code-box {{
      border: 2px dashed {esc(accent_color)};
      background: #fffbeb;
      border-radius: 12px;
      padding: 10px 16px;
      margin: 10px auto;
      display: inline-block;
    }}
    .code-label {{ font-size: 11px; text-transform: uppercase; letter-spacing: 0.1em; color: #78716c; }}
    .code-val {{ font-size: 24px; font-weight: 900; letter-spacing: 0.1em; color: #1c1917; margin-top: 2px; }}
    .upi-pill {{
      margin-top: 10px;
      font-size: 12px;
      background: #ecfdf5;
      color: #065f46;
      border: 1px solid #a7f3d0;
      border-radius: 8px;
      padding: 6px 10px;
    }}
    .cta-panel {{ margin-top: 14px; padding: 14px; background: #f5f5f4; border-radius: 12px; }}
    .cta-title {{ font-size: 14px; font-weight: 700; margin-bottom: 6px; }}
    .url-text {{ font-size: 11px; word-break: break-all; color: #57534e; font-family: Consolas, monospace; }}
    .footer {{ font-size: 11px; color: #a8a29e; margin-top: 12px; }}
    .print-tip {{ margin-top: 12px; font-size: 12px; color: #78716c; text-align: center; }}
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
        <div class="badge">Locals VIP Club • Vocal For Local</div>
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
        {upi_block}
      </div>

      <div>
        <div class="cta-panel">
          <div class="cta-title">{esc(cta_label)}</div>
          <div class="url-text">{safe_url}</div>
        </div>
        <div class="footer">
          Thank you for supporting an independent Indian local business! • Powered by NURTURE (Free &amp; Open Source)
        </div>
      </div>
    </div>
    <p class="print-tip">
      Tip: Press <strong>Ctrl+P</strong> (or Cmd+P) to print or save as PDF for ₹0.
    </p>
  </div>
</body>
</html>
"""
