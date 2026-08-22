from django.conf import settings
from django.db import models

from apps.campaigns.models import Campaign


class CampaignReport(models.Model):
    class Reason(models.TextChoices):
        FRAUD = "fraud", "Fraud"
        SCAM = "scam", "Scam"
        ILLEGAL = "illegal_content", "Illegal content"
        FAKE_INFO = "fake_information", "Fake information"
        SPAM = "spam", "Spam"
        OTHER = "other", "Other"

    class Status(models.TextChoices):
        PENDING = "pending", "Pending"
        REVIEWING = "reviewing", "Reviewing"
        RESOLVED = "resolved", "Resolved"
        REJECTED = "rejected", "Rejected"

    campaign = models.ForeignKey(Campaign, on_delete=models.CASCADE, related_name="reports")
    reporter = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="reports_filed")
    reason = models.CharField(max_length=20, choices=Reason.choices)
    description = models.TextField(blank=True)
    status = models.CharField(max_length=12, choices=Status.choices, default=Status.PENDING)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return f"Report on {self.campaign} ({self.reason})"
