from datetime import timedelta

from celery import shared_task
from django.utils import timezone

from .models import Campaign


@shared_task
def check_expired_campaigns():
    now = timezone.now()
    updated = Campaign.objects.filter(status=Campaign.Status.ACTIVE, deadline__lt=now).update(
        status=Campaign.Status.EXPIRED
    )
    return {"expired": updated}


@shared_task
def send_deadline_reminders():
    from apps.notifications.tasks import send_email_task

    soon = timezone.now() + timedelta(days=1)
    ending_soon = Campaign.objects.filter(
        status=Campaign.Status.ACTIVE, deadline__gte=timezone.now(), deadline__lte=soon
    )
    for campaign in ending_soon:
        send_email_task.delay(
            campaign.owner.email,
            "Your campaign deadline is approaching",
            f'"{campaign.title}" ends within 24 hours. Currently at {campaign.progress:.0f}% of its goal.',
        )
    return {"reminded": ending_soon.count()}


@shared_task
def generate_campaign_statistics():
    """Placeholder for periodic stats aggregation (e.g. caching daily
    snapshots for dashboard charts). Kept intentionally simple for the MVP:
    /api/dashboard/analytics/ computes live aggregates on request instead."""
    return {
        "total_campaigns": Campaign.objects.count(),
        "active_campaigns": Campaign.objects.filter(status=Campaign.Status.ACTIVE).count(),
    }
