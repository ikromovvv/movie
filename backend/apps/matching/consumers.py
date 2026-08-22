from channels.generic.websocket import AsyncJsonWebsocketConsumer


class MatchingConsumer(AsyncJsonWebsocketConsumer):
    """Delivers `match_found` to a user who is currently waiting in the
    matchmaking queue. Pairing itself happens on the REST /matching/start/
    request path (see apps.matching.views.StartMatchingView) — this socket
    only notifies the waiting side asynchronously once someone else's
    /matching/start/ call pairs them up."""

    async def connect(self):
        user = self.scope["user"]
        if not user or not user.is_authenticated:
            await self.close(code=4001)
            return
        self.user = user
        self.group_name = f"user_{user.id}"
        await self.channel_layer.group_add(self.group_name, self.channel_name)
        await self.accept()

    async def disconnect(self, close_code):
        if hasattr(self, "group_name"):
            await self.channel_layer.group_discard(self.group_name, self.channel_name)

    async def matching_found(self, event):
        await self.send_json({"type": "match_found", "conversation_id": event["conversation_id"]})
