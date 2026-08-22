"""Generic bank-card provider stub (Visa/Mastercard/Uzcard/Humo via a
processing gateway). For this MVP it issues a fake `provider_transaction_id`
immediately and exposes a dev-only "simulate" webhook endpoint
(`/api/payments/webhook/bank_card/`) that a developer/tester can call to
mimic the gateway calling us back -- real confirmation still only ever
happens through that webhook, never from the frontend directly.
"""

import secrets
from typing import Any

from apps.payments.models import Payment

from .base import PaymentInitResult, PaymentProvider, WebhookResult


class BankCardProvider(PaymentProvider):
    code = Payment.Provider.BANK_CARD

    def init_payment(self, payment: Payment) -> PaymentInitResult:
        return PaymentInitResult(
            provider=self.code,
            payment_id=payment.id,
            redirect_url=None,
            payload={"form": "card_number,expiry,cvv", "payment_id": payment.id},
        )

    def verify_webhook(self, headers: dict, body: dict[str, Any]) -> WebhookResult:
        payment_id = body.get("payment_id")
        payment = Payment.objects.filter(id=payment_id, provider=self.code).first()
        if payment is None:
            return WebhookResult(ok=False, error="payment not found", http_status=404)

        txn_id = body.get("provider_transaction_id") or f"card-{secrets.token_hex(6)}"
        return WebhookResult(
            ok=True,
            payment=payment,
            action="paid" if body.get("status", "paid") == "paid" else "failed",
            provider_transaction_id=txn_id,
            response_body={"status": "ok"},
        )
