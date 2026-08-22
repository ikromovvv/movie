from django.contrib.auth import get_user_model
from django.db import transaction
from django.db.models import Count, ExpressionWrapper, F, Q, Sum, fields as db_fields
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import filters, generics, permissions, status
from rest_framework.exceptions import PermissionDenied
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.donations.models import Donation
from apps.moderation.models import CampaignReport
from apps.payments.models import Payment
from apps.payments.providers.registry import get_provider
from apps.payments.serializers import PaymentSerializer

from .models import Campaign, Comment
from .permissions import IsOwnerOrReadOnly
from .serializers import (
    CampaignDetailSerializer,
    CampaignListSerializer,
    CampaignReportSerializer,
    CampaignWriteSerializer,
    CommentSerializer,
    DonateSerializer,
    DonationSerializer,
)

User = get_user_model()

SORT_MAP = {
    "popular": "-collected_amount",
    "newest": "-created_at",
    "almost_completed": "-collected_amount",  # refined below
    "ending_soon": "deadline",
}


class CampaignListCreateView(generics.ListCreateAPIView):
    filter_backends = [filters.SearchFilter]
    search_fields = ["title", "description"]

    def get_queryset(self):
        qs = Campaign.objects.select_related("owner").annotate(
            donors_total=Count("donations", filter=Q(donations__status="paid"), distinct=True)
        )
        if self.request.method == "GET":
            qs = qs.filter(status=Campaign.Status.ACTIVE)
        category = self.request.query_params.get("category")
        if category:
            qs = qs.filter(category=category)
        search = self.request.query_params.get("search")
        if search:
            qs = qs.filter(Q(title__icontains=search) | Q(description__icontains=search))
        sort = self.request.query_params.get("sort", "newest")
        if sort == "almost_completed":
            qs = qs.annotate(
                remaining=ExpressionWrapper(
                    F("goal_amount") - F("collected_amount"), output_field=db_fields.DecimalField()
                )
            ).order_by("remaining")
        elif sort in SORT_MAP:
            qs = qs.order_by(SORT_MAP[sort])
        else:
            qs = qs.order_by("-created_at")
        return qs

    def get_serializer_class(self):
        return CampaignWriteSerializer if self.request.method == "POST" else CampaignListSerializer

    def perform_create(self, serializer):
        serializer.save(owner=self.request.user)

    def create(self, request, *args, **kwargs):
        if not request.user.is_authenticated:
            return Response({"detail": "Authentication required."}, status=status.HTTP_401_UNAUTHORIZED)
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        campaign = serializer.save(owner=request.user, status=Campaign.Status.ACTIVE)
        return Response(CampaignDetailSerializer(campaign).data, status=status.HTTP_201_CREATED)


