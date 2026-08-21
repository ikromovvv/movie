from asgiref.sync import async_to_sync
from channels.layers import get_channel_layer
from django.db.models import Q
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import generics, permissions, status
from rest_framework.exceptions import PermissionDenied
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import Conversation, ConversationParticipant, Message
from .rate_limit import is_rate_limited
from .serializers import ConversationSerializer, MessageSerializer


class ConversationListView(generics.ListCreateAPIView):
    """GET lists the requesting user's conversations (?search= filters by the
    other participant's name). POST starts (or reuses) a direct conversation
    with {"user_id": <id>} — used by the Discover "online users" list to chat
    with a specific person, complementing the queue-based /matching/start/
    flow which pairs two anonymous waiters together."""

    serializer_class = ConversationSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        qs = (
            Conversation.objects.filter(participants__user=self.request.user, participants__is_active=True)
            .distinct()
            .order_by("-updated_at")
        )
        search = self.request.query_params.get("search")
        if search:
            qs = qs.filter(
                Q(participants__user__username__icontains=search)
                | Q(participants__user__display_name__icontains=search)
            ).distinct()
        return qs

    def create(self, request, *args, **kwargs):
        from django.contrib.auth import get_user_model

        from apps.moderation.models import Block

        User = get_user_model()
        target_id = request.data.get("user_id")
        if not target_id:
            return Response({"detail": "user_id is required."}, status=400)
        if int(target_id) == request.user.id:
            return Response({"detail": "You cannot start a conversation with yourself."}, status=400)
        target = get_object_or_404(User, pk=target_id)

        blocked = Block.objects.filter(
            Q(blocker=request.user, blocked=target) | Q(blocker=target, blocked=request.user)
        ).exists()
        if blocked:
            return Response({"detail": "This user is not available to chat."}, status=403)

        existing = (
            Conversation.objects.filter(participants__user=request.user)
            .filter(participants__user=target)
            .distinct()
            .first()
        )
        if existing:
            for p in existing.participants.filter(user=request.user, is_active=False):
                p.is_active = True
                p.left_at = None
                p.save(update_fields=["is_active", "left_at"])
            serializer = self.get_serializer(existing)
            return Response(serializer.data, status=status.HTTP_200_OK)

        conversation = Conversation.objects.create()
        ConversationParticipant.objects.create(conversation=conversation, user=request.user)
        ConversationParticipant.objects.create(conversation=conversation, user=target)

        channel_layer = get_channel_layer()
        async_to_sync(channel_layer.group_send)(
            f"user_{target.id}",
            {
                "type": "matching.found",
                "conversation_id": conversation.id,
            },
        )

        serializer = self.get_serializer(conversation)
        return Response(serializer.data, status=status.HTTP_201_CREATED)


class ConversationDetailView(generics.RetrieveDestroyAPIView):
    serializer_class = ConversationSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        return Conversation.objects.filter(participants__user=self.request.user).distinct()

    def perform_destroy(self, instance):
        # "Leave conversation": deactivate this user's participation rather than
        # hard-deleting shared history.
        participant = get_object_or_404(
            ConversationParticipant, conversation=instance, user=self.request.user
        )
        participant.is_active = False
        participant.left_at = timezone.now()
        participant.save(update_fields=["is_active", "left_at"])
        if not instance.participants.filter(is_active=True).exists():
            instance.is_active = False
            instance.save(update_fields=["is_active"])

        channel_layer = get_channel_layer()
        async_to_sync(channel_layer.group_send)(
            f"chat_{instance.id}",
            {
                "type": "conversation.closed",
                "left_user_id": self.request.user.id,
            },
        )


def _ensure_participant(conversation, user):
    if not ConversationParticipant.objects.filter(
        conversation=conversation, user=user, is_active=True
    ).exists():
        raise PermissionDenied("You are not a participant of this conversation.")


class MessageListCreateView(generics.ListCreateAPIView):
    serializer_class = MessageSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_conversation(self):
        return get_object_or_404(Conversation, pk=self.kwargs["conversation_id"])

    def get_queryset(self):
        conversation = self.get_conversation()
        _ensure_participant(conversation, self.request.user)
        return conversation.messages.order_by("created_at")

    def create(self, request, *args, **kwargs):
        conversation = self.get_conversation()
        _ensure_participant(conversation, request.user)

        if is_rate_limited(request.user.id):
            return Response(
                {"detail": "You're sending messages too fast. Please slow down."},
                status=status.HTTP_429_TOO_MANY_REQUESTS,
            )

        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        message = Message.objects.create(
            conversation=conversation,
            sender=request.user,
            content=serializer.validated_data["content"],
        )
        conversation.updated_at = timezone.now()
        conversation.save(update_fields=["updated_at"])

        channel_layer = get_channel_layer()
        async_to_sync(channel_layer.group_send)(
            f"chat_{conversation.id}",
            {
                "type": "chat.message",
                "message": MessageSerializer(message).data,
            },
        )

        return Response(MessageSerializer(message).data, status=status.HTTP_201_CREATED)


class DeleteMessageView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def delete(self, request, message_id):
        message = get_object_or_404(Message, pk=message_id)
        if message.sender_id != request.user.id:
            raise PermissionDenied("You can only delete your own messages.")
        message.deleted_at = timezone.now()
        message.save(update_fields=["deleted_at"])

        channel_layer = get_channel_layer()
        async_to_sync(channel_layer.group_send)(
            f"chat_{message.conversation_id}",
            {
                "type": "message.deleted",
                "message_id": message.id,
            },
        )
        return Response(status=status.HTTP_204_NO_CONTENT)
