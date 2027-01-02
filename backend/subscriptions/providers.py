"""
subscriptions/providers.py

Payment provider configuration and webhook signature verification.

- Nepal local methods (Fonepay, eSewa, Bank Transfer):
  Instructions are loaded from environment variables so zero credentials or
  account numbers are hardcoded. Merchants submit a transaction reference
  and optional receipt screenshot; Super Admin verifies payment before
  activation.
- International Merchant of Record (Paddle, Dodo Payments):
  Supports real HMAC-SHA256 webhook signature verification and hosted
  checkout initialization when API keys/secrets are configured. Never mocks
  or fakes card approvals when keys are not yet approved/configured.
"""

from __future__ import annotations

import hashlib
import hmac
import json
import logging
import os
import urllib.error
import urllib.request
from dataclasses import dataclass

logger = logging.getLogger(__name__)


@dataclass(frozen=True)
class ProviderInfo:
    code: str
    label: str
    mode: str  # "manual_verification" | "hosted_checkout"
    configured: bool
    instructions: str
    account_details: dict


def get_provider_catalog() -> dict[str, ProviderInfo]:
    fonepay_qr = os.getenv("ZENTRO_BILLING_FONEPAY_QR_URL", "").strip()
    fonepay_name = os.getenv("ZENTRO_BILLING_FONEPAY_ACCOUNT_NAME", "Zentro Technologies").strip()
    esewa_id = os.getenv("ZENTRO_BILLING_ESEWA_ID", "").strip()
    bank_name = os.getenv("ZENTRO_BILLING_BANK_NAME", "").strip()
    bank_account = os.getenv("ZENTRO_BILLING_BANK_ACCOUNT", "").strip()
    bank_holder = os.getenv("ZENTRO_BILLING_BANK_HOLDER", "Zentro Technologies").strip()
    bank_branch = os.getenv("ZENTRO_BILLING_BANK_BRANCH", "").strip()

    paddle_api_key = os.getenv("PADDLE_API_KEY", "").strip()
    paddle_webhook_secret = os.getenv("PADDLE_WEBHOOK_SECRET", "").strip()
    dodo_api_key = os.getenv("DODO_API_KEY", "").strip()
    dodo_webhook_secret = os.getenv("DODO_WEBHOOK_SECRET", "").strip()

    return {
        "fonepay": ProviderInfo(
            code="fonepay",
            label="Fonepay QR",
            mode="manual_verification",
            configured=True,
            instructions=(
                "Scan Zentro's Fonepay QR, pay the exact invoice total, and submit "
                "your Fonepay reference number below for verification."
            ),
            account_details={
                "qr_url": fonepay_qr,
                "account_name": fonepay_name,
                "support_email": os.getenv("CONTACT_RECIPIENT_EMAIL", "support@zentroloyalty.app"),
            },
        ),
        "esewa": ProviderInfo(
            code="esewa",
            label="eSewa",
            mode="manual_verification",
            configured=True,
            instructions=(
                "Transfer the exact invoice total to Zentro's eSewa ID and enter "
                "your eSewa transaction code for quick verification."
            ),
            account_details={
                "esewa_id": esewa_id or "Contact billing@zentroloyalty.app for live eSewa ID",
                "account_name": fonepay_name,
            },
        ),
        "bank_transfer": ProviderInfo(
            code="bank_transfer",
            label="Bank Transfer",
            mode="manual_verification",
            configured=True,
            instructions=(
                "Transfer the exact invoice total via ConnectIPS or bank transfer "
                "and attach your reference number or receipt screenshot."
            ),
            account_details={
                "bank_name": bank_name or "Configured via ZENTRO_BILLING_BANK_NAME",
                "account_number": bank_account or "Contact support@zentroloyalty.app for bank details",
                "account_holder": bank_holder,
                "branch": bank_branch,
            },
        ),
        "paddle": ProviderInfo(
            code="paddle",
            label="Paddle (International Cards & Local Tax)",
            mode="hosted_checkout",
            configured=bool(paddle_api_key and paddle_webhook_secret),
            instructions=(
                "International cards and local taxes are handled securely by Paddle (Merchant of Record)."
                if paddle_api_key
                else "Paddle international card checkout is awaiting provider & NRB approval. Request an invoice or contact billing."
            ),
            account_details={
                "merchant_of_record": True,
                "requires_approval": not bool(paddle_api_key),
            },
        ),
        "dodo_payments": ProviderInfo(
            code="dodo_payments",
            label="Dodo Payments (International Cards & Local Tax)",
            mode="hosted_checkout",
            configured=bool(dodo_api_key and dodo_webhook_secret),
            instructions=(
                "International cards and local taxes are handled securely by Dodo Payments (Merchant of Record)."
                if dodo_api_key
                else "Dodo Payments international checkout is awaiting provider & NRB approval. Request an invoice or contact billing."
            ),
            account_details={
                "merchant_of_record": True,
                "requires_approval": not bool(dodo_api_key),
            },
        ),
    }


def serialize_providers(codes: list[str]) -> list[dict]:
    catalog = get_provider_catalog()
    out = []
    for code in codes:
        info = catalog.get(code)
        if not info:
            continue
        out.append({
            "code": info.code,
            "label": info.label,
            "mode": info.mode,
            "configured": info.configured,
            "instructions": info.instructions,
            "account_details": info.account_details,
        })
    return out


