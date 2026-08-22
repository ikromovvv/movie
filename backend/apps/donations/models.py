from django.conf import settings
from django.db import models

from apps.campaigns.models import Campaign, Currency


class Donation(models.Model):
    class Status(models.TextChoices):
        PENDING = "pending", "Pending"
        PAID = "paid", "Paid"
        FAILED = "failed", "Failed"
        REFUNDED = "refunded", "Refunded"

    campaign = models.ForeignKey(Campaign, on_delete=models.CASCADE, related_name="donations")
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name="donations"
    )
    amount = models.DecimalField(max_digits=16, decimal_places=2)
    currency = models.CharField(max_length=3, choices=Currency.choices, default=Currency.UZS)
    donor_name = models.CharField(max_length=120, blank=True)
    is_anonymous = models.BooleanField(default=False)
    message = models.CharField(max_length=500, blank=True)
    status = models.CharField(max_length=10, choices=Status.choices, default=Status.PENDING, db_index=True)
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)

    class Meta:
        ordering = ["-created_at"]
        indexes = [models.Index(fields=["status"]), models.Index(fields=["created_at"])]

    def __str__(self):
        return f"{self.amount} {self.currency} -> {self.campaign}"

    @property
    def display_name(self) -> str:
        if self.is_anonymous:
            return "Anonim"
        return self.donor_name or (self.user.username if self.user_id else "Anonim")
