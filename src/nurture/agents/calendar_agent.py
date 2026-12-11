from __future__ import annotations

import logging

from nurture.llm.client import LLMClient, LLMError
from nurture.llm.demo_engine import generate_demo_calendar
from nurture.models import BusinessProfile, PromoCalendar, ThirtyDayStrategy

logger = logging.getLogger(__name__)

SYSTEM_PROMPT = """You are a Social Media & Promo Calendar Director specializing in independent restaurants, cafes, bars, bakeries, and boutique hotels.
Create scroll-stopping Instagram Reels, Carousels, Stories, and TikTok concepts with realistic shot directions a small team can film on a smartphone.
Tie posts directly to slow-day promos, signature high-margin offerings, and upcoming seasonal events."""


class SocialCalendarAgent:
    def run(
        self,
        profile: BusinessProfile,
        strategy: ThirtyDayStrategy,
        llm: LLMClient,
        days: int = 14,
    ) -> PromoCalendar:
        if not llm.is_live_llm:
            return generate_demo_calendar(profile, strategy, days=days)

        target_posts = max(5, min(22, int(days * 0.72)))
        user_prompt = (
            f"Generate a {days}-day Social Media & Promo Calendar with approximately {target_posts} posts "
            f"(day_offset between 1 and {days}).\n"
            f"Business Profile:\n{profile.model_dump_json(indent=2)}\n\n"
            f"30-Day Strategy:\n{strategy.model_dump_json(indent=2)}\n\n"
            "Match the business's brand_voice and include localized hashtags, clear CTAs, and practical smartphone visual_direction."
        )
        try:
            return llm.generate_structured(SYSTEM_PROMPT, user_prompt, PromoCalendar)
        except LLMError as exc:
            logger.warning("SocialCalendarAgent falling back to demo engine: %s", exc)
            return generate_demo_calendar(profile, strategy, days=days)
