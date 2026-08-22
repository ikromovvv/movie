"""Uzum Bank / Uzum Nasiya payment provider -- registered but stubbed.

Demonstrates that the registry can hold a provider with no working
implementation yet without touching any campaign/donation code: it raises
`NotImplementedError` from both entry points until real Uzum API
credentials and docs are wired in.
"""

from typing import Any

from apps.payments.models import Payment

from .base import PaymentInitResult, PaymentProvider, WebhookResult


class UzumProvider(PaymentProvider):
    code = Payment.Provider.UZUM

    def init_payment(self, payment: Payment) -> PaymentInitResult:
        raise NotImplementedError("Uzum provider is registered but not yet implemented.")

    def verify_webhook(self, headers: dict, body: dict[str, Any]) -> WebhookResult:
        return WebhookResult(ok=False, error="Uzum provider not implemented", http_status=501)
