from celery import shared_task
from django.db import transaction
from django.utils import timezone

from .models import Goal


@shared_task
def auto_withdraw_due_goals():
    """Celery-beat periodic task: scan goals whose deadline has passed and
    that haven't been auto-withdrawn yet, and trigger a full withdrawal of
    the accumulated balance to the owner's default linked card. Runs every
    few minutes (see config/celery.py's beat schedule) -- safe to run
    concurrently/repeatedly because each goal is only ever processed once
    thanks to `auto_withdrawn_at` plus the same idempotent `confirm_payment`
    service the manual withdrawal endpoint uses.
    """
    from apps.payments.models import LinkedCard, Payment
    from apps.payments.services import confirm_payment

    due = Goal.objects.filter(
        status=Goal.Status.ACTIVE, deadline__isnull=False, deadline__lte=timezone.now(), auto_withdrawn_at__isnull=True
    )

    processed = 0
    skipped_no_card = 0

    for goal_id in list(due.values_list("id", flat=True)):
        with transaction.atomic():
            goal = Goal.objects.select_for_update().get(pk=goal_id)
            if goal.status != Goal.Status.ACTIVE or goal.auto_withdrawn_at is not None:
                continue  # already handled by a concurrent run

            if goal.current_amount <= 0:
                Goal.objects.filter(pk=goal.pk).update(
                    status=Goal.Status.WITHDRAWN, auto_withdrawn_at=timezone.now()
                )
                processed += 1
                continue

            card = LinkedCard.objects.filter(user_id=goal.owner_id, is_default=True).first() or (
                LinkedCard.objects.filter(user_id=goal.owner_id).first()
            )
            if card is None:
                # Nothing to withdraw to yet -- leave for the next sweep
                # once the owner links a card.
                skipped_no_card += 1
                continue

            payment = Payment.objects.create(
                goal=goal,
                type=Payment.Type.WITHDRAWAL,
                linked_card=card,
                provider=Payment.Provider.BANK_CARD,
                amount=goal.current_amount,
                currency=goal.currency,
                status=Payment.Status.PENDING,
                is_auto=True,
            )
            Goal.objects.filter(pk=goal.pk).update(auto_withdrawn_at=timezone.now())

        # System-initiated payout: the deadline sweep itself is the
        # authoritative trigger (there is no separate human "provider
        # redirect" step for an auto-withdrawal), so it confirms the payment
        # directly through the same idempotent service a webhook would use.
        applied = confirm_payment(payment.id, f"auto-{payment.id}")
        if applied:
            from apps.goals.realtime import broadcast_goal_event
            from apps.notifications.tasks import send_withdrawal_notification

            broadcast_goal_event(goal, payment)
            send_withdrawal_notification.delay(payment.id)
        processed += 1

    return {"processed": processed, "skipped_no_card": skipped_no_card}
