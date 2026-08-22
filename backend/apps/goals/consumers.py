import json

from channels.db import database_sync_to_async
from channels.generic.websocket import AsyncWebsocketConsumer

from .models import Goal


class GoalConsumer(AsyncWebsocketConsumer):
    """One group per goal: `goal_<id>`. Clients just listen -- all
    broadcasts originate server-side from `apps.goals.realtime` after a
    deposit/withdrawal is confirmed paid by a webhook. A goal is private to
    its owner, so the socket is rejected unless the connecting user is
    authenticated and actually owns this goal."""

    async def connect(self):
        self.goal_id = self.scope["url_route"]["kwargs"]["goal_id"]
        user = self.scope.get("user")

        if user is None or not user.is_authenticated or not await self._is_owner(user, self.goal_id):
            await self.close()
            return

        self.group_name = f"goal_{self.goal_id}"
        await self.channel_layer.group_add(self.group_name, self.channel_name)
        await self.accept()

    @database_sync_to_async
    def _is_owner(self, user, goal_id) -> bool:
        return Goal.objects.filter(pk=goal_id, owner=user).exists()

    async def disconnect(self, close_code):
        if hasattr(self, "group_name"):
            await self.channel_layer.group_discard(self.group_name, self.channel_name)

    async def receive(self, text_data=None, bytes_data=None):
        # This is a broadcast-only channel; ignore anything a client sends.
        pass

    async def goal_event(self, event):
        await self.send(text_data=json.dumps(event["data"]))
