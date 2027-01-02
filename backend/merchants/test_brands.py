"""Brand + branches API tests (V1 connected branch pages)."""

from django.contrib.auth import get_user_model
from django.core.cache import cache
from django.test import TestCase
from django.urls import reverse
from rest_framework.test import APIClient, APIRequestFactory, force_authenticate

from merchants.brand_views import brand_create
from merchants.models import Brand, BrandInvitation, MerchantProfile
from notifications.models import Notification


def _make_merchant(name, slug, *, approved=True, brand=None):
    user = get_user_model().objects.create_user(
        username=f"{slug}-owner",
        email=f"{slug}@test.com",
        password="Pass123!",
        role="merchant",
    )
    profile = MerchantProfile.objects.create(
        user=user,
        business_name=name,
        slug=slug,
        city="Kathmandu",
        area="Thamel",
        address=f"{name} Street",
        is_approved=approved,
        is_open=True,
        brand=brand,
    )
    return profile


class BrandApiTests(TestCase):
    def setUp(self):
        cache.clear()
        self.client = APIClient()
        self.owner = _make_merchant("Home Cafe", "home-cafe")
        self.branch = _make_merchant("Branch Cafe", "branch-cafe")
        self.other = _make_merchant("Other Cafe", "other-cafe")
        self.unapproved = _make_merchant("Draft Cafe", "draft-cafe", approved=False)
        self.client.force_authenticate(self.owner.user)
        self.public_url = reverse("brand-public", kwargs={"slug": "home-cafe"})

    def _create_brand(self, name="Himalayan Brew", **extra):
        res = self.client.post(
            reverse("brand-create"),
            {"name": name, "description": "Coffee across the valley.", **extra},
            format="json",
        )
        self.assertEqual(res.status_code, 201, res.data)
        return Brand.objects.get(owner=self.owner.user), res

    def _invite(self, target_slug="branch-cafe"):
        res = self.client.post(
            reverse("brand-invite-create"),
            {"merchant_slug": target_slug},
            format="json",
        )
        self.assertEqual(res.status_code, 201, res.data)
        return BrandInvitation.objects.get(merchant__slug=target_slug, status="pending")

    def _join_branch(self, target_slug="branch-cafe"):
        invite = self._invite(target_slug)
        branch_client = APIClient()
        branch_client.force_authenticate(
            user=MerchantProfile.objects.get(slug=target_slug).user
        )
        res = branch_client.post(
            reverse("brand-invite-accept", kwargs={"pk": invite.pk}), format="json"
        )
        self.assertEqual(res.status_code, 200, res.data)
        return MerchantProfile.objects.get(slug=target_slug), branch_client

    # ── Creation, editing, public page ──────────────────────────────────────

    def test_create_brand_links_owner_store_and_public_page(self):
        brand, res = self._create_brand(logo_url="https://cdn.test/brand.png")
        self.assertEqual(brand.slug, "himalayan-brew")
        self.assertEqual(res.data["owned_brand"]["name"], "Himalayan Brew")
        self.assertEqual(len(res.data["owned_brand"]["branches"]), 1)
        self.assertTrue(res.data["owned_brand"]["branches"][0]["is_owner_branch"])
        self.assertTrue(res.data["current_brand"]["is_owner"])

        self.owner.refresh_from_db()
        self.assertEqual(self.owner.brand, brand)

        # Public brand page is visible without auth.
        public = APIClient().get(reverse("brand-public", kwargs={"slug": brand.slug}))
        self.assertEqual(public.status_code, 200)
        self.assertEqual(public.data["name"], "Himalayan Brew")
        self.assertEqual([b["slug"] for b in public.data["branches"]], ["home-cafe"])

        # Branch storefront payloads carry the compact brand badge.
        merchant = APIClient().get(reverse("merchant-by-slug", kwargs={"slug": "home-cafe"}))
        self.assertEqual(merchant.status_code, 200)
        self.assertEqual(
            merchant.data["brand"],
            {
                "id": brand.id,
                "name": brand.name,
                "slug": brand.slug,
                "logo_url": "https://cdn.test/brand.png",
                "theme_color": "",
            },
        )

    def test_brand_slug_generates_suffix_and_rejects_invalid_fields(self):
        self._create_brand(name="Himalayan Brew")
        second = _make_merchant("Second Cafe", "second-cafe")
        client = APIClient()
        client.force_authenticate(second.user)
        res = client.post(reverse("brand-create"), {"name": "Himalayan Brew"}, format="json")
        self.assertEqual(res.status_code, 201, res.data)
        self.assertEqual(res.data["owned_brand"]["slug"], "himalayan-brew-1")

        # An explicit duplicate slug is rejected, as is a missing name.
        res = client.patch(reverse("brand-me"), {"slug": "himalayan-brew"}, format="json")
        self.assertEqual(res.status_code, 400)
        third = _make_merchant("Third Cafe", "third-cafe")
        client2 = APIClient()
        client2.force_authenticate(third.user)
        res = client2.post(
            reverse("brand-create"),
            {"name": "Third", "theme_color": "orange"},
            format="json",
        )
        self.assertEqual(res.status_code, 400)
        res = client2.post(reverse("brand-create"), {"name": "  "}, format="json")
        self.assertEqual(res.status_code, 400)

    def test_cannot_create_brand_when_store_is_already_a_branch_or_owns_one(self):
        self._create_brand()
        res = self.client.post(reverse("brand-create"), {"name": "Another"}, format="json")
        self.assertEqual(res.status_code, 400)

        brand = Brand.objects.get(owner=self.owner.user)
        self.branch.brand = brand
        self.branch.save(update_fields=["brand"])
        branch_client = APIClient()
        branch_client.force_authenticate(self.branch.user)
        res = branch_client.post(reverse("brand-create"), {"name": "Branch Brand"}, format="json")
        self.assertEqual(res.status_code, 400)
        self.assertIn("already linked", res.data["error"])

    def test_update_brand_updates_public_cache_and_old_slug(self):
        brand, _ = self._create_brand()
        public_url = reverse("brand-public", kwargs={"slug": brand.slug})
        self.assertEqual(APIClient().get(public_url).data["name"], "Himalayan Brew")

        res = self.client.patch(
            reverse("brand-me"),
            {"name": "Himalayan Roasters", "slug": "himalayan-roasters", "theme_color": "#EA580C"},
            format="json",
        )
        self.assertEqual(res.status_code, 200, res.data)
        self.assertEqual(res.data["owned_brand"]["theme_color"], "#ea580c")
        self.assertEqual(APIClient().get(public_url).status_code, 404)
        new_public = APIClient().get(
            reverse("brand-public", kwargs={"slug": "himalayan-roasters"})
        )
        self.assertEqual(new_public.status_code, 200)
        self.assertEqual(new_public.data["name"], "Himalayan Roasters")

    def test_only_owner_can_edit_brand_and_staff_mode_is_rejected(self):
        self._create_brand()
        other_client = APIClient()
        other_client.force_authenticate(self.other.user)
        res = other_client.patch(reverse("brand-me"), {"name": "Hijacked"}, format="json")
        self.assertEqual(res.status_code, 400)
        self.assertIn("don't have a brand", res.data["error"])

        # Direct view call simulating an employee in staff mode.
        factory = APIRequestFactory()
        request = factory.post(reverse("brand-create"), {"name": "Staff Brand"}, format="json")
        force_authenticate(request, user=self.other.user)
        request.is_staff_mode = True
        response = brand_create(request)
        self.assertEqual(response.status_code, 403)

    # ── Invitations ─────────────────────────────────────────────────────────

    def test_invite_notification_and_accept_flow(self):
        brand, _ = self._create_brand()
        invite = self._invite()

        notification = Notification.objects.filter(
            user=self.branch.user,
            notification_type=Notification.TYPE_BRAND_INVITE,
        ).first()
        self.assertIsNotNone(notification)
        self.assertIn("Himalayan Brew", notification.title)
        self.assertEqual(notification.context_url, "/merchant/brand")

        # Until accepted, the branch is not on the public brand page.
        public = APIClient().get(reverse("brand-public", kwargs={"slug": brand.slug}))
        self.assertEqual([b["slug"] for b in public.data["branches"]], ["home-cafe"])

        branch_client = APIClient()
        branch_client.force_authenticate(self.branch.user)
        # Another merchant cannot accept this branch's invitation.
        other_client = APIClient()
        other_client.force_authenticate(self.other.user)
        blocked = other_client.post(
            reverse("brand-invite-accept", kwargs={"pk": invite.pk}), format="json"
        )
        self.assertEqual(blocked.status_code, 404)

        res = branch_client.post(
            reverse("brand-invite-accept", kwargs={"pk": invite.pk}), format="json"
        )
        self.assertEqual(res.status_code, 200, res.data)
        self.assertFalse(res.data["current_brand"]["is_owner"])
        self.assertEqual(res.data["current_brand"]["brand"]["slug"], brand.slug)

        self.branch.refresh_from_db()
        self.assertEqual(self.branch.brand, brand)
        invite.refresh_from_db()
        self.assertEqual(invite.status, BrandInvitation.STATUS_ACCEPTED)

        public = APIClient().get(reverse("brand-public", kwargs={"slug": brand.slug}))
        self.assertEqual(
            sorted(b["slug"] for b in public.data["branches"]),
            ["branch-cafe", "home-cafe"],
        )

    def test_invite_validation_rules(self):
        brand, _ = self._create_brand()

        for slug in ("home-cafe", "draft-cafe"):
            res = self.client.post(
                reverse("brand-invite-create"), {"merchant_slug": slug}, format="json"
            )
            self.assertEqual(res.status_code, 400, (slug, res.data))
        self.assertEqual(
            self.client.post(
                reverse("brand-invite-create"), {"merchant_slug": "nope"}, format="json"
            ).status_code,
            404,
        )

        # Duplicate pending invites are rejected.
        self._invite()
        res = self.client.post(
            reverse("brand-invite-create"), {"merchant_slug": "branch-cafe"}, format="json"
        )
        self.assertEqual(res.status_code, 400)

        # A branch that is already in a brand cannot be invited again.
        self.branch.brand = brand
        self.branch.save(update_fields=["brand"])
        BrandInvitation.objects.filter(merchant=self.branch).update(status="cancelled")
        res = self.client.post(
            reverse("brand-invite-create"), {"merchant_slug": "branch-cafe"}, format="json"
        )
        self.assertEqual(res.status_code, 400)

        # A storefront owner who already manages a brand cannot be invited.
        self.branch.brand = None
        self.branch.save(update_fields=["brand"])
        Brand.objects.create(name="Other Brand", slug="other-brand", owner=self.other.user)
        res = self.client.post(
            reverse("brand-invite-create"), {"merchant_slug": "other-cafe"}, format="json"
        )
        self.assertEqual(res.status_code, 400)
        self.assertIn("manages a brand", res.data["error"])

    def test_invite_cancel_and_decline(self):
        brand, _ = self._create_brand()
        invite = self._invite()
        res = self.client.delete(
            reverse("brand-invite-cancel", kwargs={"pk": invite.pk}), format="json"
        )
        self.assertEqual(res.status_code, 200, res.data)
        self.assertEqual(res.data["owned_brand"]["pending_invitations"], [])
        invite.refresh_from_db()
        self.assertEqual(invite.status, BrandInvitation.STATUS_CANCELLED)

        invite = self._invite()
        branch_client = APIClient()
        branch_client.force_authenticate(self.branch.user)
        res = branch_client.post(
            reverse("brand-invite-decline", kwargs={"pk": invite.pk}), format="json"
        )
        self.assertEqual(res.status_code, 200, res.data)
        invite.refresh_from_db()
        self.assertEqual(invite.status, BrandInvitation.STATUS_DECLINED)
        self.branch.refresh_from_db()
        self.assertIsNone(self.branch.brand)

        res = self.client.delete(
            reverse("brand-invite-cancel", kwargs={"pk": invite.pk}), format="json"
        )
        self.assertEqual(res.status_code, 404)
        res = branch_client.post(
            reverse("brand-invite-accept", kwargs={"pk": invite.pk}), format="json"
        )
        self.assertEqual(res.status_code, 404)

    def test_incoming_invitation_dashboard_and_branch_cannot_own_two_brands(self):
        brand, _ = self._create_brand()
        invite = self._invite()
        branch_client = APIClient()
        branch_client.force_authenticate(self.branch.user)
        dash = branch_client.get(reverse("brand-me"))
        self.assertEqual(dash.status_code, 200)
        self.assertEqual(len(dash.data["incoming_invitations"]), 1)
        self.assertEqual(dash.data["incoming_invitations"][0]["brand"]["slug"], brand.slug)

        # Making this branch an owner cancels pending incoming invitations.
        res = branch_client.post(reverse("brand-create"), {"name": "Branch Own Brand"}, format="json")
        self.assertEqual(res.status_code, 201, res.data)
        invite.refresh_from_db()
        self.assertEqual(invite.status, BrandInvitation.STATUS_CANCELLED)
        res = branch_client.post(
            reverse("brand-invite-accept", kwargs={"pk": invite.pk}), format="json"
        )
        self.assertEqual(res.status_code, 404)

    # ── Remove, leave, delete, visibility, cache ────────────────────────────

    def test_remove_branch_and_leave_brand(self):
        brand, _ = self._create_brand()
        joined, branch_client = self._join_branch()
        public_url = reverse("brand-public", kwargs={"slug": brand.slug})
        self.assertEqual(len(APIClient().get(public_url).data["branches"]), 2)

        # The owner cannot remove their own home store.
        res = self.client.delete(
            reverse("brand-branch-remove", kwargs={"pk": self.owner.pk}), format="json"
        )
        self.assertEqual(res.status_code, 400)

        res = self.client.delete(
            reverse("brand-branch-remove", kwargs={"pk": joined.pk}), format="json"
        )
        self.assertEqual(res.status_code, 200, res.data)
        joined.refresh_from_db()
        self.assertIsNone(joined.brand)
        self.assertEqual([b["slug"] for b in APIClient().get(public_url).data["branches"]], ["home-cafe"])

        # Re-invite and let the branch leave itself.
        joined, branch_client = self._join_branch()
        res = branch_client.post(reverse("brand-leave"), format="json")
        self.assertEqual(res.status_code, 200, res.data)
        joined.refresh_from_db()
        self.assertIsNone(joined.brand)
        self.assertIsNone(res.data["current_brand"])

        # Owner cannot leave their own brand.
        res = self.client.post(reverse("brand-leave"), format="json")
        self.assertEqual(res.status_code, 400)

    def test_delete_brand_unlinks_branches_and_keeps_profiles(self):
        brand, _ = self._create_brand()
        joined, branch_client = self._join_branch()
        public_url = reverse("brand-public", kwargs={"slug": brand.slug})
        self.assertEqual(APIClient().get(public_url).status_code, 200)

        res = self.client.delete(reverse("brand-me"), format="json")
        self.assertEqual(res.status_code, 200, res.data)
        self.assertIsNone(res.data["owned_brand"])
        self.assertFalse(Brand.objects.filter(pk=brand.pk).exists())
        self.owner.refresh_from_db()
        joined.refresh_from_db()
        self.assertIsNone(self.owner.brand)
        self.assertIsNone(joined.brand)
        self.assertTrue(MerchantProfile.objects.filter(pk=joined.pk).exists())
        self.assertEqual(APIClient().get(public_url).status_code, 404)

    def test_public_brand_only_lists_approved_branches(self):
        brand, _ = self._create_brand()
        joined, _ = self._join_branch()
        # Link an unapproved store directly to prove the public filter.
        self.unapproved.brand = brand
        self.unapproved.save(update_fields=["brand"])
        cache.clear()
        public = APIClient().get(reverse("brand-public", kwargs={"slug": brand.slug}))
        self.assertEqual(
            sorted(b["slug"] for b in public.data["branches"]),
            ["branch-cafe", "home-cafe"],
        )
        joined.is_approved = False
        joined.save(update_fields=["is_approved"])
        cache.clear()
        public = APIClient().get(reverse("brand-public", kwargs={"slug": brand.slug}))
        self.assertEqual([b["slug"] for b in public.data["branches"]], ["home-cafe"])

    def test_branch_edits_invalidate_public_brand_cache(self):
        brand, _ = self._create_brand()
        joined, branch_client = self._join_branch()
        public_url = reverse("brand-public", kwargs={"slug": brand.slug})
        first = APIClient().get(public_url)
        branch_data = next(b for b in first.data["branches"] if b["slug"] == "branch-cafe")
        self.assertEqual(branch_data["area"], "Thamel")

        res = branch_client.patch(
            reverse("merchant-update"), {"area": "Patan"}, format="json"
        )
        self.assertEqual(res.status_code, 200, res.data)
        second = APIClient().get(public_url)
        branch_data = next(b for b in second.data["branches"] if b["slug"] == "branch-cafe")
        self.assertEqual(branch_data["area"], "Patan")

    def test_public_brand_orders_open_branches_first(self):
        brand, _ = self._create_brand()
        joined, _ = self._join_branch()
        joined.is_open = False
        joined.save(update_fields=["is_open"])
        cache.clear()
        public = APIClient().get(reverse("brand-public", kwargs={"slug": brand.slug}))
        self.assertEqual(public.data["branches"][0]["slug"], "home-cafe")
