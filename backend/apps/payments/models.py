from django.conf import settings
from django.db import models

from apps.goals.models import Currency, Goal


class LinkedCard(models.Model):
    """A card the owner can deposit from / withdraw to. Only ever stores a
    masked display value (last 4 digits) and an opaque provider-side token
    -- never the full PAN or CVV, per the hard security requirement."""

    class Brand(models.TextChoices):
        VISA = "visa", "Visa"
        MASTERCARD = "mastercard", "Mastercard"
        UZCARD = "uzcard", "Uzcard"
        HUMO = "humo", "Humo"
        OTHER = "other", "Other"

    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="linked_cards")
    brand = models.CharField(max_length=12, choices=Brand.choices, default=Brand.OTHER)
    last4 = models.CharField(max_length=4)
    # Opaque provider-issued token/reference standing in for the real PAN in
    # this mock integration -- never a full card number.
    provider_token = models.CharField(max_length=128, blank=True)
    is_default = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-is_default", "-created_at"]

    def __str__(self):
        return f"{self.brand} •••• {self.last4}"

    @property
    def masked_display(self) -> str:
        return f"•••• {self.last4}"


class Payment(models.Model):
    """A single deposit into, or withdrawal out of, a Goal. Idempotent and
    webhook-confirmed exactly like the old donation flow: nothing here is
    ever marked PAID anywhere except apps.payments.services.confirm_payment,
    and that function is safe to call any number of times for the same
    provider_transaction_id."""

    class Type(models.TextChoices):
        DEPOSIT = "deposit", "Deposit"
        WITHDRAWAL = "withdrawal", "Withdrawal"

    class Provider(models.TextChoices):
        CLICK = "click", "Click"
        PAYME = "payme", "Payme"
        UZUM = "uzum", "Uzum"
        BANK_CARD = "bank_card", "Bank card"

    class Status(models.TextChoices):
        PENDING = "pending", "Pending"
        PROCESSING = "processing", "Processing"
        PAID = "paid", "Paid"
        FAILED = "failed", "Failed"
        CANCELLED = "cancelled", "Cancelled"
        REFUNDED = "refunded", "Refunded"

    goal = models.ForeignKey(Goal, on_delete=models.CASCADE, related_name="payments")
    type = models.CharField(max_length=10, choices=Type.choices, default=Type.DEPOSIT)
    linked_card = models.ForeignKey(
        LinkedCard, on_delete=models.SET_NULL, null=True, blank=True, related_name="payments"
    )
    provider = models.CharField(max_length=20, choices=Provider.choices)
    # Unique key used for webhook idempotency. Populated once the provider
    # assigns/echoes back a transaction id; NULL until then (multiple NULLs
    # are allowed by Postgres under a unique constraint).
    provider_transaction_id = models.CharField(max_length=128, unique=True, null=True, blank=True)
    amount = models.DecimalField(max_digits=16, decimal_places=2)
    currency = models.CharField(max_length=3, choices=Currency.choices, default=Currency.UZS)
    status = models.CharField(max_length=12, choices=Status.choices, default=Status.PENDING, db_index=True)

    # Withdrawal-only: required for an early (pre-deadline) manual
    # withdrawal, optional/blank for an auto-withdrawal fired by the
    # deadline sweep. Just recorded for the owner's own reference -- there
    # is no review/approval step, it's the user's own money.
    reason = models.CharField(max_length=500, blank=True)
    is_auto = models.BooleanField(default=False)

    raw_payload = models.JSONField(default=dict, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    paid_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["status"]),
            models.Index(fields=["provider"]),
            models.Index(fields=["type"]),
        ]

    def __str__(self):
        return f"{self.type}:{self.provider}:{self.id} ({self.status})"
