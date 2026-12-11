from __future__ import annotations

import logging
from datetime import datetime

from apscheduler.schedulers.background import BackgroundScheduler
from apscheduler.triggers.cron import CronTrigger

from nurture.automation.autopilot import run_weekly_autopilot
from nurture.database import Database

logger = logging.getLogger(__name__)


class AutopilotScheduler:
    """Manages recurring weekly marketing autopilot jobs per business."""

    def __init__(self, db: Database) -> None:
        self.db = db
        self.scheduler = BackgroundScheduler()
        self._started = False

    def start(self) -> None:
        if not self._started:
            self.scheduler.start()
            self._started = True
        self.sync_jobs()

    def shutdown(self) -> None:
        if self._started:
            self.scheduler.shutdown(wait=False)
            self._started = False

    def sync_jobs(self) -> None:
        if not self._started:
            return
        for job in self.scheduler.get_jobs():
            if job.id.startswith("autopilot_biz_"):
                job.remove()

        for biz in self.db.list_businesses():
            if not biz.autopilot_enabled:
                continue
            job_id = f"autopilot_biz_{biz.id}"
            trigger = CronTrigger(day_of_week=biz.autopilot_day, hour=biz.autopilot_hour, minute=0)
            self.scheduler.add_job(
                self._execute_job,
                trigger=trigger,
                id=job_id,
                args=[biz.id],
                replace_existing=True,
                name=f"Weekly Autopilot: {biz.name}",
            )
            logger.info(
                "Scheduled %s every %s at %02d:00",
                job_id,
                biz.autopilot_day,
                biz.autopilot_hour,
            )

    def _execute_job(self, business_id: int) -> None:
        try:
            res = run_weekly_autopilot(business_id=business_id, db=self.db)
            logger.info(
                "Autopilot completed run #%s for business #%s (%s)",
                res.run_id,
                business_id,
                res.business_name,
            )
        except Exception:
            logger.exception("Autopilot failed for business #%s", business_id)

    def list_scheduled_jobs(self) -> list[dict]:
        jobs = []
        for job in self.scheduler.get_jobs():
            next_run = job.next_run_time.isoformat() if isinstance(job.next_run_time, datetime) else None
            jobs.append(
                {
                    "job_id": job.id,
                    "name": job.name,
                    "next_run_time": next_run,
                }
            )
        return jobs
