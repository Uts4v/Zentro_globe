"""
Management command: python manage.py subscriptions_lifecycle

Run daily via cron / Railway scheduled job / Celery beat to:
- Send D-7, D-3, D-1 renewal and trial-ending reminders
- Transition expired trials & subscriptions into the 7-day grace period
- Apply scheduled downgrades at period end
- Suspend (soft-lock) accounts after the 7-day grace period ends
"""

from django.core.management.base import BaseCommand
from subscriptions.lifecycle import run_subscription_lifecycle


class Command(BaseCommand):
    help = "Run subscription renewal reminders, 7-day grace transitions, and post-grace suspensions."

    def handle(self, *args, **options):
        stats = run_subscription_lifecycle()
        self.stdout.write(
            self.style.SUCCESS(
                f"Subscription lifecycle complete: "
                f"checked={stats['checked']}, "
                f"reminders={stats['reminders_sent']}, "
                f"entered_grace={stats['entered_grace']}, "
                f"suspended={stats['suspended']}, "
                f"downgrades={stats['downgrades_applied']}"
            )
        )
