from django.urls import path

from .views import (
    BankCardWebhookView,
    ClickWebhookView,
    PaymeWebhookView,
    PaymentDetailView,
    SimulateProviderCallbackView,
    UzumWebhookView,
)

urlpatterns = [
    path("<int:pk>/", PaymentDetailView.as_view(), name="payment-detail"),
    path("<int:pk>/simulate/", SimulateProviderCallbackView.as_view(), name="payment-simulate"),
    path("webhook/click/", ClickWebhookView.as_view(), name="payments-webhook-click"),
    path("webhook/payme/", PaymeWebhookView.as_view(), name="payments-webhook-payme"),
    path("webhook/uzum/", UzumWebhookView.as_view(), name="payments-webhook-uzum"),
    path("webhook/bank_card/", BankCardWebhookView.as_view(), name="payments-webhook-bank-card"),
]
