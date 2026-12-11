from __future__ import annotations

import argparse
import csv
import json
import re
from datetime import datetime, timezone
from pathlib import Path

from nurture.agents.pipeline import MarketingStrategistPipeline
from nurture.config import settings
from nurture.database import Database
from nurture.models import StrategyRunResult


def _safe_slug(name: str) -> str:
    slug = re.sub(r"[^a-zA-Z0-9]+", "-", name.lower()).strip("-")
    return slug or "business"


def render_markdown_playbook(result: StrategyRunResult) -> str:
    d = result.diagnostic
    s = result.strategy
    c = result.calendar
    r = result.retention

    lines: list[str] = [
        f"# Marketing Strategy Playbook — {result.business_name}",
        "",
        f"- **Run Type:** `{result.run_type}`",
        f"- **Generated At (UTC):** `{result.created_at}`",
        f"- **Engine:** `{result.provider_used}`",
        "",
        "---",
        "",
        "## 1. Business Diagnostic & Positioning",
        "",
        f"**Executive Summary:** {d.executive_summary}",
        "",
        f"> **Positioning Statement:** {d.positioning_statement}",
        "",
        "### Strengths",
        *[f"- {item}" for item in d.strengths],
        "",
        "### Growth Leaks to Plug",
        *[f"- {item}" for item in d.growth_leaks],
        "",
        "### 48-Hour Quick Wins",
        *[f"- [ ] {item}" for item in d.quick_wins_48h],
        "",
        "### Recommended Budget Allocation",
        *[f"- **{channel}:** {pct}%" for channel, pct in d.budget_allocation.items()],
        "",
        "### 30-Day KPI Targets",
        "",
        "| Metric | Baseline | 30-Day Target | How to Track |",
        "| --- | --- | --- | --- |",
        *[
            f"| {kpi.metric} | {kpi.baseline_assumption} | {kpi.target_30_day} | {kpi.how_to_track} |"
            for kpi in d.kpi_targets
        ],
        "",
        "---",
        "",
        "## 2. 30-Day Growth Roadmap",
        "",
        f"- **North Star Goal:** {s.north_star_goal}",
        f"- **Core Campaign Hook:** {s.core_campaign_hook}",
        f"- **Estimated Monthly Impact:** {s.estimated_monthly_impact}",
        "",
        "### Slow-Day Recovery Playbook",
        *[f"- {item}" for item in s.slow_day_recovery_playbook],
        "",
    ]

    for wk in s.weekly_roadmap:
        lines.extend(
            [
                f"### Week {wk.week_number}: {wk.theme}",
                f"- **Objective:** {wk.primary_objective}",
                f"- **Signature Promo:** {wk.signature_promo}",
                f"- **Slow-Day Tactic:** {wk.slow_day_tactic}",
                f"- **Upsell / Bundle:** {wk.upsell_or_bundle}",
                "- **Owner Checklist:**",
                *[f"  - [ ] {task}" for task in wk.owner_checklist],
                "",
            ]
        )

    lines.extend(
        [
            "---",
            "",
            "## 3. Social Media & Promo Calendar",
            "",
            f"**Cadence:** {c.cadence_summary}",
            "",
            f"**Seasonal Tie-Ins:** {', '.join(c.seasonal_tie_ins)}",
            "",
        ]
    )

    for post in c.posts:
        lines.extend(
            [
                f"### Day {post.day_offset} ({post.day_of_week}) — {post.platform} | {post.format}",
                f"- **Pillar:** {post.content_pillar} | **Best Time:** {post.best_post_time} | **Promo:** {post.promo_tie_in}",
                f"- **Hook:** {post.hook}",
                f"- **Visual Direction:** {post.visual_direction}",
                "- **Caption:**",
                "",
                "```text",
                post.caption,
                "",
                " ".join(post.hashtags),
                "```",
                f"- **CTA:** {post.cta}",
                "",
            ]
        )

    lines.extend(
        [
            "---",
            "",
            "## 4. Guest Retention Campaigns (WhatsApp / SMS / Email)",
            "",
            f"**Retention Philosophy:** {r.retention_philosophy}",
            "",
            "### List-Building Tactics",
            *[f"- {t}" for t in r.list_building_tactics],
            "",
        ]
    )

    for camp in r.campaigns:
        lines.extend(
            [
                f"### [{camp.channel}] {camp.name}",
                f"- **Trigger:** {camp.trigger_type} | **Send Timing:** {camp.send_timing}",
                f"- **Target Segment:** {camp.target_segment}",
                f"- **Subject / Preview:** {camp.subject_or_preview}",
                f"- **Offer Mechanic:** {camp.offer_mechanic}",
                f"- **Expected Redemption:** {camp.expected_redemption_rate} | **Est. Lift:** {camp.estimated_revenue_lift}",
                "- **Ready-to-Send Copy:**",
                "",
                "```text",
                camp.message_body,
                "```",
                "",
            ]
        )

    if result.diy_toolkit:
        t = result.diy_toolkit
        lines.extend(
            [
                "---",
                "",
                "## 5. $0 Marketing Stack & Owner Growth Academy",
                "",
                f"**Why DIY Works:** {t.empowerment_summary}",
                "",
                f"**Estimated Monthly Savings:** {t.estimated_monthly_savings}",
                "",
                "### Free ($0) Tool Replacements",
                "",
                "| Category | Replaces | Typical Cost | Free Alternative | How to Use |",
                "| --- | --- | --- | --- | --- |",
                *[
                    f"| {tool.category} | {tool.paid_tool_replaced} | {tool.typical_monthly_cost} | **{tool.free_alternative}** | {tool.how_to_use_for_venue} |"
                    for tool in t.zero_cost_stack
                ],
                "",
                "### Practical 5-Minute Owner Micro-Lessons",
                "",
            ]
        )
        for lesson in t.micro_lessons:
            lines.extend(
                [
                    f"#### {lesson.title} ({lesson.skill_area} • {lesson.duration_minutes} min)",
                    f"- **Why It Matters:** {lesson.why_it_matters}",
                    "- **Steps:**",
                    *[f"  1. {step}" for step in lesson.step_by_step],
                    f"- **Today's Practice Exercise:** {lesson.practice_exercise}",
                    "",
                ]
            )

    return "\n".join(lines)


