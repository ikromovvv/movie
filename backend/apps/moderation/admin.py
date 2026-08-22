from django.contrib import admin

from .models import CampaignReport


@admin.action(description="Mark selected reports resolved")
def resolve_reports(modeladmin, request, queryset):
    queryset.update(status=CampaignReport.Status.RESOLVED)


@admin.action(description="Reject selected reports")
def reject_reports(modeladmin, request, queryset):
    queryset.update(status=CampaignReport.Status.REJECTED)


@admin.register(CampaignReport)
class CampaignReportAdmin(admin.ModelAdmin):
    list_display = ("campaign", "reporter", "reason", "status", "created_at")
    list_filter = ("reason", "status")
    search_fields = ("campaign__title", "reporter__username")
    actions = [resolve_reports, reject_reports]
