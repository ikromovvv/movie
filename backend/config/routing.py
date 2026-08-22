from django.urls import re_path

from apps.conversations.consumers import ChatConsumer
from apps.matching.consumers import MatchingConsumer
from apps.users.consumers import PresenceConsumer

websocket_urlpatterns = [
    re_path(r"^ws/chat/(?P<conversation_id>\d+)/$", ChatConsumer.as_asgi()),
    re_path(r"^ws/presence/$", PresenceConsumer.as_asgi()),
    re_path(r"^ws/matching/$", MatchingConsumer.as_asgi()),
]
