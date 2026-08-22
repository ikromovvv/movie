from django.conf import settings
from django.db import models


class Notification(models.Model):
    class Type(models.TextChoices):
        DEPOSIT_RECEIVED = "deposit_received", "Deposit received"
        WITHDRAWAL_COMPLETED = "withdrawal_completed", "Withdrawal completed"
        GOAL_COMPLETED = "goal_completed", "Goal completed"
        DEADLINE_REMINDER = "deadline_reminder", "Deadline reminder"

    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="notifications")
    type = models.CharField(max_length=30, choices=Type.choices)
    message = models.CharField(max_length=500)
    payload = models.JSONField(default=dict, blank=True)
    is_read = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return f"{self.type} -> {self.user}"
