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
                    copy_language TEXT NOT NULL DEFAULT 'Indian English',
                    primary_goals_json TEXT NOT NULL,
                    channels_json TEXT NOT NULL,
                    usp TEXT NOT NULL,
                    upcoming_events TEXT NOT NULL,
                    upi_id TEXT NOT NULL DEFAULT '',
                    whatsapp_number TEXT NOT NULL DEFAULT '',
                    autopilot_enabled INTEGER NOT NULL DEFAULT 1,
                    autopilot_day TEXT NOT NULL DEFAULT 'mon',
                    autopilot_hour INTEGER NOT NULL DEFAULT 9,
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
            # Safe forward migration for existing local DBs
            cols = {row["name"] for row in conn.execute("PRAGMA table_info(businesses)").fetchall()}
            if "copy_language" not in cols:
                conn.execute("ALTER TABLE businesses ADD COLUMN copy_language TEXT NOT NULL DEFAULT 'Indian English'")
            if "upi_id" not in cols:
                conn.execute("ALTER TABLE businesses ADD COLUMN upi_id TEXT NOT NULL DEFAULT ''")
            if "whatsapp_number" not in cols:
                conn.execute("ALTER TABLE businesses ADD COLUMN whatsapp_number TEXT NOT NULL DEFAULT ''")

    def _seed_demo_businesses(self) -> None:
        with self._connect() as conn:
            count = conn.execute("SELECT COUNT(*) FROM businesses").fetchone()[0]
            if count > 0:
                return

        samples = [
            BusinessProfileCreate(
                name="Spice Route Kitchen",
                venue_type="Family Restaurant / Casual Dining",
                location="Hyderabad - Jubilee Hills",
                target_audience="Local families, IT professionals from HITEC City, and weekend biryani & grill lovers",
                signature_items=[
                    "Handi Hyderabadi Dum Biryani",
                    "Guntur Gongura Chicken Starter",
                    "Irani Chai & Osmania Biscuit Platter",
                    "Smoked Paneer Tikka Masala",
                ],
                slow_days=["Tuesday", "Wednesday"],
                peak_days=["Friday", "Saturday", "Sunday"],
                average_check=850.0,
                currency="₹",
                monthly_marketing_budget=18000.0,
                brand_voice="Warm Indian Hospitality (Athithi Devo Bhava)",
                copy_language="Indian English",
                primary_goals=[
                    "Fill Slow Midweek Days",
                    "Shift Swiggy/Zomato/OTA Guests to Direct",
                    "Increase Repeat Local Guests",
                ],
                channels=["Instagram", "WhatsApp", "Google Maps / GBP", "YouTube Shorts"],
                usp="Slow-cooked copper-handi recipes, zero artificial colours, and warm family courtyard seating",
                upcoming_events="IPL Match Screening Nights, Festive Family Feast Boxes, Sankranti / Diwali Catering Pre-Orders",
                upi_id="spiceroutekitchen@okaxis",
                whatsapp_number="+919848012345",
                autopilot_enabled=True,
                autopilot_day="mon",
                autopilot_hour=9,
            ),
            BusinessProfileCreate(
                name="Filter & Crumb Cafe",
                venue_type="Cafe / Chai & Coffee House",
                location="Bengaluru - Indiranagar",
                target_audience="Startup founders, remote workers, college students, and weekend brunch groups",
                signature_items=[
                    "Chikmagalur Filter Kaapi Cold Brew",
                    "Twice-Baked Cardamom Pistachio Croissant",
                    "Ghee Podi Avocado Sourdough Toast",
                    "Masala Chai Basque Cheesecake",
                ],
                slow_days=["Tuesday", "Thursday"],
                peak_days=["Saturday", "Sunday"],
                average_check=480.0,
                currency="₹",
                monthly_marketing_budget=15000.0,
                brand_voice="Friendly Hinglish & Youthful",
                copy_language="Hinglish (English + Hindi Vibe)",
                primary_goals=[
                    "Fill Slow Midweek Days",
                    "Increase Repeat Local Guests",
                    "Festival, IPL & Seasonal Promotions",
                ],
                channels=["Instagram", "WhatsApp", "Google Maps / GBP"],
                usp="Single-estate Chikmagalur beans roasted weekly, fresh bakes at 7 AM, and power-socket coworking tables",
                upcoming_events="Monsoon Filter Kaapi & Bake Combos, Diwali Artisanal Gift Hampers, Weekend Latte Art Jams",
                upi_id="filterandcrumb@okhdfcbank",
                whatsapp_number="+919900112233",
                autopilot_enabled=True,
                autopilot_day="sun",
                autopilot_hour=18,
            ),
            BusinessProfileCreate(
                name="The Banyan Courtyard Homestay",
                venue_type="Boutique Hotel / Homestay / Resort",
                location="Jaipur - C-Scheme",
                target_audience="Weekend road-trippers from Delhi-NCR, boutique heritage travellers, and midweek workcation guests",
                signature_items=[
                    "Heritage Jharokha Courtyard Suite",
                    "Rooftop Dal Baati & Sunset Kulhad Chai Experience",
                    "Midweek Workcation 3-Night Direct Stay Package",
                ],
                slow_days=["Monday", "Tuesday", "Wednesday"],
                peak_days=["Friday", "Saturday", "Sunday"],
                average_check=5200.0,
                currency="₹",
                monthly_marketing_budget=25000.0,
                brand_voice="Cozy & Heritage Boutique",
                copy_language="Indian English",
                primary_goals=[
                    "Shift Swiggy/Zomato/OTA Guests to Direct",
                    "Fill Slow Midweek Days",
                    "Raise Average Bill / Room ADR",
                ],
                channels=["Instagram", "WhatsApp", "Google Maps / GBP", "Email"],
                usp="14-room restored haveli with lush banyan garden, home-cooked Rajasthani breakfast, and 0% direct-booking surcharge",
                upcoming_events="Long Weekend Getaways, Winter Heritage Season, Holi & Diwali Courtyard Celebrations",
                upi_id="banyancourtyard@okicici",
                whatsapp_number="+919829054321",
                autopilot_enabled=True,
                autopilot_day="mon",
                autopilot_hour=10,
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
            copy_language=row["copy_language"] if "copy_language" in row.keys() else "Indian English",
            primary_goals=json.loads(row["primary_goals_json"]),
            channels=json.loads(row["channels_json"]),
            usp=row["usp"],
            upcoming_events=row["upcoming_events"],
            upi_id=row["upi_id"] if "upi_id" in row.keys() else "",
            whatsapp_number=row["whatsapp_number"] if "whatsapp_number" in row.keys() else "",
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
                    brand_voice, copy_language, primary_goals_json, channels_json,
                    usp, upcoming_events, upi_id, whatsapp_number,
                    autopilot_enabled, autopilot_day, autopilot_hour, created_at, updated_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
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
                    profile.copy_language,
                    json.dumps(profile.primary_goals),
                    json.dumps(profile.channels),
                    profile.usp,
                    profile.upcoming_events,
                    profile.upi_id,
                    profile.whatsapp_number,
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
                    brand_voice = ?, copy_language = ?, primary_goals_json = ?, channels_json = ?,
                    usp = ?, upcoming_events = ?, upi_id = ?, whatsapp_number = ?,
                    autopilot_enabled = ?, autopilot_day = ?, autopilot_hour = ?, updated_at = ?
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
                    profile.copy_language,
                    json.dumps(profile.primary_goals),
                    json.dumps(profile.channels),
                    profile.usp,
                    profile.upcoming_events,
                    profile.upi_id,
                    profile.whatsapp_number,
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
