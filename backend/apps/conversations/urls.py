from django.urls import path

from . import views

urlpatterns = [
    path("conversations/", views.ConversationListView.as_view(), name="conversation_list"),
    path("conversations/<int:pk>/", views.ConversationDetailView.as_view(), name="conversation_detail"),
    path(
        "conversations/<int:conversation_id>/messages/",
        views.MessageListCreateView.as_view(),
        name="message_list",
    ),
    path("messages/<int:message_id>/", views.DeleteMessageView.as_view(), name="message_delete"),
]
