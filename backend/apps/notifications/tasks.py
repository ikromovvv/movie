from celery import shared_task
from django.core.mail import send_mail


@shared_task
def send_email_task(to_email: str, subject: str, message: str):
    if not to_email:
        return {"sent": False, "reason": "no recipient"}
    send_mail(subject, message, None, [to_email], fail_silently=True)
    return {"sent": True}


@shared_task
def send_donation_notification(donation_id: int):
    from apps.donations.models import Donation

    from .models import Notification

    try:
        donation = Donation.objects.select_related("campaign", "campaign__owner").get(pk=donation_id)
    except Donation.DoesNotExist:
        return {"sent": False}

    owner = donation.campaign.owner
    message = f"{donation.display_name} donated {donation.amount} {donation.currency} to \"{donation.campaign.title}\"."
    Notification.objects.create(
        user=owner,
        type=Notification.Type.DONATION_RECEIVED,
        message=message,
        payload={"campaign_id": donation.campaign_id, "donation_id": donation.id, "amount": str(donation.amount)},
    )
    send_email_task.delay(owner.email, "New donation received", message)
    return {"sent": True}
