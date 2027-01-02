"""
config/contact.py

Public Contact Us submission endpoint with server-side validation, spam
protection (honeypot + DRF rate limiting + header-injection sanitisation),
and real email delivery to support@zentroloyalty.app.
"""

from __future__ import annotations

import json
import logging
import re
import urllib.error
import urllib.request
from datetime import datetime, timezone
from html import escape

from django.conf import settings
from django.core.mail import EmailMultiAlternatives
from drf_spectacular.utils import extend_schema
from rest_framework import serializers, status
from rest_framework.decorators import api_view, permission_classes, throttle_classes
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.throttling import SimpleRateThrottle

logger = logging.getLogger("config.contact")

_PHONE_RE = re.compile(r"^[0-9+\-().\s]{6,30}$")
_CONTROL_CHARS_RE = re.compile(r"[\r\n\x00-\x08\x0b\x0c\x0e-\x1f]")


class ContactRateThrottle(SimpleRateThrottle):
    """Limit Contact Us submissions per client IP to stop spam floods."""

    scope = "contact"

    def get_cache_key(self, request, view):
        return self.cache_format % {
            "scope": self.scope,
            "ident": self.get_ident(request),
        }


def _sanitize_header_text(value: str) -> str:
    """Strip CR/LF and control characters so user input cannot inject email headers."""
    return _CONTROL_CHARS_RE.sub(" ", value).strip()


class ContactSubmissionSerializer(serializers.Serializer):
    full_name = serializers.CharField(
        min_length=2,
        max_length=120,
        trim_whitespace=True,
        error_messages={
            "blank": "Please enter your full name.",
            "required": "Please enter your full name.",
            "min_length": "Full name must be at least 2 characters.",
            "max_length": "Full name cannot exceed 120 characters.",
        },
    )
    email = serializers.EmailField(
        max_length=254,
        error_messages={
            "blank": "Please enter your email address.",
            "required": "Please enter your email address.",
            "invalid": "Please enter a valid email address.",
        },
    )
    phone = serializers.CharField(
        required=False,
        allow_blank=True,
        max_length=30,
        trim_whitespace=True,
        default="",
    )
    subject = serializers.CharField(
        min_length=3,
        max_length=160,
        trim_whitespace=True,
        error_messages={
            "blank": "Please enter a subject.",
            "required": "Please enter a subject.",
            "min_length": "Subject must be at least 3 characters.",
            "max_length": "Subject cannot exceed 160 characters.",
        },
    )
    message = serializers.CharField(
        min_length=10,
        max_length=4000,
        trim_whitespace=True,
        error_messages={
            "blank": "Please enter your message.",
            "required": "Please enter your message.",
            "min_length": "Message must be at least 10 characters.",
            "max_length": "Message cannot exceed 4,000 characters.",
        },
    )
    # Invisible honeypot field — legitimate browsers leave this empty.
    website = serializers.CharField(
        required=False,
        allow_blank=True,
        max_length=200,
        default="",
    )

    def validate_full_name(self, value: str) -> str:
        cleaned = _sanitize_header_text(value)
        if len(cleaned) < 2:
            raise serializers.ValidationError("Full name must be at least 2 characters.")
        return cleaned

    def validate_phone(self, value: str) -> str:
        cleaned = _sanitize_header_text(value or "")
        if not cleaned:
            return ""
        if not _PHONE_RE.match(cleaned):
            raise serializers.ValidationError("Please enter a valid phone number.")
        return cleaned

    def validate_subject(self, value: str) -> str:
        cleaned = _sanitize_header_text(value)
        if len(cleaned) < 3:
            raise serializers.ValidationError("Subject must be at least 3 characters.")
        return cleaned

    def validate_message(self, value: str) -> str:
        cleaned = value.replace("\r\n", "\n").strip()
        if len(cleaned) < 10:
            raise serializers.ValidationError("Message must be at least 10 characters.")
        return cleaned


def _build_email_bodies(data: dict, submitted_at: str) -> tuple[str, str]:
    full_name = data["full_name"]
    email = data["email"]
    phone = data.get("phone") or "Not provided"
    subject = data["subject"]
    message = data["message"]

    text_body = (
        "New Contact Us Inquiry — Zentro\n"
        "========================================\n\n"
        f"Full Name : {full_name}\n"
        f"Email     : {email}\n"
        f"Phone     : {phone}\n"
        f"Subject   : {subject}\n"
        f"Submitted : {submitted_at}\n\n"
        "Message:\n"
        "----------------------------------------\n"
        f"{message}\n"
        "----------------------------------------\n\n"
        "Reply directly to this email to respond to the sender."
    )

    safe_message_html = escape(message).replace("\n", "<br/>")
    html_body = f"""<!DOCTYPE html>
<html lang="en">
<body style="margin:0;padding:24px;background:#f4fbf7;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#14261d;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:620px;margin:0 auto;background:#ffffff;border:1px solid #d6e7dd;border-radius:14px;overflow:hidden;">
    <tr>
      <td style="background:#123728;padding:20px 26px;color:#ffffff;">
        <div style="font-size:11px;letter-spacing:0.12em;text-transform:uppercase;color:#a7d7b8;font-weight:700;">Zentro Website Inquiry</div>
        <div style="font-size:20px;font-weight:700;margin-top:4px;">{escape(subject)}</div>
      </td>
    </tr>
    <tr>
      <td style="padding:24px 26px;">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border-collapse:collapse;font-size:14px;">
          <tr>
            <td style="padding:7px 0;color:#5f6f66;width:120px;vertical-align:top;">Full Name</td>
            <td style="padding:7px 0;font-weight:600;color:#14261d;">{escape(full_name)}</td>
          </tr>
          <tr>
            <td style="padding:7px 0;color:#5f6f66;vertical-align:top;">Email</td>
            <td style="padding:7px 0;"><a href="mailto:{escape(email)}" style="color:#166534;font-weight:600;text-decoration:none;">{escape(email)}</a></td>
          </tr>
          <tr>
            <td style="padding:7px 0;color:#5f6f66;vertical-align:top;">Phone</td>
            <td style="padding:7px 0;color:#14261d;">{escape(phone)}</td>
          </tr>
          <tr>
            <td style="padding:7px 0;color:#5f6f66;vertical-align:top;">Submitted</td>
            <td style="padding:7px 0;color:#5f6f66;font-size:13px;">{escape(submitted_at)}</td>
          </tr>
        </table>
        <div style="margin-top:18px;padding:16px 18px;background:#f4fbf7;border-left:4px solid #1f8a5b;border-radius:0 8px 8px 0;font-size:14px;line-height:1.65;color:#14261d;">
          {safe_message_html}
        </div>
        <p style="margin:18px 0 0;font-size:12px;color:#5f6f66;">
          Reply directly to this email to respond to <strong>{escape(full_name)}</strong> ({escape(email)}).
        </p>
      </td>
    </tr>
  </table>
</body>
</html>"""
    return text_body, html_body


