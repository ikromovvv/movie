from django.contrib import admin
from django.contrib.auth.admin import UserAdmin as BaseUserAdmin

from .models import User


@admin.action(description="Block selected users")
def block_users(modeladmin, request, queryset):
    queryset.update(is_blocked=True, is_active=False)


@admin.action(description="Unblock selected users")
def unblock_users(modeladmin, request, queryset):
    queryset.update(is_blocked=False, is_active=True)


@admin.register(User)
class UserAdmin(BaseUserAdmin):
    list_display = ("username", "email", "first_name", "last_name", "is_blocked", "is_staff", "date_joined")
    list_filter = ("is_blocked", "is_staff", "is_active")
    actions = [block_users, unblock_users]
    fieldsets = BaseUserAdmin.fieldsets + (
        ("Kapilka", {"fields": ("avatar", "is_blocked")}),
    )
