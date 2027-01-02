from django.apps import AppConfig


class SubscriptionsConfig(AppConfig):
    default_auto_field = "django.db.models.BigAutoField"
    name = "subscriptions"
    verbose_name = "Subscriptions & Billing"

    def ready(self):
        import subscriptions.signals  # noqa: F401
        from subscriptions.scheduler import start_daily_lifecycle_scheduler

        start_daily_lifecycle_scheduler()
