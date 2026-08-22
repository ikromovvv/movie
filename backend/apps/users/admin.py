from django.contrib import admin
from django.contrib.auth.admin import UserAdmin as BaseUserAdmin

from .models import User


@admin.register(User)
class UserAdmin(BaseUserAdmin):
    list_display = ("id", "username", "is_anonymous_user", "is_online", "last_seen", "is_staff")
    fieldsets = BaseUserAdmin.fieldsets + (
        (
            "Online Kapilka",
            {
                "fields": (
                    "avatar",
                    "bio",
                    "display_name",
                    "is_anonymous_user",
                    "is_online",
                    "last_seen",
                    "age",
                    "country",
                    "allow_anonymous_chats",
                    "show_online_status",
                    "allow_messages_from_strangers",
                )
            },
        ),
    )
