from django.contrib import admin

from .models import Campaign, Comment


@admin.action(description="Block selected campaigns")
def block_campaigns(modeladmin, request, queryset):
    queryset.update(status=Campaign.Status.BLOCKED)


@admin.action(description="Unblock selected campaigns (set active)")
def unblock_campaigns(modeladmin, request, queryset):
    queryset.update(status=Campaign.Status.ACTIVE)


@admin.action(description="Mark as verified")
def verify_campaigns(modeladmin, request, queryset):
    queryset.update(is_verified=True)


@admin.register(Campaign)
class CampaignAdmin(admin.ModelAdmin):
    list_display = ("title", "owner", "status", "category", "goal_amount", "collected_amount", "currency", "is_verified", "created_at")
    list_filter = ("status", "category", "currency", "is_verified")
    search_fields = ("title", "slug", "owner__username")
    actions = [block_campaigns, unblock_campaigns, verify_campaigns]
    readonly_fields = ("collected_amount", "created_at", "updated_at")


@admin.register(Comment)
class CommentAdmin(admin.ModelAdmin):
    list_display = ("campaign", "user", "text", "created_at")
    search_fields = ("text", "user__username", "campaign__title")
