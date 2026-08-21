from channels.db import database_sync_to_async
from channels.generic.websocket import AsyncJsonWebsocketConsumer
from django.contrib.auth import get_user_model
from django.utils import timezone

User = get_user_model()

PRESENCE_GROUP = "presence_all"


class PresenceConsumer(AsyncJsonWebsocketConsumer):
    """Tracks online/offline status.

    Simplification: presence is disconnect-based (no heartbeat timeout loop).
    The frontend may still send periodic `ping` frames to keep the socket
    alive through proxies/load balancers, but is_online flips to False as
    soon as the socket disconnects rather than after a missed-heartbeat
    grace period.
    """

    async def connect(self):
        user = self.scope["user"]
        if not user or not user.is_authenticated:
            await self.close(code=4001)
            return
        self.user = user
        await self.channel_layer.group_add(PRESENCE_GROUP, self.channel_name)
        await self.accept()
        await self.set_online(True)
        await self.channel_layer.group_send(
            PRESENCE_GROUP, {"type": "presence.event", "event": "user_online", "user_id": user.id}
        )

    async def disconnect(self, close_code):
        if hasattr(self, "user"):
            await self.set_online(False)
            await self.channel_layer.group_send(
                PRESENCE_GROUP,
                {"type": "presence.event", "event": "user_offline", "user_id": self.user.id},
            )
            await self.channel_layer.group_discard(PRESENCE_GROUP, self.channel_name)

    async def receive_json(self, content, **kwargs):
        if content.get("type") == "ping":
            await self.send_json({"type": "pong"})

    @database_sync_to_async
    def set_online(self, is_online):
        User.objects.filter(id=self.user.id).update(
            is_online=is_online, last_seen=timezone.now()
        )

    async def presence_event(self, event):
        await self.send_json({"type": event["event"], "user_id": event["user_id"]})
