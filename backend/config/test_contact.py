"""
Tests for POST /api/contact/ (validation, email delivery, reply-to,
honeypot spam protection, error handling, and rate throttling).
"""

from unittest.mock import patch

from django.core import mail
from django.core.cache import cache
from django.test import TestCase, override_settings
from rest_framework.test import APIClient


@override_settings(
    EMAIL_BACKEND="django.core.mail.backends.locmem.EmailBackend",
    CONTACT_RECIPIENT_EMAIL="support@zentroloyalty.app",
    DEFAULT_FROM_EMAIL="Zentro <noreply@zentroloyalty.app>",
    RESEND_API_KEY="",
)
class ContactUsApiTests(TestCase):
    def setUp(self):
        cache.clear()
        self.client = APIClient()
        self.url = "/api/contact/"
        self.valid_payload = {
            "full_name": "Aarav Shrestha",
            "email": "aarav@himalayancafe.com",
            "phone": "+977 9801234567",
            "subject": "POS & QR Demo Request",
            "message": "Hi Zentro team, we run a 40-seat cafe in Jhamsikhel and would love a demo.",
            "website": "",
        }

    def test_valid_submission_sends_email_with_reply_to(self):
        res = self.client.post(self.url, self.valid_payload, format="json")
        self.assertEqual(res.status_code, 200, res.data)
        self.assertEqual(len(mail.outbox), 1)

        sent = mail.outbox[0]
        self.assertEqual(sent.to, ["support@zentroloyalty.app"])
        self.assertEqual(sent.reply_to, ["Aarav Shrestha <aarav@himalayancafe.com>"])
        self.assertIn("POS & QR Demo Request", sent.subject)
        self.assertIn("Aarav Shrestha", sent.body)
        self.assertIn("aarav@himalayancafe.com", sent.body)
        self.assertIn("+977 9801234567", sent.body)
        self.assertIn("Jhamsikhel", sent.body)
        self.assertEqual(len(sent.alternatives), 1)
        self.assertEqual(sent.alternatives[0][1], "text/html")

    def test_optional_phone_omitted_succeeds(self):
        payload = dict(self.valid_payload)
        payload.pop("phone")
        res = self.client.post(self.url, payload, format="json")
        self.assertEqual(res.status_code, 200, res.data)
        self.assertEqual(len(mail.outbox), 1)
        self.assertIn("Not provided", mail.outbox[0].body)

    def test_validation_rejects_invalid_fields(self):
        res = self.client.post(
            self.url,
            {
                "full_name": "A",
                "email": "not-an-email",
                "phone": "abc!!!",
                "subject": "Hi",
                "message": "short",
            },
            format="json",
        )
        self.assertEqual(res.status_code, 400)
        for field in ("full_name", "email", "phone", "subject", "message"):
            self.assertIn(field, res.data)
        self.assertEqual(len(mail.outbox), 0)

    def test_header_injection_newlines_are_stripped(self):
        payload = dict(
            self.valid_payload,
            full_name="Aarav\r\nBcc: evil@example.com",
            subject="Demo\r\nCc: attacker@example.com",
        )
        res = self.client.post(self.url, payload, format="json")
        self.assertEqual(res.status_code, 200, res.data)
        self.assertEqual(len(mail.outbox), 1)
        self.assertNotIn("\n", mail.outbox[0].subject)
        self.assertNotIn("\r", mail.outbox[0].subject)
        self.assertNotIn("\n", mail.outbox[0].reply_to[0])

    def test_honeypot_silently_drops_spam_without_sending_email(self):
        payload = dict(self.valid_payload, website="https://buy-spam-links.example")
        res = self.client.post(self.url, payload, format="json")
        self.assertEqual(res.status_code, 200)
        self.assertEqual(len(mail.outbox), 0)

    @patch("config.contact.send_contact_email", side_effect=RuntimeError("SMTP unreachable"))
    def test_email_delivery_failure_returns_503(self, _mock_send):
        res = self.client.post(self.url, self.valid_payload, format="json")
        self.assertEqual(res.status_code, 503)
        self.assertIn("error", res.data)

    def test_rate_limit_blocks_excessive_submissions(self):
        for i in range(5):
            res = self.client.post(self.url, self.valid_payload, format="json")
            self.assertEqual(res.status_code, 200, f"request {i + 1} failed: {res.data}")
        blocked = self.client.post(self.url, self.valid_payload, format="json")
        self.assertEqual(blocked.status_code, 429)

