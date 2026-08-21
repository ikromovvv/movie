from channels.db import database_sync_to_async
from channels.generic.websocket import AsyncJsonWebsocketConsumer
from django.utils import timezone

from .models import Conversation, ConversationParticipant, Message
from .rate_limit import is_rate_limited
from .serializers import MessageSerializer


class ChatConsumer(AsyncJsonWebsocketConsumer):
    async def connect(self):
        self.conversation_id = self.scope["url_route"]["kwargs"]["conversation_id"]
        self.group_name = f"chat_{self.conversation_id}"
        user = self.scope["user"]

        if not user or not user.is_authenticated:
            await self.close(code=4001)
            return

        is_participant = await self.is_active_participant(user.id)
        if not is_participant:
            await self.close(code=4003)
            return

        self.user = user
        await self.channel_layer.group_add(self.group_name, self.channel_name)
        await self.accept()

    async def disconnect(self, close_code):
        if hasattr(self, "group_name"):
            await self.channel_layer.group_discard(self.group_name, self.channel_name)

    async def receive_json(self, content, **kwargs):
        event_type = content.get("type")

        if event_type == "message":
            await self.handle_message(content)
        elif event_type == "typing_start":
            await self.channel_layer.group_send(
                self.group_name,
                {"type": "typing.event", "event": "typing_start", "user_id": self.user.id},
            )
        elif event_type == "typing_stop":
            await self.channel_layer.group_send(
                self.group_name,
                {"type": "typing.event", "event": "typing_stop", "user_id": self.user.id},
            )
        elif event_type == "message_read":
            message_id = content.get("message_id")
            await self.mark_read(message_id)
            await self.channel_layer.group_send(
                self.group_name,
                {"type": "message.read", "message_id": message_id, "user_id": self.user.id},
            )

    async def handle_message(self, content):
        text = (content.get("content") or "").strip()
        if not text:
            return
        if len(text) > 2000:
            await self.send_json({"type": "error", "detail": "Message too long."})
            return

        limited = await database_sync_to_async(is_rate_limited)(self.user.id)
        if limited:
            await self.send_json(
                {"type": "error", "detail": "You're sending messages too fast. Please slow down."}
            )
            return

        message = await self.save_message(text)
        await self.channel_layer.group_send(
            self.group_name, {"type": "chat.message", "message": message}
        )

    @database_sync_to_async
    def is_active_participant(self, user_id):
        return ConversationParticipant.objects.filter(
            conversation_id=self.conversation_id, user_id=user_id, is_active=True
        ).exists()

    @database_sync_to_async
    def save_message(self, text):
        conversation = Conversation.objects.get(id=self.conversation_id)
        message = Message.objects.create(conversation=conversation, sender=self.user, content=text)
        conversation.updated_at = timezone.now()
        conversation.save(update_fields=["updated_at"])
        return MessageSerializer(message).data

    @database_sync_to_async
    def mark_read(self, message_id):
        Message.objects.filter(id=message_id, conversation_id=self.conversation_id).exclude(
            sender=self.user
        ).update(is_read=True)

    # ---- group event handlers (broadcast to this socket) ----

    async def chat_message(self, event):
        await self.send_json({"type": "message", "message": event["message"]})

    async def typing_event(self, event):
        if event["user_id"] == self.user.id:
            return
        await self.send_json({"type": event["event"], "user_id": event["user_id"]})

    async def message_read(self, event):
        await self.send_json(
            {"type": "message_read", "message_id": event["message_id"], "user_id": event["user_id"]}
        )

    async def message_deleted(self, event):
        await self.send_json({"type": "message_deleted", "message_id": event["message_id"]})

    async def conversation_closed(self, event):
        await self.send_json(
            {"type": "conversation_closed", "left_user_id": event["left_user_id"]}
        )
