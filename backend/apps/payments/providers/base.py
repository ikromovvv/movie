from abc import ABC, abstractmethod
from dataclasses import dataclass
from typing import Any, Optional

from apps.payments.models import Payment


@dataclass
class PaymentInitResult:
    """What we hand back to the frontend after creating a payment."""

    provider: str
    payment_id: int
    redirect_url: Optional[str] = None
    payload: Optional[dict] = None


@dataclass
class WebhookResult:
    """Outcome of verifying+parsing an inbound provider webhook."""

    ok: bool
    provider_transaction_id: Optional[str] = None
    payment: Optional[Payment] = None
    action: Optional[str] = None  # e.g. "paid", "cancelled", "check"
    response_body: Optional[dict] = None
    error: Optional[str] = None
    http_status: int = 200


class PaymentProvider(ABC):
    """Strategy interface every payment provider (Click, Payme, Uzum, bank
    card, ...) implements. Campaign/donation code only ever talks to this
    interface via `apps.payments.providers.registry.get_provider`, never to
    a concrete provider class directly.
    """

    code: str

    @abstractmethod
    def init_payment(self, payment: Payment) -> PaymentInitResult:
        """Create the provider-side payment/invoice and return whatever the
        client needs to continue (redirect URL, form fields, etc.)."""
        raise NotImplementedError

    @abstractmethod
    def verify_webhook(self, headers: dict, body: dict[str, Any]) -> WebhookResult:
        """Verify the inbound webhook's signature/auth and figure out which
        Payment it refers to and what happened to it. Must NOT mutate
        Donation/Campaign state itself -- that is done centrally and
        idempotently by `apps.payments.services.confirm_payment`."""
        raise NotImplementedError
