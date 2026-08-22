from django.contrib import admin

from .models import LinkedCard, Payment
from .services import fail_payment


@admin.action(description="Refund/reverse selected payments")
def refund_payments(modeladmin, request, queryset):
    for payment in queryset.filter(status=Payment.Status.PAID):
        fail_payment(payment.id, Payment.Status.REFUNDED)


@admin.register(Payment)
class PaymentAdmin(admin.ModelAdmin):
    list_display = (
        "id", "type", "provider", "amount", "currency", "status", "goal",
        "provider_transaction_id", "created_at", "paid_at",
    )
    list_filter = ("type", "provider", "status", "currency", "is_auto")
    search_fields = ("provider_transaction_id", "id", "goal__title", "goal__owner__username")
    actions = [refund_payments]


@admin.register(LinkedCard)
class LinkedCardAdmin(admin.ModelAdmin):
    list_display = ("id", "user", "brand", "last4", "is_default", "created_at")
    list_filter = ("brand", "is_default")
    search_fields = ("user__username", "last4")
