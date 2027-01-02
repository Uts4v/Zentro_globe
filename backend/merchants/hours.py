"""Opening-hours validation and open-now calculation for Discover/store profiles.

Hours are stored as a small JSON list so merchants can keep their own timezone
and we can show today's hours without a separate schedule table. Day 0 is
Monday, matching Python's ``date.weekday()``.
"""

from __future__ import annotations

import re
from datetime import datetime, time as dt_time
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from django.conf import settings
from django.utils import timezone

DAY_NAMES = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"]
_TIME_RE = re.compile(r"^([01]\d|2[0-3]):([0-5]\d)$")


def _parse_time(value: str) -> dt_time | None:
    if not isinstance(value, str):
        return None
    match = _TIME_RE.match(value.strip())
    if not match:
        return None
    return dt_time(int(match.group(1)), int(match.group(2)))


def validate_opening_hours(value) -> list[dict]:
    """Return a clean, sorted weekly schedule or raise ValueError."""
    if value in (None, ""):
        return []
    if not isinstance(value, list):
        raise ValueError("opening_hours must be a list of day entries.")

    cleaned: list[dict] = []
    seen: set[int] = set()
    for raw in value:
        if not isinstance(raw, dict):
            raise ValueError("Each opening-hours entry must be an object.")
        try:
            day = int(raw.get("day"))
        except (TypeError, ValueError):
            raise ValueError("Each opening-hours entry needs a day from 0 to 6.")
        if day < 0 or day > 6:
            raise ValueError("day must be between 0 (Monday) and 6 (Sunday).")
        if day in seen:
            raise ValueError("Each day can only appear once in opening_hours.")
        seen.add(day)

        closed = bool(raw.get("closed"))
        open_time = raw.get("open") or ""
        close_time = raw.get("close") or ""
        if closed:
            cleaned.append({"day": day, "closed": True, "open": "", "close": ""})
            continue
        if _parse_time(open_time) is None or _parse_time(close_time) is None:
            raise ValueError("Open and close times must use HH:MM (24-hour) format.")
        cleaned.append({
            "day": day,
            "closed": False,
            "open": open_time.strip(),
            "close": close_time.strip(),
        })
    return sorted(cleaned, key=lambda entry: entry["day"])


def _merchant_zone(tz_name: str | None) -> ZoneInfo:
    try:
        return ZoneInfo(tz_name or settings.TIME_ZONE)
    except (ZoneInfoNotFoundError, ValueError):
        try:
            return ZoneInfo(settings.TIME_ZONE)
        except Exception:
            return ZoneInfo("UTC")


def _local_now(tz_name: str | None, now=None) -> datetime:
    current = now or timezone.now()
    if timezone.is_naive(current):
        current = timezone.make_aware(current, timezone.utc)
    return current.astimezone(_merchant_zone(tz_name))


def _entry_for_day(opening_hours, day: int) -> dict | None:
    if not isinstance(opening_hours, list):
        return None
    for entry in opening_hours:
        if isinstance(entry, dict) and entry.get("day") == day:
            return entry
    return None


def today_hours(opening_hours, tz_name: str | None, now=None) -> dict | None:
    """Today's schedule entry (with a friendly day name), or None if unset."""
    if not opening_hours:
        return None
    local = _local_now(tz_name, now)
    entry = _entry_for_day(opening_hours, local.weekday())
    if entry is None:
        return None
    return {
        "day": entry.get("day"),
        "day_name": DAY_NAMES[entry.get("day", local.weekday())],
        "closed": bool(entry.get("closed")),
        "open": entry.get("open") or "",
        "close": entry.get("close") or "",
    }


def is_open_at(opening_hours, tz_name: str | None, now=None) -> bool | None:
    """Whether the current local time falls inside configured hours.

    Returns ``None`` when no hours are configured so callers can fall back to
    the merchant's manual open/closed switch.
    """
    if not opening_hours:
        return None
    local = _local_now(tz_name, now)
    entry = _entry_for_day(opening_hours, local.weekday())
    if entry is None:
        return False
    if entry.get("closed"):
        return False
    open_time = _parse_time(entry.get("open") or "")
    close_time = _parse_time(entry.get("close") or "")
    if open_time is None or close_time is None:
        return None
    current = local.time().replace(tzinfo=None)
    if close_time <= open_time:
        # Overnight window, e.g. 18:00 – 02:00.
        return current >= open_time or current < close_time
    return open_time <= current < close_time


def merchant_is_open_now(merchant, now=None) -> bool:
    """Manual switch is a master override; configured hours refine it."""
    if not merchant.is_open:
        return False
    computed = is_open_at(merchant.opening_hours, merchant.timezone, now)
    return merchant.is_open if computed is None else computed
