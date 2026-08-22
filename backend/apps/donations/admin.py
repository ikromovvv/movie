from django.contrib import admin

from .models import Donation


@admin.register(Donation)
class DonationAdmin(admin.ModelAdmin):
    list_display = ("id", "campaign", "amount", "currency", "status", "donor_name", "is_anonymous", "created_at")
    list_filter = ("status", "currency", "is_anonymous")
    search_fields = ("donor_name", "campaign__title")
    readonly_fields = ("created_at",)