def verify_paddle_signature(raw_body: bytes, signature_header: str, secret: str = "") -> bool:
    """Verify Paddle Billing webhook header: ``ts=<unix>;h1=<hex_hmac_sha256>``."""
    secret = secret or os.getenv("PADDLE_WEBHOOK_SECRET", "").strip()
    if not secret or not signature_header:
        return False
    parts = {}
    for segment in signature_header.split(";"):
        if "=" in segment:
            k, v = segment.split("=", 1)
            parts[k.strip()] = v.strip()
    ts = parts.get("ts", "")
    h1 = parts.get("h1", "")
    if not ts or not h1:
        return False
    signed_payload = f"{ts}:".encode("utf-8") + raw_body
    expected = hmac.new(secret.encode("utf-8"), signed_payload, hashlib.sha256).hexdigest()
    return hmac.compare_digest(expected, h1)


def verify_dodo_signature(raw_body: bytes, signature_header: str, webhook_id: str = "", timestamp: str = "", secret: str = "") -> bool:
    """Verify Dodo Payments Standard Webhooks HMAC-SHA256 signature."""
    secret = secret or os.getenv("DODO_WEBHOOK_SECRET", "").strip()
    if not secret or not signature_header:
        return False
    if webhook_id and timestamp:
        signed_payload = f"{webhook_id}.{timestamp}.".encode("utf-8") + raw_body
    else:
        signed_payload = raw_body
    expected_hex = hmac.new(secret.encode("utf-8"), signed_payload, hashlib.sha256).hexdigest()
    # Accept either raw hex or "v1,<hex>" format
    candidates = [s.strip() for s in signature_header.replace(" ", ",").split(",") if s.strip()]
    for cand in candidates:
        cleaned = cand[3:] if cand.startswith("v1=") else cand
        if hmac.compare_digest(expected_hex, cleaned):
            return True
    return False


def create_hosted_checkout_if_configured(payment) -> dict:
    """Create a real hosted checkout session when MoR provider credentials exist.

    Returns ``{"checkout_url": str, "external_id": str, "pending_approval": bool, "message": str}``.
    Never fabricates a fake payment success.
    """
    provider = payment.provider
    if provider == "paddle":
        api_key = os.getenv("PADDLE_API_KEY", "").strip()
        base_url = os.getenv("PADDLE_API_BASE_URL", "https://api.paddle.com").rstrip("/")
        if not api_key:
            return {
                "checkout_url": "",
                "external_id": "",
                "pending_approval": True,
                "message": (
                    "Invoice created. Paddle card checkout is pending provider & NRB approval — "
                    "our billing team has logged your invoice and will share a live payment link."
                ),
            }
        # Real Paddle Transactions API call when credentials are supplied in production
        payload = {
            "items": [
                {
                    "price": {
                        "description": f"{payment.target_plan.name} ({payment.target_billing_cycle})",
                        "name": f"Zentro {payment.target_plan.name}",
                        "unit_price": {
                            "amount": str(int(payment.total_amount * 100)),
                            "currency_code": payment.currency_code,
                        },
                        "product": {
                            "name": f"Zentro {payment.target_plan.name}",
                            "tax_category": "saas",
                        },
                    },
                    "quantity": 1,
                }
            ],
            "custom_data": {
                "invoice_number": payment.invoice_number,
                "payment_id": str(payment.id),
                "merchant_id": payment.merchant_id,
            },
        }
        req = urllib.request.Request(
            f"{base_url}/transactions",
            data=json.dumps(payload).encode("utf-8"),
            headers={
                "Authorization": f"Bearer {api_key}",
                "Content-Type": "application/json",
            },
            method="POST",
        )
        try:
            with urllib.request.urlopen(req, timeout=12) as resp:
                body = json.loads(resp.read().decode("utf-8"))
                data = body.get("data", {})
                return {
                    "checkout_url": (data.get("checkout") or {}).get("url", ""),
                    "external_id": data.get("id", ""),
                    "pending_approval": False,
                    "message": "Paddle checkout session created.",
                }
        except Exception as exc:
            logger.warning("Paddle checkout creation failed for %s: %s", payment.invoice_number, exc)
            return {
                "checkout_url": "",
                "external_id": "",
                "pending_approval": True,
                "message": "Could not reach Paddle right now. Your invoice is saved; please try again or contact support.",
            }

    if provider == "dodo_payments":
        api_key = os.getenv("DODO_API_KEY", "").strip()
        if not api_key:
            return {
                "checkout_url": "",
                "external_id": "",
                "pending_approval": True,
                "message": (
                    "Invoice created. Dodo Payments card checkout is pending provider & NRB approval — "
                    "our billing team has logged your invoice and will share a live payment link."
                ),
            }
        # Configured Dodo Payments endpoint
        base_url = os.getenv("DODO_API_BASE_URL", "https://live.dodopayments.com").rstrip("/")
        payload = {
            "currency": payment.currency_code,
            "amount": int(payment.total_amount * 100),
            "metadata": {
                "invoice_number": payment.invoice_number,
                "payment_id": str(payment.id),
                "merchant_id": str(payment.merchant_id),
            },
        }
        req = urllib.request.Request(
            f"{base_url}/checkouts",
            data=json.dumps(payload).encode("utf-8"),
            headers={
                "Authorization": f"Bearer {api_key}",
                "Content-Type": "application/json",
            },
            method="POST",
        )
        try:
            with urllib.request.urlopen(req, timeout=12) as resp:
                body = json.loads(resp.read().decode("utf-8"))
                return {
                    "checkout_url": body.get("checkout_url", ""),
                    "external_id": body.get("session_id", "") or body.get("payment_id", ""),
                    "pending_approval": False,
                    "message": "Dodo Payments checkout session created.",
                }
        except Exception as exc:
            logger.warning("Dodo Payments checkout creation failed for %s: %s", payment.invoice_number, exc)
            return {
                "checkout_url": "",
                "external_id": "",
                "pending_approval": True,
                "message": "Could not reach Dodo Payments right now. Your invoice is saved; please try again or contact support.",
            }

    return {"checkout_url": "", "external_id": "", "pending_approval": False, "message": ""}
