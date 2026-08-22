from django.conf import settings
from django.shortcuts import get_object_or_404
from rest_framework import generics, permissions, status
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.goals.realtime import broadcast_goal_event
from apps.notifications.tasks import send_deposit_notification, send_withdrawal_notification

from .models import LinkedCard, Payment
from .providers.registry import get_provider
from .serializers import AddCardSerializer, LinkedCardSerializer, PaymentSerializer
from .services import confirm_payment, fail_payment


def _notify_and_broadcast(payment: Payment) -> None:
    broadcast_goal_event(payment.goal, payment)
    if payment.type == Payment.Type.DEPOSIT:
        send_deposit_notification.delay(payment.id)
    else:
        send_withdrawal_notification.delay(payment.id)


class PaymentDetailView(generics.RetrieveAPIView):
    serializer_class = PaymentSerializer
    permission_classes = [permissions.IsAuthenticated]
    lookup_field = "pk"

    def get_queryset(self):
        return Payment.objects.filter(goal__owner=self.request.user)


class LinkedCardListCreateView(generics.ListCreateAPIView):
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        return LinkedCard.objects.filter(user=self.request.user)

    def get_serializer_class(self):
        return AddCardSerializer if self.request.method == "POST" else LinkedCardSerializer

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        if data["is_default"]:
            LinkedCard.objects.filter(user=request.user).update(is_default=False)
        has_existing = LinkedCard.objects.filter(user=request.user).exists()
        card = LinkedCard.objects.create(
            user=request.user,
            brand=data["brand"],
            last4=data["last4"],
            is_default=data["is_default"] or not has_existing,
        )
        return Response(LinkedCardSerializer(card).data, status=status.HTTP_201_CREATED)


class LinkedCardDeleteView(generics.DestroyAPIView):
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        return LinkedCard.objects.filter(user=self.request.user)


class BaseWebhookView(APIView):
    """Shared plumbing: verify via the provider strategy, apply state through
    the single idempotent `confirm_payment` service, broadcast over the
    goal's own WebSocket group, and hand back the provider-shaped response.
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
                _notify_and_broadcast(result.payment)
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
    never marks a payment paid directly, it only asks "the provider" (here,
    this stub) to. Disabled outside DEBUG so it can never substitute for a
    real webhook in production. Works for both deposits and withdrawals."""

    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, pk):
        if not settings.DEBUG:
            return Response({"detail": "Not available."}, status=status.HTTP_404_NOT_FOUND)

        payment = get_object_or_404(Payment, pk=pk, goal__owner=request.user)
        applied = confirm_payment(payment.id, f"sim-{payment.provider}-{payment.id}")
        if applied:
            _notify_and_broadcast(payment)
        payment.refresh_from_db()
        return Response(PaymentSerializer(payment).data)