def _send_via_resend(
    *,
    api_key: str,
    from_email: str,
    to_email: str,
    reply_to: str,
    subject: str,
    text_body: str,
    html_body: str,
) -> None:
    payload = json.dumps({
        "from": from_email,
        "to": [to_email],
        "reply_to": reply_to,
        "subject": subject,
        "text": text_body,
        "html": html_body,
    }).encode("utf-8")

    req = urllib.request.Request(
        "https://api.resend.com/emails",
        data=payload,
        headers={
            "Authorization": f"Bearer {api_key}",
            "Content-Type": "application/json",
            "User-Agent": "Zentro-Backend/1.0",
        },
        method="POST",
    )
    timeout = getattr(settings, "EMAIL_TIMEOUT", 15)
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        if resp.status < 200 or resp.status >= 300:
            raise RuntimeError(f"Resend API returned HTTP {resp.status}")


def send_contact_email(data: dict) -> None:
    """
    Deliver a contact inquiry to CONTACT_RECIPIENT_EMAIL (default:
    support@zentroloyalty.app) with Reply-To set to the sender.

    Uses Resend HTTPS API when RESEND_API_KEY is configured, otherwise uses
    Django's configured EMAIL_BACKEND (SMTP in production, console/locmem in dev/tests).
    """
    recipient = getattr(settings, "CONTACT_RECIPIENT_EMAIL", "support@zentroloyalty.app")
    from_email = settings.DEFAULT_FROM_EMAIL
    sender_name = data["full_name"]
    sender_email = data["email"]
    email_subject = f"[Zentro Contact] {data['subject']}"
    submitted_at = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M:%S UTC")

    text_body, html_body = _build_email_bodies(data, submitted_at)

    resend_api_key = getattr(settings, "RESEND_API_KEY", "").strip()
    if resend_api_key:
        _send_via_resend(
            api_key=resend_api_key,
            from_email=from_email,
            to_email=recipient,
            reply_to=f"{sender_name} <{sender_email}>",
            subject=email_subject,
            text_body=text_body,
            html_body=html_body,
        )
        return

    email_msg = EmailMultiAlternatives(
        subject=email_subject,
        body=text_body,
        from_email=from_email,
        to=[recipient],
        reply_to=[f"{sender_name} <{sender_email}>"],
    )
    email_msg.attach_alternative(html_body, "text/html")
    sent = email_msg.send(fail_silently=False)
    if sent < 1:
        raise RuntimeError("Email backend reported 0 messages delivered.")


@extend_schema(
    request=ContactSubmissionSerializer,
    responses={200: serializers.DictField(), 400: serializers.DictField(), 503: serializers.DictField()},
    summary="Submit a Contact Us inquiry to Zentro Support",
)
@api_view(["POST"])
@permission_classes([AllowAny])
@throttle_classes([ContactRateThrottle])
def contact_submit(request):
    """
    POST /api/contact/
    Validates a public Contact Us inquiry, filters automated spam via honeypot
    and IP throttling, and delivers the message to support@zentroloyalty.app.
    """
    honeypot_value = str(request.data.get("website") or "").strip() if hasattr(request.data, "get") else ""
    if honeypot_value:
        logger.warning("Contact form honeypot triggered; dropping spam submission.")
        return Response(
            {"detail": "Thank you for reaching out. Our team will get back to you soon."},
            status=status.HTTP_200_OK,
        )

    serializer = ContactSubmissionSerializer(data=request.data)
    if not serializer.is_valid():
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

    cleaned = serializer.validated_data
    try:
        send_contact_email(cleaned)
    except Exception:
        logger.exception(
            "Failed to send Contact Us email from %s (subject=%r)",
            cleaned.get("email"),
            cleaned.get("subject"),
        )
        return Response(
            {
                "error": (
                    "We could not deliver your message right now. "
                    "Please try again shortly or email us directly at support@zentroloyalty.app."
                )
            },
            status=status.HTTP_503_SERVICE_UNAVAILABLE,
        )

    logger.info(
        "Contact Us email delivered to %s from %s (subject=%r)",
        getattr(settings, "CONTACT_RECIPIENT_EMAIL", "support@zentroloyalty.app"),
        cleaned["email"],
        cleaned["subject"],
    )
    return Response(
        {"detail": "Thank you for reaching out! Your message has been sent to our team."},
        status=status.HTTP_200_OK,
    )

