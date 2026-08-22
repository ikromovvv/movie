from decimal import Decimal

from rest_framework import serializers

from apps.users.serializers import UserSerializer

from .models import Goal


class GoalListSerializer(serializers.ModelSerializer):
    owner = UserSerializer(read_only=True)
    progress = serializers.FloatField(read_only=True)
    is_past_deadline = serializers.BooleanField(read_only=True)

    class Meta:
        model = Goal
        fields = (
            "id", "slug", "title", "image", "target_amount", "currency", "current_amount",
            "progress", "deadline", "status", "is_past_deadline", "owner", "created_at",
        )


class GoalDetailSerializer(serializers.ModelSerializer):
    owner = UserSerializer(read_only=True)
    progress = serializers.FloatField(read_only=True)
    is_past_deadline = serializers.BooleanField(read_only=True)

    class Meta:
        model = Goal
        fields = (
            "id", "slug", "title", "description", "image", "target_amount", "currency",
            "current_amount", "progress", "deadline", "status", "is_past_deadline",
            "auto_withdrawn_at", "owner", "created_at", "updated_at",
        )


class GoalWriteSerializer(serializers.ModelSerializer):
    class Meta:
        model = Goal
        fields = ("title", "description", "image", "target_amount", "currency", "deadline")

    def validate_target_amount(self, value):
        if value <= 0:
            raise serializers.ValidationError("Target amount must be positive.")
        return value


class DepositSerializer(serializers.Serializer):
    amount = serializers.DecimalField(max_digits=16, decimal_places=2, min_value=Decimal("1"))
    provider = serializers.ChoiceField(choices=["click", "payme", "uzum", "bank_card"])


class WithdrawSerializer(serializers.Serializer):
    amount = serializers.DecimalField(max_digits=16, decimal_places=2, min_value=Decimal("1"), required=False)
    reason = serializers.CharField(max_length=500, required=False, allow_blank=True)
    linked_card_id = serializers.IntegerField(required=False)
