"""
subscriptions/signals.py

Keep MerchantSubscription flags in sync when a merchant's Brand link changes
or when Super Admin updates market/plan configuration.
"""

from __future__ import annotations

from django.db.models.signals import post_save
from django.dispatch import receiver

from .entitlements import sync_merchant_flags
from .models import MarketPricing, MerchantSubscription, SubscriptionPlan


@receiver(post_save, sender=MarketPricing)
def _sync_market_subscriptions_on_ird_toggle(sender, instance: MarketPricing, **kwargs):
    """When Super Admin flips Nepal IRD approval ON/OFF, re-sync merchant POS flags."""
    for sub in MerchantSubscription.objects.filter(market=instance).select_related("merchant", "plan", "market"):
        sync_merchant_flags(sub)


@receiver(post_save, sender=SubscriptionPlan)
def _sync_plan_subscriptions(sender, instance: SubscriptionPlan, **kwargs):
    for sub in MerchantSubscription.objects.filter(plan=instance).select_related("merchant", "plan", "market"):
        sync_merchant_flags(sub)
