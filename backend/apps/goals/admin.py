from django.contrib import admin

from .models import Goal


@admin.action(description="Cancel selected goals")
def cancel_goals(modeladmin, request, queryset):
    queryset.update(status=Goal.Status.CANCELLED)


@admin.register(Goal)
class GoalAdmin(admin.ModelAdmin):
    list_display = (
        "title", "owner", "status", "target_amount", "current_amount", "currency", "deadline", "created_at",
    )
    list_filter = ("status", "currency")
    search_fields = ("title", "slug", "owner__username")
    actions = [cancel_goals]
    readonly_fields = ("current_amount", "created_at", "updated_at", "auto_withdrawn_at")
