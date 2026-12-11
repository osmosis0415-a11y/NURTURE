from __future__ import annotations

from datetime import datetime, timezone
from typing import Literal

from nurture.agents.calendar_agent import SocialCalendarAgent
from nurture.agents.coach_agent import DIYCoachAgent
from nurture.agents.profiler import BusinessProfilerAgent
from nurture.agents.retention_agent import RetentionAgent
from nurture.agents.strategist import StrategyAgent
from nurture.database import Database
from nurture.llm.client import LLMClient
from nurture.models import BusinessProfile, StrategyRunResult


class MarketingStrategistPipeline:
    """
    Orchestrates the 5 specialized F&B/Hospitality marketing agents:
      1. BusinessProfilerAgent -> BusinessDiagnostic
      2. StrategyAgent         -> ThirtyDayStrategy
      3. SocialCalendarAgent   -> PromoCalendar
      4. RetentionAgent        -> RetentionSuite
      5. DIYCoachAgent         -> DIYGrowthToolkit ($0 Stack + Owner Micro-Lessons)
    """

    def __init__(self, db: Database | None = None) -> None:
        self.db = db or Database()
        self.profiler = BusinessProfilerAgent()
        self.strategist = StrategyAgent()
        self.calendar_agent = SocialCalendarAgent()
        self.retention_agent = RetentionAgent()
        self.coach_agent = DIYCoachAgent()

    def run_for_profile(
        self,
        profile: BusinessProfile,
        provider: str | None = None,
        calendar_days: int = 14,
        run_type: Literal["full_strategy", "weekly_autopilot"] = "full_strategy",
        persist: bool = True,
    ) -> StrategyRunResult:
        llm = LLMClient(provider=provider)

        diagnostic = self.profiler.run(profile, llm)
        strategy = self.strategist.run(profile, diagnostic, llm)
        calendar = self.calendar_agent.run(profile, strategy, llm, days=calendar_days)
        retention = self.retention_agent.run(profile, strategy, llm)
        diy_toolkit = self.coach_agent.run(profile, strategy, llm)

        result = StrategyRunResult(
            business_id=profile.id,
            business_name=profile.name,
            run_type=run_type,
            provider_used=llm.effective_provider(),
            created_at=datetime.now(timezone.utc).isoformat(timespec="seconds"),
            diagnostic=diagnostic,
            strategy=strategy,
            calendar=calendar,
            retention=retention,
            diy_toolkit=diy_toolkit,
        )
        if persist:
            result = self.db.save_run(result)
        return result

    def run_for_business_id(
        self,
        business_id: int,
        provider: str | None = None,
        calendar_days: int = 14,
        run_type: Literal["full_strategy", "weekly_autopilot"] = "full_strategy",
        persist: bool = True,
    ) -> StrategyRunResult:
        profile = self.db.get_business(business_id)
        if not profile:
            raise ValueError(f"Business with id={business_id} not found.")
        return self.run_for_profile(
            profile=profile,
            provider=provider,
            calendar_days=calendar_days,
            run_type=run_type,
            persist=persist,
        )
