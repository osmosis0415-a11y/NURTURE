from __future__ import annotations

import json
import sqlite3
from contextlib import contextmanager
from datetime import datetime, timezone
from pathlib import Path
from typing import Iterator

from nurture.config import settings
from nurture.models import (
    AutopilotConfigUpdate,
    BusinessProfile,
    BusinessProfileCreate,
    StrategyRunResult,
)


class Database:
    def __init__(self, db_path: Path | None = None) -> None:
        self.db_path = db_path or settings.resolved_db_path()
        self.db_path.parent.mkdir(parents=True, exist_ok=True)
        self._init_schema()
        self._seed_demo_businesses()

    @contextmanager
    def _connect(self) -> Iterator[sqlite3.Connection]:
        conn = sqlite3.connect(self.db_path)
        conn.row_factory = sqlite3.Row
        try:
            yield conn
            conn.commit()
        finally:
            conn.close()

    def _init_schema(self) -> None:
        with self._connect() as conn:
            conn.executescript(
                """
                CREATE TABLE IF NOT EXISTS businesses (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    name TEXT NOT NULL,
                    venue_type TEXT NOT NULL,
                    location TEXT NOT NULL,
                    target_audience TEXT NOT NULL,
                    signature_items_json TEXT NOT NULL,
                    slow_days_json TEXT NOT NULL,
                    peak_days_json TEXT NOT NULL,
                    average_check REAL NOT NULL,
                    currency TEXT NOT NULL,
                    monthly_marketing_budget REAL NOT NULL,
                    brand_voice TEXT NOT NULL,
                    primary_goals_json TEXT NOT NULL,
                    channels_json TEXT NOT NULL,
                    usp TEXT NOT NULL,
                    upcoming_events TEXT NOT NULL,
                    autopilot_enabled INTEGER NOT NULL DEFAULT 1,
                    autopilot_day TEXT NOT NULL DEFAULT 'mon',
                    autopilot_hour INTEGER NOT NULL DEFAULT 8,
                    created_at TEXT NOT NULL,
                    updated_at TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS strategy_runs (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    business_id INTEGER NOT NULL,
                    run_type TEXT NOT NULL,
                    provider_used TEXT NOT NULL,
                    payload_json TEXT NOT NULL,
                    exported_files_json TEXT NOT NULL,
                    created_at TEXT NOT NULL,
                    FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE
                );
                """
            )

    def _seed_demo_businesses(self) -> None:
        with self._connect() as conn:
            count = conn.execute("SELECT COUNT(*) FROM businesses").fetchone()[0]
            if count > 0:
                return

        samples = [
            BusinessProfileCreate(
                name="Ember & Olive Bistro",
                venue_type="Restaurant",
                location="Austin, TX - South Congress",
                target_audience="Local foodies, date-night couples, and neighborhood young professionals (26-45)",
                signature_items=[
                    "Wood-Fired Short Rib Flatbread",
                    "Smoked Rosemary Negroni",
                    "Burrata & Heirloom Peach Tartine",
                    "Truffle Mushroom Gnocchi",
                ],
                slow_days=["Tuesday", "Wednesday"],
                peak_days=["Friday", "Saturday"],
                average_check=44.0,
                currency="$",
                monthly_marketing_budget=850.0,
                brand_voice="Warm & Neighborhood-Friendly",
                primary_goals=[
                    "Fill Slow Days",
                    "Increase Repeat Guests",
                    "Raise Average Check / ADR",
                ],
                channels=["Instagram", "TikTok", "WhatsApp", "Email"],
                usp="Open wood-fire kitchen, house-infused cocktails, and cozy string-lit patio",
                upcoming_events="Holiday Feast Pre-Orders, New Year's Eve Tasting Menu, Winter Patio Nights",
                autopilot_enabled=True,
                autopilot_day="mon",
                autopilot_hour=8,
            ),
            BusinessProfileCreate(
                name="The Harborlight Inn",
                venue_type="Boutique Hotel / B&B",
                location="Charleston, SC - Historic District",
                target_audience="Weekend couples, remote-work midweek travelers, and culinary tourists",
                signature_items=[
                    "Courtyard Balcony King Suite",
                    "Chef's Rooftop Breakfast & Mimosa Package",
                    "Midweek Work-From-Inn 3-Night Bundle",
                ],
                slow_days=["Monday", "Tuesday", "Wednesday"],
                peak_days=["Friday", "Saturday", "Sunday"],
                average_check=245.0,
                currency="$",
                monthly_marketing_budget=1500.0,
                brand_voice="Cozy & Boutique",
                primary_goals=[
                    "Fill Slow Days",
                    "Grow Direct Bookings / Orders",
                    "Increase Repeat Guests",
                ],
                channels=["Instagram", "Email", "SMS", "WhatsApp"],
                usp="18-room restored carriage house with private garden courtyard and complimentary evening wine hour",
                upcoming_events="Winter Coastal Getaway, Valentine's Early-Bird Direct Booking Offer",
                autopilot_enabled=True,
                autopilot_day="mon",
                autopilot_hour=9,
            ),
            BusinessProfileCreate(
                name="Roast & Crumb Bakery Cafe",
                venue_type="Cafe / Coffee Shop",
                location="Bengaluru - Indiranagar",
                target_audience="Remote workers, morning commuters, college students, and weekend brunch groups",
                signature_items=[
                    "Cardamom Cold Brew Tonic",
                    "Twice-Baked Pistachio Croissant",
                    "Sourdough Avocado & Chili Egg Toast",
                ],
                slow_days=["Tuesday", "Thursday"],
                peak_days=["Saturday", "Sunday"],
                average_check=480.0,
                currency="₹",
                monthly_marketing_budget=25000.0,
                brand_voice="Artisanal & Craft-Focused",
                primary_goals=[
                    "Fill Slow Days",
                    "Increase Repeat Guests",
                    "Launch Seasonal Menu / Offer",
                ],
                channels=["Instagram", "WhatsApp", "Email"],
                usp="Small-batch single-origin roasts baked fresh every morning at 6:30 AM with fast Wi-Fi workspaces",
                upcoming_events="Winter Spice Menu Drop, Christmas Stollen & Hamper Pre-Orders",
                autopilot_enabled=True,
                autopilot_day="sun",
                autopilot_hour=18,
            ),
        ]
        for sample in samples:
            self.create_business(sample)

    @staticmethod
    def _row_to_business(row: sqlite3.Row) -> BusinessProfile:
        return BusinessProfile(
            id=row["id"],
            name=row["name"],
            venue_type=row["venue_type"],
            location=row["location"],
            target_audience=row["target_audience"],
            signature_items=json.loads(row["signature_items_json"]),
            slow_days=json.loads(row["slow_days_json"]),
            peak_days=json.loads(row["peak_days_json"]),
            average_check=row["average_check"],
            currency=row["currency"],
            monthly_marketing_budget=row["monthly_marketing_budget"],
            brand_voice=row["brand_voice"],
            primary_goals=json.loads(row["primary_goals_json"]),
            channels=json.loads(row["channels_json"]),
            usp=row["usp"],
            upcoming_events=row["upcoming_events"],
            autopilot_enabled=bool(row["autopilot_enabled"]),
            autopilot_day=row["autopilot_day"],
            autopilot_hour=row["autopilot_hour"],
            created_at=row["created_at"],
            updated_at=row["updated_at"],
        )

    def list_businesses(self) -> list[BusinessProfile]:
        with self._connect() as conn:
            rows = conn.execute("SELECT * FROM businesses ORDER BY id ASC").fetchall()
        return [self._row_to_business(r) for r in rows]

    def get_business(self, business_id: int) -> BusinessProfile | None:
        with self._connect() as conn:
            row = conn.execute("SELECT * FROM businesses WHERE id = ?", (business_id,)).fetchone()
        return self._row_to_business(row) if row else None

    def create_business(self, profile: BusinessProfileCreate) -> BusinessProfile:
        now = datetime.now(timezone.utc).isoformat(timespec="seconds")
        with self._connect() as conn:
            cur = conn.execute(
                """
                INSERT INTO businesses (
                    name, venue_type, location, target_audience,
                    signature_items_json, slow_days_json, peak_days_json,
                    average_check, currency, monthly_marketing_budget,
                    brand_voice, primary_goals_json, channels_json,
                    usp, upcoming_events, autopilot_enabled,
                    autopilot_day, autopilot_hour, created_at, updated_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    profile.name,
                    profile.venue_type,
                    profile.location,
                    profile.target_audience,
                    json.dumps(profile.signature_items),
                    json.dumps(profile.slow_days),
                    json.dumps(profile.peak_days),
                    profile.average_check,
                    profile.currency,
                    profile.monthly_marketing_budget,
                    profile.brand_voice,
                    json.dumps(profile.primary_goals),
                    json.dumps(profile.channels),
                    profile.usp,
                    profile.upcoming_events,
                    int(profile.autopilot_enabled),
                    profile.autopilot_day,
                    profile.autopilot_hour,
                    now,
                    now,
                ),
            )
            business_id = cur.lastrowid
        created = self.get_business(int(business_id))
        assert created is not None
        return created

    def update_business(self, business_id: int, profile: BusinessProfileCreate) -> BusinessProfile | None:
        if not self.get_business(business_id):
            return None
        now = datetime.now(timezone.utc).isoformat(timespec="seconds")
        with self._connect() as conn:
            conn.execute(
                """
                UPDATE businesses SET
                    name = ?, venue_type = ?, location = ?, target_audience = ?,
                    signature_items_json = ?, slow_days_json = ?, peak_days_json = ?,
                    average_check = ?, currency = ?, monthly_marketing_budget = ?,
                    brand_voice = ?, primary_goals_json = ?, channels_json = ?,
                    usp = ?, upcoming_events = ?, autopilot_enabled = ?,
                    autopilot_day = ?, autopilot_hour = ?, updated_at = ?
                WHERE id = ?
                """,
                (
                    profile.name,
                    profile.venue_type,
                    profile.location,
                    profile.target_audience,
                    json.dumps(profile.signature_items),
                    json.dumps(profile.slow_days),
                    json.dumps(profile.peak_days),
                    profile.average_check,
                    profile.currency,
                    profile.monthly_marketing_budget,
                    profile.brand_voice,
                    json.dumps(profile.primary_goals),
                    json.dumps(profile.channels),
                    profile.usp,
                    profile.upcoming_events,
                    int(profile.autopilot_enabled),
                    profile.autopilot_day,
                    profile.autopilot_hour,
                    now,
                    business_id,
                ),
            )
        return self.get_business(business_id)

    def update_autopilot(self, business_id: int, cfg: AutopilotConfigUpdate) -> BusinessProfile | None:
        if not self.get_business(business_id):
            return None
        now = datetime.now(timezone.utc).isoformat(timespec="seconds")
        with self._connect() as conn:
            conn.execute(
                """
                UPDATE businesses
                SET autopilot_enabled = ?, autopilot_day = ?, autopilot_hour = ?, updated_at = ?
                WHERE id = ?
                """,
                (int(cfg.autopilot_enabled), cfg.autopilot_day, cfg.autopilot_hour, now, business_id),
            )
        return self.get_business(business_id)

    def delete_business(self, business_id: int) -> bool:
        with self._connect() as conn:
            cur = conn.execute("DELETE FROM businesses WHERE id = ?", (business_id,))
        return cur.rowcount > 0

    def save_run(self, result: StrategyRunResult) -> StrategyRunResult:
        with self._connect() as conn:
            cur = conn.execute(
                """
                INSERT INTO strategy_runs (
                    business_id, run_type, provider_used,
                    payload_json, exported_files_json, created_at
                ) VALUES (?, ?, ?, ?, ?, ?)
                """,
                (
                    result.business_id,
                    result.run_type,
                    result.provider_used,
                    result.model_dump_json(),
                    json.dumps(result.exported_files),
                    result.created_at,
                ),
            )
            run_id = int(cur.lastrowid)
        result.run_id = run_id
        with self._connect() as conn:
            conn.execute(
                "UPDATE strategy_runs SET payload_json = ? WHERE id = ?",
                (result.model_dump_json(), run_id),
            )
        return result

    def list_runs(self, business_id: int | None = None, limit: int = 20) -> list[dict]:
        with self._connect() as conn:
            if business_id is not None:
                rows = conn.execute(
                    """
                    SELECT r.id, r.business_id, b.name AS business_name, r.run_type,
                           r.provider_used, r.exported_files_json, r.created_at
                    FROM strategy_runs r
                    JOIN businesses b ON b.id = r.business_id
                    WHERE r.business_id = ?
                    ORDER BY r.id DESC
                    LIMIT ?
                    """,
                    (business_id, limit),
                ).fetchall()
            else:
                rows = conn.execute(
                    """
                    SELECT r.id, r.business_id, b.name AS business_name, r.run_type,
                           r.provider_used, r.exported_files_json, r.created_at
                    FROM strategy_runs r
                    JOIN businesses b ON b.id = r.business_id
                    ORDER BY r.id DESC
                    LIMIT ?
                    """,
                    (limit,),
                ).fetchall()
        return [
            {
                "run_id": r["id"],
                "business_id": r["business_id"],
                "business_name": r["business_name"],
                "run_type": r["run_type"],
                "provider_used": r["provider_used"],
                "exported_files": json.loads(r["exported_files_json"]),
                "created_at": r["created_at"],
            }
            for r in rows
        ]

    def get_run(self, run_id: int) -> StrategyRunResult | None:
        with self._connect() as conn:
            row = conn.execute("SELECT payload_json FROM strategy_runs WHERE id = ?", (run_id,)).fetchone()
        if not row:
            return None
        return StrategyRunResult.model_validate_json(row["payload_json"])

    def get_latest_run(self, business_id: int) -> StrategyRunResult | None:
        with self._connect() as conn:
            row = conn.execute(
                "SELECT payload_json FROM strategy_runs WHERE business_id = ? ORDER BY id DESC LIMIT 1",
                (business_id,),
            ).fetchone()
        if not row:
            return None
        return StrategyRunResult.model_validate_json(row["payload_json"])
