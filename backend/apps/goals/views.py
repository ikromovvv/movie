from decimal import Decimal

from django.db import transaction
from django.db.models import Sum
from django.shortcuts import get_object_or_404
from rest_framework import generics, permissions, status
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.payments.models import LinkedCard, Payment
from apps.payments.providers.registry import get_provider
from apps.payments.serializers import PaymentSerializer
from apps.payments.services import available_balance

from .models import Goal
from .permissions import IsOwner
from .serializers import (
    DepositSerializer,
    GoalDetailSerializer,
    GoalListSerializer,
    GoalWriteSerializer,
    WithdrawSerializer,
)


class GoalListCreateView(generics.ListCreateAPIView):
    """Goals are entirely private to their owner -- there is no public
    listing/discovery, unlike the old campaign Explore page."""

    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        qs = Goal.objects.filter(owner=self.request.user).select_related("owner")
        status_filter = self.request.query_params.get("status")
        if status_filter:
            qs = qs.filter(status=status_filter)
        return qs.order_by("-created_at")

    def get_serializer_class(self):
        return GoalWriteSerializer if self.request.method == "POST" else GoalListSerializer

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        goal = serializer.save(owner=request.user, status=Goal.Status.ACTIVE)
        return Response(GoalDetailSerializer(goal).data, status=status.HTTP_201_CREATED)


