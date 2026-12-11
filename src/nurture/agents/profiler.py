from __future__ import annotations

import logging

from nurture.llm.client import LLMClient, LLMError
from nurture.llm.demo_engine import generate_demo_diagnostic
from nurture.models import BusinessDiagnostic, BusinessProfile

logger = logging.getLogger(__name__)

SYSTEM_PROMPT = """You are a senior F&B and Hospitality Marketing Diagnostician advising independent restaurant, cafe, bakery, bar, and boutique hotel owners.
Your advice is deeply practical, profit-first (avoiding margin-destroying discounts), locally grounded, and tailored to slow-day capacity, average check/ADR, and high-margin hero items.
Always ensure budget_allocation percentages are integers summing to 100."""


class BusinessProfilerAgent:
    def run(self, profile: BusinessProfile, llm: LLMClient) -> BusinessDiagnostic:
        if not llm.is_live_llm:
            return generate_demo_diagnostic(profile)

        user_prompt = (
            "Analyze this F&B/hospitality business and produce a focused marketing diagnostic.\n"
            f"Business Profile:\n{profile.model_dump_json(indent=2)}\n\n"
            "Focus on slow-day recovery, high-margin hero items, first-party guest capture, and realistic 30-day KPIs."
        )
        try:
            return llm.generate_structured(SYSTEM_PROMPT, user_prompt, BusinessDiagnostic)
        except LLMError as exc:
            logger.warning("ProfilerAgent falling back to demo engine: %s", exc)
            return generate_demo_diagnostic(profile)
