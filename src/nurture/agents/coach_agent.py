from __future__ import annotations

import logging

from nurture.llm.client import LLMClient, LLMError
from nurture.llm.demo_engine import generate_demo_diy_toolkit
from nurture.models import BusinessProfile, DIYGrowthToolkit, ThirtyDayStrategy

logger = logging.getLogger(__name__)

SYSTEM_PROMPT = """You are a generous Small-Business Mentor & Zero-Cost Marketing Coach helping independent F&B and hospitality owners save money and build permanent in-house marketing skills.
Recommend ONLY genuinely free ($0) tools and teach practical, jargon-free 5-minute skills the owner or a staff member can master without hiring an agency or buying expensive SaaS subscriptions."""


class DIYCoachAgent:
    def run(
        self,
        profile: BusinessProfile,
        strategy: ThirtyDayStrategy,
        llm: LLMClient,
    ) -> DIYGrowthToolkit:
        if not llm.is_live_llm:
            return generate_demo_diy_toolkit(profile)

        user_prompt = (
            "Create a Zero-Cost DIY Growth & Owner Learning Toolkit tailored to this venue.\n"
            f"Business Profile:\n{profile.model_dump_json(indent=2)}\n\n"
            f"30-Day Strategy:\n{strategy.model_dump_json(indent=2)}\n\n"
            "Include 6 free tool replacements ($0 stack) and 4 practical 5-to-10-minute owner micro-lessons "
            "with clear step-by-step instructions and a hands-on exercise they can finish today."
        )
        try:
            return llm.generate_structured(SYSTEM_PROMPT, user_prompt, DIYGrowthToolkit)
        except LLMError as exc:
            logger.warning("DIYCoachAgent falling back to demo engine: %s", exc)
            return generate_demo_diy_toolkit(profile)