class GoalDetailView(generics.RetrieveUpdateDestroyAPIView):
    permission_classes = [permissions.IsAuthenticated, IsOwner]
    serializer_class = GoalDetailSerializer

    def get_queryset(self):
        return Goal.objects.filter(owner=self.request.user).select_related("owner")

    def get_object(self):
        lookup = self.kwargs["slug_or_id"]
        qs = self.get_queryset()
        if lookup.isdigit():
            obj = get_object_or_404(qs, pk=int(lookup))
        else:
            obj = get_object_or_404(qs, slug=lookup)
        self.check_object_permissions(self.request, obj)
        return obj

    def get_serializer_class(self):
        if self.request.method in ("PATCH", "PUT"):
            return GoalWriteSerializer
        return GoalDetailSerializer

    def update(self, request, *args, **kwargs):
        instance = self.get_object()
        serializer = self.get_serializer(instance, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(GoalDetailSerializer(instance).data)


class DepositView(APIView):
    """POST /api/goals/:id/deposit/ -- creates a deposit-type Payment
    (pending) for the chosen provider in one atomic step, then asks the
    provider strategy to build whatever the client needs to continue.
    Nothing here ever marks a deposit paid -- that only ever happens via a
    verified webhook (see apps.payments.services.confirm_payment). Only the
    goal's own owner may deposit into it -- there is no cross-user
    contribution any more."""

    permission_classes = [permissions.IsAuthenticated]

    @transaction.atomic
    def post(self, request, goal_id):
        goal = get_object_or_404(Goal, pk=goal_id, owner=request.user)
        if goal.status not in (Goal.Status.ACTIVE, Goal.Status.COMPLETED):
            return Response({"detail": "This goal is not accepting deposits."}, status=400)

        serializer = DepositSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data

        payment = Payment.objects.create(
            goal=goal,
            type=Payment.Type.DEPOSIT,
            provider=data["provider"],
            amount=data["amount"],
            currency=goal.currency,
            status=Payment.Status.PENDING,
        )

        provider = get_provider(data["provider"])
        init_result = provider.init_payment(payment)

        return Response(
            {
                "payment": PaymentSerializer(payment).data,
                "provider": init_result.provider,
                "redirect_url": init_result.redirect_url,
                "payload": init_result.payload,
            },
            status=status.HTTP_201_CREATED,
        )


class WithdrawView(APIView):
    """POST /api/goals/:id/withdraw/ -- withdraws the owner's own money back
    to their own linked card. `reason` is required for an early (before the
    deadline) withdrawal and just recorded for the owner's own reference --
    there is no review/approval step since it's the user's own money.
    Amount defaults to the full available balance. Goes through the exact
    same idempotent backend-confirmed state machine as a deposit; the
    balance is only decremented once the payment is confirmed paid (see
    apps.payments.services.confirm_payment), guarded against double
    withdrawal by `available_balance` accounting for any other
    still-pending withdrawal on this goal."""

    permission_classes = [permissions.IsAuthenticated]

    @transaction.atomic
    def post(self, request, goal_id):
        goal = get_object_or_404(Goal.objects.select_for_update(), pk=goal_id, owner=request.user)
        if goal.status not in (Goal.Status.ACTIVE, Goal.Status.COMPLETED):
            return Response({"detail": "This goal has no balance left to withdraw."}, status=400)

        serializer = WithdrawSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data

        balance = available_balance(goal)
        amount = data.get("amount") or balance
        if amount <= 0 or amount > balance:
            raise ValidationError({"amount": "Amount exceeds the goal's available balance."})

        is_early = not goal.is_past_deadline
        reason = data.get("reason", "")
        if is_early and not reason:
            raise ValidationError({"reason": "A reason is required for an early withdrawal."})

        linked_card_id = data.get("linked_card_id")
        if linked_card_id:
            card = get_object_or_404(LinkedCard, pk=linked_card_id, user=request.user)
        else:
            card = LinkedCard.objects.filter(user=request.user, is_default=True).first() or (
                LinkedCard.objects.filter(user=request.user).first()
            )
        if card is None:
            raise ValidationError({"linked_card_id": "Link a card before withdrawing."})

        payment = Payment.objects.create(
            goal=goal,
            type=Payment.Type.WITHDRAWAL,
            linked_card=card,
            provider=Payment.Provider.BANK_CARD,
            amount=amount,
            currency=goal.currency,
            status=Payment.Status.PENDING,
            reason=reason,
            is_auto=False,
        )

        provider = get_provider(Payment.Provider.BANK_CARD)
        init_result = provider.init_payment(payment)

        return Response(
            {
                "payment": PaymentSerializer(payment).data,
                "provider": init_result.provider,
                "payload": init_result.payload,
            },
            status=status.HTTP_201_CREATED,
        )


class DashboardOverviewView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        goals = Goal.objects.filter(owner=request.user)
        total_saved = goals.aggregate(total=Sum("current_amount"))["total"] or Decimal("0")
        deposits = Payment.objects.filter(
            goal__owner=request.user, type=Payment.Type.DEPOSIT, status=Payment.Status.PAID
        )
        return Response(
            {
                "total_goals": goals.count(),
                "active_goals": goals.filter(status=Goal.Status.ACTIVE).count(),
                "total_saved": str(total_saved),
                "total_deposits": deposits.count(),
            }
        )


class DashboardGoalsView(generics.ListAPIView):
    serializer_class = GoalListSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        return Goal.objects.filter(owner=self.request.user).order_by("-created_at")


class DashboardAnalyticsView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        goals = Goal.objects.filter(owner=request.user)
        series = [
            {
                "slug": g.slug,
                "title": g.title,
                "current_amount": str(g.current_amount),
                "target_amount": str(g.target_amount),
                "progress": g.progress,
                "created_at": g.created_at.isoformat(),
            }
            for g in goals.order_by("created_at")
        ]
        recent_payments = (
            Payment.objects.filter(goal__owner=request.user, status=Payment.Status.PAID)
            .select_related("goal")
            .order_by("-created_at")[:20]
        )
        return Response(
            {
                "goals": series,
                "recent_payments": PaymentSerializer(recent_payments, many=True).data,
            }
        )


class DashboardPaymentsView(generics.ListAPIView):
    """The current user's own deposit/withdrawal history."""

    serializer_class = PaymentSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        return Payment.objects.filter(goal__owner=self.request.user).select_related("goal")
