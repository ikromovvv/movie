from decimal import Decimal

from django.conf import settings
from django.db import models
from django.utils import timezone

from .utils import generate_unique_slug


class Currency(models.TextChoices):
    UZS = "UZS", "UZS"
    USD = "USD", "USD"
    EUR = "EUR", "EUR"


class Campaign(models.Model):
    class Status(models.TextChoices):
        DRAFT = "draft", "Draft"
        ACTIVE = "active", "Active"
        COMPLETED = "completed", "Completed"
        EXPIRED = "expired", "Expired"
        BLOCKED = "blocked", "Blocked"
        CANCELLED = "cancelled", "Cancelled"

    class Category(models.TextChoices):
        MEDICAL = "medical", "Medical"
        EDUCATION = "education", "Education"
        ANIMALS = "animals", "Animals"
        EMERGENCY = "emergency", "Emergency"
        COMMUNITY = "community", "Community"
        CREATIVE = "creative", "Creative"
        SPORT = "sport", "Sport"
        OTHER = "other", "Other"

    owner = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="campaigns")
    title = models.CharField(max_length=200)
    slug = models.SlugField(max_length=80, unique=True, db_index=True)
    description = models.TextField()
    image = models.ImageField(upload_to="campaigns/", blank=True, null=True)

    goal_amount = models.DecimalField(max_digits=16, decimal_places=2)
    currency = models.CharField(max_length=3, choices=Currency.choices, default=Currency.UZS)
    collected_amount = models.DecimalField(max_digits=16, decimal_places=2, default=Decimal("0"))

    deadline = models.DateTimeField(null=True, blank=True)
    status = models.CharField(max_length=12, choices=Status.choices, default=Status.ACTIVE, db_index=True)
    category = models.CharField(max_length=20, choices=Category.choices, default=Category.OTHER)

    allow_anonymous = models.BooleanField(default=True)
    show_donors = models.BooleanField(default=True)
    show_collected_amount = models.BooleanField(default=True)
    allow_comments = models.BooleanField(default=True)
    is_verified = models.BooleanField(default=False)

    created_at = models.DateTimeField(auto_now_add=True, db_index=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        indexes = [
            models.Index(fields=["status"]),
            models.Index(fields=["created_at"]),
            models.Index(fields=["slug"]),
        ]
        ordering = ["-created_at"]

    def __str__(self):
        return self.title

    def save(self, *args, **kwargs):
        if not self.slug:
            self.slug = generate_unique_slug(Campaign, self.title)
        super().save(*args, **kwargs)

    @property
    def progress(self) -> float:
        if not self.goal_amount:
            return 0.0
        pct = float(self.collected_amount) / float(self.goal_amount) * 100
        return min(pct, 100.0)

    @property
    def is_expired(self) -> bool:
        return bool(self.deadline and self.deadline < timezone.now())

    @property
    def donors_count(self) -> int:
        return self.donations.filter(status="paid").values("id").count()


class Comment(models.Model):
    campaign = models.ForeignKey(Campaign, on_delete=models.CASCADE, related_name="comments")
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="comments")
    text = models.CharField(max_length=1000)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return f"{self.user} on {self.campaign}"


