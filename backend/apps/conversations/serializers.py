from django.conf import settings
from rest_framework import serializers

from apps.users.serializers import UserPublicSerializer

from .models import Conversation, ConversationParticipant, Message


class MessageSerializer(serializers.ModelSerializer):
    sender = UserPublicSerializer(read_only=True)
    is_deleted = serializers.BooleanField(read_only=True)

    class Meta:
        model = Message
        fields = [
            "id",
            "conversation",
            "sender",
            "content",
            "is_read",
            "created_at",
            "updated_at",
            "deleted_at",
            "is_deleted",
        ]
        read_only_fields = ["id", "conversation", "sender", "is_read", "created_at", "updated_at", "deleted_at"]

    def to_representation(self, instance):
        data = super().to_representation(instance)
        if instance.deleted_at is not None:
            data["content"] = "Message deleted"
        return data

    def validate_content(self, value):
        value = value.strip()
        if not value:
            raise serializers.ValidationError("Message cannot be empty.")
        if len(value) > settings.MAX_MESSAGE_LENGTH:
            raise serializers.ValidationError(
                f"Message cannot exceed {settings.MAX_MESSAGE_LENGTH} characters."
            )
        return value


class ConversationParticipantSerializer(serializers.ModelSerializer):
    user = UserPublicSerializer(read_only=True)

    class Meta:
        model = ConversationParticipant
        fields = ["id", "user", "joined_at", "left_at", "is_active"]


class ConversationSerializer(serializers.ModelSerializer):
    participants = ConversationParticipantSerializer(many=True, read_only=True)
    other_participant = serializers.SerializerMethodField()
    last_message = serializers.SerializerMethodField()
    unread_count = serializers.SerializerMethodField()

    class Meta:
        model = Conversation
        fields = [
            "id",
            "created_at",
            "updated_at",
            "is_active",
            "participants",
            "other_participant",
            "last_message",
            "unread_count",
        ]

    def get_other_participant(self, obj):
        request = self.context.get("request")
        if not request:
            return None
        for p in obj.participants.all():
            if p.user_id != request.user.id:
                return UserPublicSerializer(p.user).data
        return None

    def get_last_message(self, obj):
        msg = obj.messages.order_by("-created_at").first()
        if not msg:
            return None
        return MessageSerializer(msg).data

    def get_unread_count(self, obj):
        request = self.context.get("request")
        if not request:
            return 0
        return obj.messages.filter(is_read=False).exclude(sender=request.user).count()
