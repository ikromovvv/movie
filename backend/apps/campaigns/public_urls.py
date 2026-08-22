from django.urls import path

from .public_views import campaign_share_view

urlpatterns = [
    path("<str:slug>/", campaign_share_view, name="campaign-share"),
]
