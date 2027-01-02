# merchants/brand_urls.py
"""Mounted at /api/brands/ — brand pages and owner-only brand management."""

from django.urls import path
from . import brand_views

urlpatterns = [
    # Owner dashboard and mutations. Specific paths come before <slug>.
    path("", brand_views.brand_create, name="brand-create"),
    path("me/", brand_views.brand_me, name="brand-me"),
    path("me/leave/", brand_views.brand_leave, name="brand-leave"),
    path("me/invites/", brand_views.brand_invite_create, name="brand-invite-create"),
    path("me/invites/<int:pk>/", brand_views.brand_invite_cancel, name="brand-invite-cancel"),
    path("me/branches/<int:pk>/", brand_views.brand_branch_remove, name="brand-branch-remove"),
    path("invites/<int:pk>/accept/", brand_views.brand_invite_accept, name="brand-invite-accept"),
    path("invites/<int:pk>/decline/", brand_views.brand_invite_decline, name="brand-invite-decline"),
    # Public brand page.
    path("<slug:slug>/", brand_views.brand_public, name="brand-public"),
]
