from django.db import models

from apps.campaigns.models import Currency
from apps.donations.models import Donation


class Payment(models.Model):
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

    donation = models.OneToOneField(Donation, on_delete=models.CASCADE, related_name="payment")
    provider = models.CharField(max_length=20, choices=Provider.choices)
    # Unique key used for webhook idempotency. Populated once the provider
    # assigns/echoes back a transaction id; NULL until then (multiple NULLs
    # are allowed by Postgres under a unique constraint).
    provider_transaction_id = models.CharField(max_length=128, unique=True, null=True, blank=True)
    amount = models.DecimalField(max_digits=16, decimal_places=2)
    currency = models.CharField(max_length=3, choices=Currency.choices, default=Currency.UZS)
    status = models.CharField(max_length=12, choices=Status.choices, default=Status.PENDING, db_index=True)
    raw_payload = models.JSONField(default=dict, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    paid_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["-created_at"]
        indexes = [models.Index(fields=["status"]), models.Index(fields=["provider"])]

    def __str__(self):
        return f"{self.provider}:{self.id} ({self.status})"
