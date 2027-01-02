"""
subscriptions/scheduler.py

Zero-cost, multi-replica-safe daily subscription lifecycle runner.

Runs inside the live web/ASGI server (Daphne / runserver) so Railway/Docker
deployments never require an extra paid cron container or manual daily runs:
- Skips automatically during management commands (migrate, test, collectstatic,
  makemigrations, shell, check, subscriptions_lifecycle, etc.).
- Uses a Redis-backed Django cache lock keyed by UTC date so even if Railway
  scales to multiple replicas (or Celery Beat also runs), the daily sweep only
  executes once per day.
- Closes stale DB connections before/after each run to keep PostgreSQL pools clean.
"""

from __future__ import annotations

import logging
import os
import sys
import threading
import time

from django.conf import settings
from django.core.cache import cache
from django.db import close_old_connections
from django.utils import timezone

from .lifecycle import run_subscription_lifecycle

logger = logging.getLogger("subscriptions.scheduler")

_LOCK = threading.Lock()
_STARTED = False

_SKIP_CLI_COMMANDS = frozenset({
    "test",
    "migrate",
    "makemigrations",
    "collectstatic",
    "check",
    "shell",
    "dbshell",
    "createsuperuser",
    "ensure_superuser",
    "loaddata",
    "dumpdata",
    "flush",
    "showmigrations",
    "sqlmigrate",
    "spectacular",
    "subscriptions_lifecycle",
    "celery",
})


def _should_start_in_process_scheduler() -> bool:
    """Only start the daemon thread when serving HTTP/ASGI traffic."""
    if not getattr(settings, "SUBSCRIPTIONS_AUTO_SCHEDULER_ENABLED", True):
        return False

    # Never start during pytest / Django test runner
    if "pytest" in sys.modules or any(arg in _SKIP_CLI_COMMANDS for arg in sys.argv[1:3]):
        return False

    # In Django's dev autoreloader, only start in the child worker (RUN_MAIN=true)
    if "runserver" in sys.argv and os.environ.get("RUN_MAIN") != "true":
        return False

    argv0 = os.path.basename(sys.argv[0]).lower() if sys.argv else ""
    if "manage.py" in argv0 and "runserver" not in sys.argv:
        return False

    return True


def run_locked_daily_lifecycle(*, force: bool = False, now=None) -> dict:
    """Run the subscription lifecycle sweep at most once per UTC day across replicas."""
    now = now or timezone.now()
    day_key = f"subscriptions:lifecycle:daily:{now.strftime('%Y-%m-%d')}"

    if not force:
        try:
            # cache.add is atomic on Redis (SET NX EX) and LocMemCache
            acquired = cache.add(day_key, "1", timeout=26 * 60 * 60)
        except Exception as exc:
            logger.warning("Cache lock check failed; skipping duplicate-risk sweep: %s", exc)
            return {"skipped": True, "reason": "cache_unavailable"}
        if not acquired:
            return {"skipped": True, "reason": "already_ran_today", "day": now.strftime("%Y-%m-%d")}

    close_old_connections()
    try:
        stats = run_subscription_lifecycle(now=now)
        stats["skipped"] = False
        logger.info(
            "Daily subscription lifecycle sweep finished: checked=%s reminders=%s grace=%s suspended=%s downgrades=%s",
            stats["checked"],
            stats["reminders_sent"],
            stats["entered_grace"],
            stats["suspended"],
            stats["downgrades_applied"],
        )
        return stats
    except Exception:
        # Release lock on unexpected failure so the next wake-up retries cleanly
        if not force:
            try:
                cache.delete(day_key)
            except Exception:
                pass
        logger.exception("Daily subscription lifecycle sweep failed")
        raise
    finally:
        close_old_connections()


def _scheduler_loop(interval_seconds: int, initial_delay_seconds: int) -> None:
    if initial_delay_seconds > 0:
        time.sleep(initial_delay_seconds)
    while True:
        try:
            run_locked_daily_lifecycle()
        except Exception:
            # Already logged inside run_locked_daily_lifecycle
            pass
        time.sleep(interval_seconds)


def start_daily_lifecycle_scheduler() -> bool:
    """Idempotently start the background daily lifecycle daemon thread."""
    global _STARTED
    if not _should_start_in_process_scheduler():
        return False

    with _LOCK:
        if _STARTED:
            return False
        _STARTED = True

    interval_seconds = max(
        300,
        int(getattr(settings, "SUBSCRIPTIONS_LIFECYCLE_INTERVAL_SECONDS", 6 * 60 * 60)),
    )
    initial_delay = max(
        5,
        int(getattr(settings, "SUBSCRIPTIONS_LIFECYCLE_INITIAL_DELAY_SECONDS", 30)),
    )
    thread = threading.Thread(
        target=_scheduler_loop,
        args=(interval_seconds, initial_delay),
        name="subscriptions-daily-lifecycle",
        daemon=True,
    )
    thread.start()
    logger.info(
        "Started automatic subscription daily lifecycle scheduler (check every %ss).",
        interval_seconds,
    )
    return True
