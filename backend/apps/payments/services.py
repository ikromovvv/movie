"""Payment confirmation lives in exactly one place so every provider's
webhook (deposit or withdrawal) goes through the same idempotency + locking
guarantees. Never mark a payment paid anywhere else (and never from a
frontend call) -- deposits are only ever confirmed by a verified webhook,
and withdrawals (manual or the deadline auto-withdrawal task) are only ever
confirmed here too."""

from decimal import Decimal

from django.db import IntegrityError, transaction
from django.db.models import F
from django.utils import timezone

from apps.goals.models import Goal

from .models import Payment


@transaction.atomic
def confirm_payment(payment_id: int, provider_transaction_id: str) -> bool:
    """Mark a payment as paid and apply it to the goal's current_amount --
    exactly once, no matter how many times the provider retries the webhook
    delivery. A deposit increases current_amount; a withdrawal decreases it.

    Returns True if this call performed the transition, False if the
    payment was already paid (idempotent no-op).
    """
    payment = Payment.objects.select_for_update().get(pk=payment_id)

    if payment.status == Payment.Status.PAID:
        # Already applied by an earlier delivery of this webhook -- no-op.
        return False

    payment.status = Payment.Status.PAID
    payment.paid_at = timezone.now()
    if provider_transaction_id and not payment.provider_transaction_id:
        payment.provider_transaction_id = provider_transaction_id
        try:
            payment.save(update_fields=["status", "paid_at", "provider_transaction_id", "updated_at"])
        except IntegrityError:
            # Another concurrent request already claimed this
            # provider_transaction_id on a different payment row -- treat as
            # a duplicate delivery and bail out without double-applying.
            return False
    else:
        payment.save(update_fields=["status", "paid_at", "updated_at"])

    # select_for_update locks the goal row so concurrent webhooks for other
    # payments on the same goal serialize on this increment/decrement
    # instead of racing a read-modify-write on the balance.
    goal = Goal.objects.select_for_update().get(pk=payment.goal_id)

    if payment.type == Payment.Type.DEPOSIT:
        Goal.objects.filter(pk=goal.pk).update(current_amount=F("current_amount") + payment.amount)
        goal.refresh_from_db(fields=["current_amount", "target_amount", "status"])
        if goal.current_amount >= goal.target_amount and goal.status == Goal.Status.ACTIVE:
            Goal.objects.filter(pk=goal.pk).update(status=Goal.Status.COMPLETED)
    else:  # WITHDRAWAL
        Goal.objects.filter(pk=goal.pk).update(current_amount=F("current_amount") - payment.amount)
        goal.refresh_from_db(fields=["current_amount"])
        if goal.current_amount <= 0:
            Goal.objects.filter(pk=goal.pk).update(status=Goal.Status.WITHDRAWN, current_amount=0)

    return True


def fail_payment(payment_id: int, status: str = Payment.Status.FAILED) -> None:
    with transaction.atomic():
        payment = Payment.objects.select_for_update().get(pk=payment_id)
        if payment.status == Payment.Status.PAID:
            return  # never downgrade an already-paid payment
        payment.status = status
        payment.save(update_fields=["status", "updated_at"])


def available_balance(goal: Goal) -> Decimal:
    """current_amount minus whatever is already tied up in a not-yet-final
    withdrawal, so two concurrent withdrawal requests can't jointly overdraw
    the goal before either one is confirmed."""
    pending = Payment.objects.filter(
        goal=goal,
        type=Payment.Type.WITHDRAWAL,
        status__in=[Payment.Status.PENDING, Payment.Status.PROCESSING],
    )
    reserved = sum((p.amount for p in pending), Decimal("0"))
    return goal.current_amount - reserved