class CampaignDetailView(generics.RetrieveUpdateDestroyAPIView):
    permission_classes = [IsOwnerOrReadOnly]
    serializer_class = CampaignDetailSerializer

    def get_queryset(self):
        return Campaign.objects.select_related("owner")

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
            return CampaignWriteSerializer
        return CampaignDetailSerializer

    def update(self, request, *args, **kwargs):
        instance = self.get_object()
        if instance.owner_id != request.user.id:
            raise PermissionDenied("Only the campaign owner can edit it.")
        serializer = self.get_serializer(instance, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(CampaignDetailSerializer(instance).data)


class DonateView(APIView):
    """POST /api/campaigns/:id/donate/ -- creates a Donation (pending) and a
    Payment for the chosen provider in one atomic step, then asks the
    provider strategy to build whatever the client needs to continue.
    Nothing here ever marks a donation paid -- that only ever happens via a
    verified webhook (see apps.payments.services.confirm_payment)."""

    permission_classes = [permissions.AllowAny]

    @transaction.atomic
    def post(self, request, campaign_id):
        campaign = get_object_or_404(Campaign, pk=campaign_id)
        if campaign.status != Campaign.Status.ACTIVE or campaign.is_expired:
            return Response({"detail": "This campaign is not accepting donations."}, status=400)

        serializer = DonateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data

        donation = Donation.objects.create(
            campaign=campaign,
            user=request.user if request.user.is_authenticated else None,
            amount=data["amount"],
            currency=campaign.currency,
            donor_name=data.get("donor_name", ""),
            is_anonymous=data["is_anonymous"],
            message=data.get("message", ""),
            status=Donation.Status.PENDING,
        )
        payment = Payment.objects.create(
            donation=donation,
            provider=data["provider"],
            amount=donation.amount,
            currency=donation.currency,
            status=Payment.Status.PENDING,
        )

        provider = get_provider(data["provider"])
        init_result = provider.init_payment(payment)

        return Response(
            {
                "donation_id": donation.id,
                "payment": PaymentSerializer(payment).data,
                "provider": init_result.provider,
                "redirect_url": init_result.redirect_url,
                "payload": init_result.payload,
            },
            status=status.HTTP_201_CREATED,
        )


class CampaignDonationsView(generics.ListAPIView):
    serializer_class = DonationSerializer
    permission_classes = [permissions.AllowAny]

    def get_queryset(self):
        campaign = get_object_or_404(Campaign, pk=self.kwargs["campaign_id"])
        qs = Donation.objects.filter(campaign=campaign, status=Donation.Status.PAID)
        if not campaign.show_donors:
            qs = qs.none()
        return qs


class CampaignCommentsView(generics.ListCreateAPIView):
    serializer_class = CommentSerializer
    permission_classes = [permissions.IsAuthenticatedOrReadOnly]

    def get_queryset(self):
        return Comment.objects.filter(campaign_id=self.kwargs["campaign_id"]).select_related("user")

    def perform_create(self, serializer):
        campaign = get_object_or_404(Campaign, pk=self.kwargs["campaign_id"])
        if not campaign.allow_comments:
            raise PermissionDenied("Comments are disabled for this campaign.")
        serializer.save(campaign=campaign, user=self.request.user)


class CommentDeleteView(generics.DestroyAPIView):
    queryset = Comment.objects.all()
    permission_classes = [permissions.IsAuthenticated]

    def get_object(self):
        obj = get_object_or_404(Comment, pk=self.kwargs["pk"])
        if obj.user_id != self.request.user.id and not self.request.user.is_staff:
            raise PermissionDenied("Only the author or a moderator can delete this comment.")
        return obj


class CampaignReportView(generics.CreateAPIView):
    serializer_class = CampaignReportSerializer
    permission_classes = [permissions.IsAuthenticated]

    def perform_create(self, serializer):
        campaign = get_object_or_404(Campaign, pk=self.kwargs["campaign_id"])
        serializer.save(campaign=campaign, reporter=self.request.user)


class StatsView(APIView):
    permission_classes = [permissions.AllowAny]

    def get(self, request):
        totals = Campaign.objects.aggregate(
            total_campaigns=Count("id"),
            total_collected_uzs=Sum("collected_amount", filter=Q(currency="UZS")),
        )
        return Response(
            {
                "total_campaigns": totals["total_campaigns"] or 0,
                "total_collected_uzs": str(totals["total_collected_uzs"] or 0),
                "total_users": User.objects.count(),
                "total_donations": Donation.objects.filter(status=Donation.Status.PAID).count(),
            }
        )


class DashboardOverviewView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        campaigns = Campaign.objects.filter(owner=request.user)
        donations = Donation.objects.filter(campaign__owner=request.user, status=Donation.Status.PAID)
        agg = campaigns.aggregate(total_collected=Sum("collected_amount"))
        return Response(
            {
                "total_campaigns": campaigns.count(),
                "active_campaigns": campaigns.filter(status=Campaign.Status.ACTIVE).count(),
                "total_collected": str(agg["total_collected"] or 0),
                "total_donations": donations.count(),
            }
        )


class DashboardCampaignsView(generics.ListAPIView):
    serializer_class = CampaignListSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        return (
            Campaign.objects.filter(owner=self.request.user)
            .annotate(donors_total=Count("donations", filter=Q(donations__status="paid"), distinct=True))
            .order_by("-created_at")
        )


class DashboardAnalyticsView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        campaigns = Campaign.objects.filter(owner=request.user)
        series = [
            {
                "slug": c.slug,
                "title": c.title,
                "collected_amount": str(c.collected_amount),
                "goal_amount": str(c.goal_amount),
                "progress": c.progress,
                "created_at": c.created_at.isoformat(),
            }
            for c in campaigns.order_by("created_at")
        ]
        recent_donations = (
            Donation.objects.filter(campaign__owner=request.user, status=Donation.Status.PAID)
            .select_related("campaign")
            .order_by("-created_at")[:20]
        )
        return Response(
            {
                "campaigns": series,
                "recent_donations": DonationSerializer(recent_donations, many=True).data,
            }
        )


class DashboardPaymentsView(generics.ListAPIView):
    """The current user's own payment/donation history."""

    serializer_class = PaymentSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        return Payment.objects.filter(donation__user=self.request.user).select_related("donation")
