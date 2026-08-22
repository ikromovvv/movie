from django.contrib import admin

from .models import Payment
from .services import fail_payment


@admin.action(description="Refund selected payments")
def refund_payments(modeladmin, request, queryset):
    for payment in queryset.filter(status=Payment.Status.PAID):
        fail_payment(payment.id, Payment.Status.REFUNDED)


@admin.register(Payment)
class PaymentAdmin(admin.ModelAdmin):
    list_display = ("id", "provider", "amount", "currency", "status", "provider_transaction_id", "created_at", "paid_at")
    list_filter = ("provider", "status", "currency")
    search_fields = ("provider_transaction_id", "id", "donation__donor_name")
    actions = [refund_payments]
