"""
subscriptions/tasks.py

Celery task entry point for the daily subscription lifecycle sweep.
Uses the same Redis-locked runner as the in-process ASGI scheduler so running
both Celery Beat and Daphne never triggers duplicate reminders on the same day.
"""

from celery import shared_task

from .scheduler import run_locked_daily_lifecycle


@shared_task(name="subscriptions.tasks.run_daily_subscription_lifecycle")
def run_daily_subscription_lifecycle(force: bool = False) -> dict:
    return run_locked_daily_lifecycle(force=force)
