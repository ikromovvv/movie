from decimal import Decimal

from django.conf import settings
from django.db import models
from django.utils import timezone

from .utils import generate_unique_slug


class Currency(models.TextChoices):
    UZS = "UZS", "UZS"
    USD = "USD", "USD"
    EUR = "EUR", "EUR"


class Goal(models.Model):
    """A personal savings goal ("kapilka"). Money only ever moves in from
    the owner's own deposits and out to the owner's own linked card -- this
    is never a shared/public pot. See apps.payments for the Payment model
    that represents each individual deposit/withdrawal."""

    class Status(models.TextChoices):
        ACTIVE = "active", "Active"
        COMPLETED = "completed", "Completed"  # reached target, still open
        WITHDRAWN = "withdrawn", "Withdrawn"  # fully withdrawn (deadline or manual)
        CANCELLED = "cancelled", "Cancelled"

    owner = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="goals")
    title = models.CharField(max_length=200)
    slug = models.SlugField(max_length=80, unique=True, db_index=True)
    description = models.TextField(blank=True)
    image = models.ImageField(upload_to="goals/", blank=True, null=True)

    target_amount = models.DecimalField(max_digits=16, decimal_places=2)
    currency = models.CharField(max_length=3, choices=Currency.choices, default=Currency.UZS)
    current_amount = models.DecimalField(max_digits=16, decimal_places=2, default=Decimal("0"))

    deadline = models.DateTimeField(null=True, blank=True)
    status = models.CharField(max_length=12, choices=Status.choices, default=Status.ACTIVE, db_index=True)

    # Set once the deadline auto-withdrawal Celery task has fired for this
    # goal, so it never fires twice even if the periodic sweep overlaps.
    auto_withdrawn_at = models.DateTimeField(null=True, blank=True)

    created_at = models.DateTimeField(auto_now_add=True, db_index=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        indexes = [
            models.Index(fields=["status"]),
            models.Index(fields=["created_at"]),
            models.Index(fields=["slug"]),
            models.Index(fields=["deadline"]),
        ]
        ordering = ["-created_at"]

    def __str__(self):
        return self.title

    def save(self, *args, **kwargs):
        if not self.slug:
            self.slug = generate_unique_slug(Goal, self.title)
        super().save(*args, **kwargs)

    @property
    def progress(self) -> float:
        if not self.target_amount:
            return 0.0
        pct = float(self.current_amount) / float(self.target_amount) * 100
        return min(pct, 100.0)

    @property
    def is_past_deadline(self) -> bool:
        return bool(self.deadline and self.deadline < timezone.now())
