"""Payment confirmation lives in exactly one place so every provider's
webhook goes through the same idempotency + locking guarantees. Never mark
a donation/payment paid anywhere else (and never from a frontend call)."""

from django.db import IntegrityError, transaction
from django.db.models import F
from django.utils import timezone

from apps.campaigns.models import Campaign
from apps.donations.models import Donation

from .models import Payment


@transaction.atomic
def confirm_payment(payment_id: int, provider_transaction_id: str) -> bool:
    """Mark a payment (and its donation) as paid and apply the donation
    amount to the campaign's collected_amount -- exactly once, no matter how
    many times the provider retries the webhook delivery.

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
            # a duplicate delivery and bail out without double-crediting.
            return False
    else:
        payment.save(update_fields=["status", "paid_at", "updated_at"])

    donation = Donation.objects.select_for_update().get(pk=payment.donation_id)
    if donation.status != Donation.Status.PAID:
        donation.status = Donation.Status.PAID
        donation.save(update_fields=["status"])

        # select_for_update locks the campaign row so concurrent webhooks
        # for other donations on the same campaign serialize on this
        # increment instead of racing a read-modify-write on the total.
        Campaign.objects.select_for_update().get(pk=donation.campaign_id)
        Campaign.objects.filter(pk=donation.campaign_id).update(
            collected_amount=F("collected_amount") + donation.amount
        )

    return True


def fail_payment(payment_id: int, status: str = Payment.Status.FAILED) -> None:
    with transaction.atomic():
        payment = Payment.objects.select_for_update().get(pk=payment_id)
        if payment.status == Payment.Status.PAID:
            return  # never downgrade an already-paid payment
        payment.status = status
        payment.save(update_fields=["status", "updated_at"])
        Donation.objects.filter(pk=payment.donation_id).exclude(status=Donation.Status.PAID).update(
            status=Donation.Status.FAILED
        )
