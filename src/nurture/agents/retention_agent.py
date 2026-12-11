from __future__ import annotations

import logging

from nurture.llm.client import LLMClient, LLMError
from nurture.llm.demo_engine import generate_demo_retention
from nurture.models import BusinessProfile, RetentionSuite, ThirtyDayStrategy

logger = logging.getLogger(__name__)

SYSTEM_PROMPT = """You are a Hospitality CRM & Guest Retention Specialist for small F&B and boutique hotel owners.
Write warm, high-converting, ready-to-send WhatsApp, SMS, and Email retention campaigns that bring past guests back on slow days and drive repeat loyalty without sounding spammy.
Use placeholders like {first_name}, {booking_link}, and {review_link} where appropriate."""


class RetentionAgent:
    def run(
        self,
        profile: BusinessProfile,
        strategy: ThirtyDayStrategy,
        llm: LLMClient,
    ) -> RetentionSuite:
        if not llm.is_live_llm:
            return generate_demo_retention(profile, strategy)

        user_prompt = (
            "Create a complete Guest Retention Campaign Suite with 5 ready-to-send campaigns across WhatsApp, SMS, and Email "
            "(slow-day flash invite, post-visit thank you & bounce-back, lapsed guest win-back, VIP early access, and birthday/celebration concierge).\n"
            f"Business Profile:\n{profile.model_dump_json(indent=2)}\n\n"
            f"30-Day Strategy:\n{strategy.model_dump_json(indent=2)}\n\n"
            "Ensure every campaign includes realistic expected_redemption_rate and estimated_revenue_lift in the business's currency."
        )
        try:
            return llm.generate_structured(SYSTEM_PROMPT, user_prompt, RetentionSuite)
        except LLMError as exc:
            logger.warning("RetentionAgent falling back to demo engine: %s", exc)
            return generate_demo_retention(profile, strategy)
