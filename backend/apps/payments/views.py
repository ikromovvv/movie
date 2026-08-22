from django.conf import settings
from django.shortcuts import get_object_or_404
from rest_framework import generics, permissions, status
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.campaigns.realtime import broadcast_donation_created
from apps.notifications.tasks import send_donation_notification

from .models import Payment
from .providers.registry import get_provider
from .serializers import PaymentSerializer
from .services import confirm_payment, fail_payment


class PaymentDetailView(generics.RetrieveAPIView):
    queryset = Payment.objects.all()
    serializer_class = PaymentSerializer
    permission_classes = [permissions.AllowAny]
    lookup_field = "pk"


class BaseWebhookView(APIView):
    """Shared plumbing: verify via the provider strategy, apply state through
    the single idempotent `confirm_payment` service, broadcast over the
    campaign's WebSocket group, and hand back the provider-shaped response.
    Frontend "I paid!" calls never reach this code path -- only the
    provider's own servers call these URLs."""

    permission_classes = [permissions.AllowAny]
    authentication_classes = []
    provider_code = None

    def post(self, request, *args, **kwargs):
        provider = get_provider(self.provider_code)
        result = provider.verify_webhook(dict(request.headers), request.data)

        if not result.ok or result.payment is None:
            return Response(result.response_body or {"error": result.error}, status=result.http_status or 400)

        if result.action == "paid":
            applied = confirm_payment(result.payment.id, result.provider_transaction_id or "")
            if applied:
                donation = result.payment.donation
                broadcast_donation_created(donation.campaign, donation)
                send_donation_notification.delay(donation.id)
        elif result.action == "cancelled":
            fail_payment(result.payment.id, Payment.Status.CANCELLED)
        elif result.action == "create" and result.provider_transaction_id:
            Payment.objects.filter(pk=result.payment.id, provider_transaction_id__isnull=True).update(
                provider_transaction_id=result.provider_transaction_id, status=Payment.Status.PROCESSING
            )

        return Response(result.response_body or {"status": "ok"}, status=result.http_status or 200)


class ClickWebhookView(BaseWebhookView):
    provider_code = Payment.Provider.CLICK


class PaymeWebhookView(BaseWebhookView):
    provider_code = Payment.Provider.PAYME


class UzumWebhookView(BaseWebhookView):
    provider_code = Payment.Provider.UZUM


class BankCardWebhookView(BaseWebhookView):
    provider_code = Payment.Provider.BANK_CARD


class SimulateProviderCallbackView(APIView):
    """DEBUG-only convenience endpoint standing in for a real Click/Payme/
    Uzum sandbox callback, which this MVP has no merchant credentials to
    trigger for real. It goes through the exact same idempotent
    `confirm_payment` service a genuine webhook uses -- the frontend still
    never marks a donation paid directly, it only asks "the provider" (here,
    this stub) to. Disabled outside DEBUG so it can never substitute for a
    real webhook in production."""

    permission_classes = [permissions.AllowAny]

    def post(self, request, pk):
        if not settings.DEBUG:
            return Response({"detail": "Not available."}, status=status.HTTP_404_NOT_FOUND)

        payment = get_object_or_404(Payment, pk=pk)
        applied = confirm_payment(payment.id, f"sim-{payment.provider}-{payment.id}")
        if applied:
            donation = payment.donation
            broadcast_donation_created(donation.campaign, donation)
            send_donation_notification.delay(donation.id)
        payment.refresh_from_db()
        return Response(PaymentSerializer(payment).data)
