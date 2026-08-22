from apps.payments.models import Payment

from .bank_card import BankCardProvider
from .base import PaymentProvider
from .click import ClickProvider
from .payme import PaymeProvider
from .uzum import UzumProvider

_REGISTRY: dict[str, PaymentProvider] = {
    Payment.Provider.CLICK: ClickProvider(),
    Payment.Provider.PAYME: PaymeProvider(),
    Payment.Provider.UZUM: UzumProvider(),
    Payment.Provider.BANK_CARD: BankCardProvider(),
}


def get_provider(code: str) -> PaymentProvider:
    try:
        return _REGISTRY[code]
    except KeyError as exc:
        raise ValueError(f"Unknown payment provider: {code!r}") from exc


def available_providers() -> list[str]:
    return list(_REGISTRY.keys())
