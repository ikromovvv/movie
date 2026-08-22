from decimal import Decimal

from rest_framework import serializers

from apps.donations.models import Donation
from apps.moderation.models import CampaignReport
from apps.users.serializers import UserSerializer

from .models import Campaign, Comment


class CampaignListSerializer(serializers.ModelSerializer):
    owner = UserSerializer(read_only=True)
    progress = serializers.FloatField(read_only=True)
    donors_count = serializers.IntegerField(read_only=True)

    class Meta:
        model = Campaign
        fields = (
            "id", "slug", "title", "image", "goal_amount", "currency", "collected_amount",
            "progress", "donors_count", "deadline", "status", "category", "is_verified",
            "owner", "created_at",
        )


class CampaignDetailSerializer(serializers.ModelSerializer):
    owner = UserSerializer(read_only=True)
    progress = serializers.FloatField(read_only=True)
    donors_count = serializers.IntegerField(read_only=True)
    is_expired = serializers.BooleanField(read_only=True)

    class Meta:
        model = Campaign
        fields = (
            "id", "slug", "title", "description", "image", "goal_amount", "currency",
            "collected_amount", "progress", "donors_count", "deadline", "status", "category",
            "is_verified", "allow_anonymous", "show_donors", "show_collected_amount",
            "allow_comments", "owner", "is_expired", "created_at", "updated_at",
        )


class CampaignWriteSerializer(serializers.ModelSerializer):
    class Meta:
        model = Campaign
        fields = (
            "title", "description", "image", "goal_amount", "currency", "deadline",
            "category", "allow_anonymous", "show_donors", "show_collected_amount",
            "allow_comments", "status",
        )

    def validate_goal_amount(self, value):
        if value <= 0:
            raise serializers.ValidationError("Goal amount must be positive.")
        return value


class DonateSerializer(serializers.Serializer):
    amount = serializers.DecimalField(max_digits=16, decimal_places=2, min_value=Decimal("1"))
    provider = serializers.ChoiceField(choices=["click", "payme", "uzum", "bank_card"])
    donor_name = serializers.CharField(max_length=120, required=False, allow_blank=True)
    is_anonymous = serializers.BooleanField(default=False)
    message = serializers.CharField(max_length=500, required=False, allow_blank=True)


class DonationSerializer(serializers.ModelSerializer):
    display_name = serializers.CharField(read_only=True)

    class Meta:
        model = Donation
        fields = ("id", "amount", "currency", "display_name", "is_anonymous", "message", "status", "created_at")


class CommentSerializer(serializers.ModelSerializer):
    user = UserSerializer(read_only=True)

    class Meta:
        model = Comment
        fields = ("id", "campaign", "user", "text", "created_at")
        read_only_fields = ("id", "campaign", "user", "created_at")


class CampaignReportSerializer(serializers.ModelSerializer):
    class Meta:
        model = CampaignReport
        fields = ("id", "campaign", "reason", "description", "status", "created_at")
        read_only_fields = ("id", "status", "created_at")
