from rest_framework import serializers

from .models import LinkedCard, Payment


class LinkedCardSerializer(serializers.ModelSerializer):
    masked_display = serializers.CharField(read_only=True)

    class Meta:
        model = LinkedCard
        fields = ("id", "brand", "last4", "masked_display", "is_default", "created_at")
        read_only_fields = ("id", "masked_display", "created_at")


class AddCardSerializer(serializers.Serializer):
    """Mock/stub add-card flow -- this is not a real PCI-compliant card
    capture. It only ever accepts the last 4 digits, never a full PAN/CVV,
    which the client should never send or store in the first place."""

    brand = serializers.ChoiceField(choices=LinkedCard.Brand.choices, default=LinkedCard.Brand.OTHER)
    last4 = serializers.RegexField(regex=r"^\d{4}$")
    is_default = serializers.BooleanField(default=False)


class PaymentSerializer(serializers.ModelSerializer):
    class Meta:
        model = Payment
        fields = (
            "id",
            "goal",
            "type",
            "linked_card",
            "provider",
            "provider_transaction_id",
            "amount",
            "currency",
            "status",
            "reason",
            "is_auto",
            "created_at",
            "paid_at",
        )
        read_only_fields = fields