def export_strategy_pack(
    result: StrategyRunResult,
    outputs_dir: Path | None = None,
) -> list[str]:
    base = outputs_dir or settings.resolved_outputs_dir()
    stamp = datetime.now(timezone.utc).strftime("%Y%m%d_%H%M%S")
    folder = base / _safe_slug(result.business_name) / f"{stamp}_{result.run_type}"
    folder.mkdir(parents=True, exist_ok=True)

    md_path = folder / "marketing_playbook.md"
    md_path.write_text(render_markdown_playbook(result), encoding="utf-8")

    csv_path = folder / "social_calendar.csv"
    with csv_path.open("w", newline="", encoding="utf-8") as fh:
        writer = csv.writer(fh)
        writer.writerow(
            [
                "Day",
                "Week",
                "DayOfWeek",
                "Platform",
                "Format",
                "Pillar",
                "BestTime",
                "PromoTieIn",
                "Hook",
                "Caption",
                "VisualDirection",
                "CTA",
                "Hashtags",
            ]
        )
        for post in result.calendar.posts:
            writer.writerow(
                [
                    post.day_offset,
                    post.week_number,
                    post.day_of_week,
                    post.platform,
                    post.format,
                    post.content_pillar,
                    post.best_post_time,
                    post.promo_tie_in,
                    post.hook,
                    post.caption,
                    post.visual_direction,
                    post.cta,
                    " ".join(post.hashtags),
                ]
            )

    json_path = folder / "run_payload.json"
    json_path.write_text(
        json.dumps(result.model_dump(), indent=2, ensure_ascii=False),
        encoding="utf-8",
    )

    return [str(md_path), str(csv_path), str(json_path)]


def run_weekly_autopilot(
    business_id: int,
    provider: str | None = None,
    db: Database | None = None,
    outputs_dir: Path | None = None,
    calendar_days: int = 7,
) -> StrategyRunResult:
    database = db or Database()
    pipeline = MarketingStrategistPipeline(db=database)
    result = pipeline.run_for_business_id(
        business_id=business_id,
        provider=provider,
        calendar_days=calendar_days,
        run_type="weekly_autopilot",
        persist=False,
    )
    exported = export_strategy_pack(result, outputs_dir=outputs_dir)
    result.exported_files = exported
    result = database.save_run(result)
    return result


def run_all_enabled_autopilots(
    provider: str | None = None,
    db: Database | None = None,
    outputs_dir: Path | None = None,
) -> list[StrategyRunResult]:
    database = db or Database()
    results: list[StrategyRunResult] = []
    for biz in database.list_businesses():
        if biz.autopilot_enabled:
            results.append(
                run_weekly_autopilot(
                    business_id=biz.id,
                    provider=provider,
                    db=database,
                    outputs_dir=outputs_dir,
                    calendar_days=7,
                )
            )
    return results


def main() -> None:
    parser = argparse.ArgumentParser(
        description="Automated Weekly Marketing Strategist Autopilot for F&B & Hospitality SMBs"
    )
    parser.add_argument("--business-id", type=int, help="Run autopilot for a specific business ID")
    parser.add_argument("--all", action="store_true", help="Run autopilot for all enabled businesses")
    parser.add_argument(
        "--provider",
        choices=["demo", "ollama", "gemini", "groq", "openai"],
        default=None,
        help="Override LLM provider (demo/ollama are 100% free offline/local)",
    )
    parser.add_argument("--days", type=int, default=7, help="Number of calendar days to generate")
    args = parser.parse_args()

    db = Database()
    if args.business_id:
        res = run_weekly_autopilot(
            business_id=args.business_id,
            provider=args.provider,
            db=db,
            calendar_days=args.days,
        )
        print(f"[Autopilot] Completed run #{res.run_id} for {res.business_name} ({res.provider_used})")
        for path in res.exported_files:
            print(f"  -> {path}")
    elif args.all:
        runs = run_all_enabled_autopilots(provider=args.provider, db=db)
        print(f"[Autopilot] Completed {len(runs)} business run(s).")
        for res in runs:
            print(f"  - Run #{res.run_id}: {res.business_name} -> {res.exported_files[0]}")
    else:
        parser.print_help()


if __name__ == "__main__":
    main()
