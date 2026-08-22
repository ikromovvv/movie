from apps.goals.consumers import GoalConsumer
from django.urls import re_path

websocket_urlpatterns = [
    re_path(r"^ws/goal/(?P<goal_id>[^/]+)/$", GoalConsumer.as_asgi()),
]
