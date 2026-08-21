from django.urls import path

from . import views

urlpatterns = [
    path("matching/start/", views.StartMatchingView.as_view(), name="matching_start"),
    path("matching/cancel/", views.CancelMatchingView.as_view(), name="matching_cancel"),
]
