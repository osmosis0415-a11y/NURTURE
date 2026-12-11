from __future__ import annotations

import logging

from nurture.llm.client import LLMClient, LLMError
from nurture.llm.demo_engine import generate_demo_strategy
from nurture.models import BusinessDiagnostic, BusinessProfile, ThirtyDayStrategy

logger = logging.getLogger(__name__)

SYSTEM_PROMPT = """You are a Growth Strategist for small F&B and hospitality businesses.
Build a concrete 4-week (30-day) marketing roadmap that a busy owner or GM can execute in under 3 hours/week.
Prioritize high-margin bundles over flat discounts, slow-day rituals, local partnerships, and seasonal momentum."""


class StrategyAgent:
    def run(
        self,
        profile: BusinessProfile,
        diagnostic: BusinessDiagnostic,
        llm: LLMClient,
    ) -> ThirtyDayStrategy:
        if not llm.is_live_llm:
            return generate_demo_strategy(profile, diagnostic)

        user_prompt = (
            "Create a 4-week (weekly_roadmap must contain exactly 4 weeks, week_number 1..4) 30-day marketing strategy.\n"
            f"Business Profile:\n{profile.model_dump_json(indent=2)}\n\n"
            f"Business Diagnostic:\n{diagnostic.model_dump_json(indent=2)}\n\n"
            "Make every owner_checklist item specific, actionable, and grounded in their signature items and slow days."
        )
        try:
            return llm.generate_structured(SYSTEM_PROMPT, user_prompt, ThirtyDayStrategy)
        except LLMError as exc:
            logger.warning("StrategyAgent falling back to demo engine: %s", exc)
            return generate_demo_strategy(profile, diagnostic)
