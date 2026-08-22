from apps.campaigns.consumers import CampaignConsumer
from django.urls import re_path

websocket_urlpatterns = [
    re_path(r"^ws/campaign/(?P<campaign_id>[^/]+)/$", CampaignConsumer.as_asgi()),
]
