from django.contrib.auth.models import AbstractUser
from django.db import models


class User(AbstractUser):
    avatar = models.URLField(blank=True, default="")
    bio = models.CharField(max_length=280, blank=True, default="")
    display_name = models.CharField(max_length=64, blank=True, default="")
    is_anonymous_user = models.BooleanField(default=False)
    is_online = models.BooleanField(default=False, db_index=True)
    last_seen = models.DateTimeField(null=True, blank=True, db_index=True)
    age = models.PositiveSmallIntegerField(null=True, blank=True)
    country = models.CharField(max_length=64, blank=True, default="")

    # Privacy settings (Settings page)
    allow_anonymous_chats = models.BooleanField(default=True)
    show_online_status = models.BooleanField(default=True)
    allow_messages_from_strangers = models.BooleanField(default=True)

    def __str__(self):
        return self.username
