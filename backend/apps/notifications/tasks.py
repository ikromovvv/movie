from celery import shared_task
from django.core.mail import send_mail


@shared_task
def send_email_task(to_email: str, subject: str, message: str):
    if not to_email:
        return {"sent": False, "reason": "no recipient"}
    send_mail(subject, message, None, [to_email], fail_silently=True)
    return {"sent": True}


@shared_task
def send_deposit_notification(payment_id: int):
    from apps.payments.models import Payment

    from .models import Notification

    try:
        payment = Payment.objects.select_related("goal", "goal__owner").get(pk=payment_id)
    except Payment.DoesNotExist:
        return {"sent": False}

    owner = payment.goal.owner
    message = f"You deposited {payment.amount} {payment.currency} into \"{payment.goal.title}\"."
    Notification.objects.create(
        user=owner,
        type=Notification.Type.DEPOSIT_RECEIVED,
        message=message,
        payload={"goal_id": payment.goal_id, "payment_id": payment.id, "amount": str(payment.amount)},
    )
    send_email_task.delay(owner.email, "Deposit received", message)
    return {"sent": True}


@shared_task
def send_withdrawal_notification(payment_id: int):
    from apps.payments.models import Payment

    from .models import Notification

    try:
        payment = Payment.objects.select_related("goal", "goal__owner", "linked_card").get(pk=payment_id)
    except Payment.DoesNotExist:
        return {"sent": False}

    owner = payment.goal.owner
    card_display = payment.linked_card.masked_display if payment.linked_card else "your linked card"
    trigger = "automatically at the deadline" if payment.is_auto else "on your request"
    message = (
        f"{payment.amount} {payment.currency} was withdrawn from \"{payment.goal.title}\" to {card_display} "
        f"({trigger})."
    )
    Notification.objects.create(
        user=owner,
        type=Notification.Type.WITHDRAWAL_COMPLETED,
        message=message,
        payload={"goal_id": payment.goal_id, "payment_id": payment.id, "amount": str(payment.amount)},
    )
    send_email_task.delay(owner.email, "Withdrawal completed", message)
    return {"sent": True}
