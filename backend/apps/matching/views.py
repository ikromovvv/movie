from asgiref.sync import async_to_sync
from channels.layers import get_channel_layer
from rest_framework import permissions, status
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.conversations.models import Conversation, ConversationParticipant
from apps.moderation.models import Block

from . import queue


def _blocked_ids(user):
    a = Block.objects.filter(blocker=user).values_list("blocked_id", flat=True)
    b = Block.objects.filter(blocked=user).values_list("blocker_id", flat=True)
    return set(a) | set(b)


class StartMatchingView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        user = request.user

        existing = (
            Conversation.objects.filter(
                participants__user=user, participants__is_active=True, is_active=True
            )
            .distinct()
            .first()
        )
        if existing:
            return Response({"matched": True, "conversation_id": existing.id})

        blocked_ids = _blocked_ids(user)
        candidate_id = queue.pop_candidate(exclude_ids=blocked_ids | {user.id})

        if candidate_id is None:
            queue.enqueue(user.id)
            return Response({"matched": False, "status": "waiting"})

        conversation = Conversation.objects.create()
        ConversationParticipant.objects.create(conversation=conversation, user_id=candidate_id)
        ConversationParticipant.objects.create(conversation=conversation, user=user)

        channel_layer = get_channel_layer()
        async_to_sync(channel_layer.group_send)(
            f"user_{candidate_id}",
            {
                "type": "matching.found",
                "conversation_id": conversation.id,
            },
        )

        return Response(
            {"matched": True, "conversation_id": conversation.id}, status=status.HTTP_201_CREATED
        )


class CancelMatchingView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        queue.dequeue(request.user.id)
        return Response({"detail": "Removed from matchmaking queue."})
