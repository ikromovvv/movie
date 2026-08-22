"""Approximation of the Click.uz merchant API request/response shapes.

Real Click integration: merchant redirects the payer to
`my.click.uz/services/pay?service_id=...&merchant_id=...&amount=...&transaction_param=...`
and Click later calls our webhook twice -- `Prepare` (action=0) then
`Complete` (action=1) -- signing each request with:

    sign_string = md5(click_trans_id + service_id + SECRET_KEY +
                       merchant_trans_id + amount + action + sign_time)

We don't have real Click credentials in this MVP, so `init_payment` just
builds the redirect URL with the right query params, and the webhook
handler mirrors Click's error-code envelope
(`{"click_trans_id", "merchant_trans_id", "error", "error_note"}`).
"""

import hashlib
from typing import Any

from django.conf import settings
from django.urls import reverse

from apps.payments.models import Payment

from .base import PaymentInitResult, PaymentProvider, WebhookResult


class ClickErrorCode:
    SUCCESS = 0
    SIGN_FAILED = -1
    ALREADY_PAID = -4
    TRANSACTION_NOT_FOUND = -5
    AMOUNT_MISMATCH = -2


class ClickProvider(PaymentProvider):
    code = Payment.Provider.CLICK

    def init_payment(self, payment: Payment) -> PaymentInitResult:
        params = {
            "service_id": settings.CLICK_SERVICE_ID or "00000",
            "merchant_id": settings.CLICK_MERCHANT_ID or "00000",
            "amount": str(payment.amount),
            "transaction_param": str(payment.id),
            "return_url": settings.FRONTEND_URL,
        }
        redirect_url = "https://my.click.uz/services/pay?" + "&".join(f"{k}={v}" for k, v in params.items())
        return PaymentInitResult(
            provider=self.code,
            payment_id=payment.id,
            redirect_url=redirect_url,
            payload=params,
        )

    def _sign_string(self, data: dict[str, Any]) -> str:
        raw = (
            f"{data.get('click_trans_id', '')}{data.get('service_id', '')}"
            f"{settings.CLICK_SECRET_KEY}{data.get('merchant_trans_id', '')}"
            f"{data.get('amount', '')}{data.get('action', '')}{data.get('sign_time', '')}"
        )
        return hashlib.md5(raw.encode()).hexdigest()

    def verify_webhook(self, headers: dict, body: dict[str, Any]) -> WebhookResult:
        expected_sign = self._sign_string(body)
        received_sign = body.get("sign_string", "")
        merchant_trans_id = body.get("merchant_trans_id")
        click_trans_id = body.get("click_trans_id")
        action = body.get("action")

        if received_sign != expected_sign:
            return WebhookResult(
                ok=False,
                error="sign mismatch",
                response_body={
                    "click_trans_id": click_trans_id,
                    "merchant_trans_id": merchant_trans_id,
                    "error": ClickErrorCode.SIGN_FAILED,
                    "error_note": "SIGN CHECK FAILED",
                },
            )

        try:
            payment = Payment.objects.get(id=merchant_trans_id, provider=self.code)
        except (Payment.DoesNotExist, ValueError, TypeError):
            return WebhookResult(
                ok=False,
                error="payment not found",
                response_body={
                    "click_trans_id": click_trans_id,
                    "merchant_trans_id": merchant_trans_id,
                    "error": ClickErrorCode.TRANSACTION_NOT_FOUND,
                    "error_note": "Transaction not found",
                },
            )

        if str(body.get("amount")) != str(payment.amount):
            return WebhookResult(
                ok=False,
                error="amount mismatch",
                response_body={
                    "click_trans_id": click_trans_id,
                    "merchant_trans_id": merchant_trans_id,
                    "error": ClickErrorCode.AMOUNT_MISMATCH,
                    "error_note": "Incorrect amount",
                },
            )

        action_str = str(action)
        is_complete = action_str == "1"
        return WebhookResult(
            ok=True,
            provider_transaction_id=str(click_trans_id),
            payment=payment,
            action="paid" if is_complete else "check",
            response_body={
                "click_trans_id": click_trans_id,
                "merchant_trans_id": merchant_trans_id,
                "merchant_prepare_id": payment.id,
                "merchant_confirm_id": payment.id,
                "error": ClickErrorCode.SUCCESS,
                "error_note": "Success",
            },
        )


def click_webhook_url() -> str:
    return reverse("payments-webhook-click")
