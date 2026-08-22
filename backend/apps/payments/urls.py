from django.urls import path

from .views import (
    BankCardWebhookView,
    ClickWebhookView,
    LinkedCardDeleteView,
    LinkedCardListCreateView,
    PaymeWebhookView,
    PaymentDetailView,
    SimulateProviderCallbackView,
    UzumWebhookView,
)

urlpatterns = [
    path("<int:pk>/", PaymentDetailView.as_view(), name="payment-detail"),
    path("<int:pk>/simulate/", SimulateProviderCallbackView.as_view(), name="payment-simulate"),
    path("cards/", LinkedCardListCreateView.as_view(), name="linked-card-list"),
    path("cards/<int:pk>/", LinkedCardDeleteView.as_view(), name="linked-card-delete"),
    path("webhook/click/", ClickWebhookView.as_view(), name="payments-webhook-click"),
    path("webhook/payme/", PaymeWebhookView.as_view(), name="payments-webhook-payme"),
    path("webhook/uzum/", UzumWebhookView.as_view(), name="payments-webhook-uzum"),
    path("webhook/bank_card/", BankCardWebhookView.as_view(), name="payments-webhook-bank-card"),
]
