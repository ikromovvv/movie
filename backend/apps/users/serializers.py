import random

from django.contrib.auth import get_user_model
from django.contrib.auth.password_validation import validate_password
from django.db import IntegrityError, transaction
from rest_framework import serializers

User = get_user_model()


class UserPublicSerializer(serializers.ModelSerializer):
    display_name = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = [
            "id",
            "username",
            "display_name",
            "avatar",
            "bio",
            "is_anonymous_user",
            "is_online",
            "last_seen",
            "age",
            "country",
        ]
        read_only_fields = fields

    def get_display_name(self, obj):
        return obj.display_name or obj.username


class UserMeSerializer(serializers.ModelSerializer):
    conversations_count = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = [
            "id",
            "username",
            "email",
            "display_name",
            "avatar",
            "bio",
            "is_anonymous_user",
            "is_online",
            "last_seen",
            "age",
            "country",
            "allow_anonymous_chats",
            "show_online_status",
            "allow_messages_from_strangers",
            "date_joined",
            "conversations_count",
        ]
        read_only_fields = [
            "id",
            "username",
            "is_anonymous_user",
            "is_online",
            "last_seen",
            "date_joined",
            "conversations_count",
        ]

    def get_conversations_count(self, obj):
        return obj.conversation_participations.count()

    def validate(self, attrs):
        user = self.instance
        if user is not None and user.is_anonymous_user:
            raise serializers.ValidationError(
                "Anonymous accounts cannot edit profile fields. Create an account first."
            )
        return attrs


class RegisterSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True, validators=[validate_password])
    confirm_password = serializers.CharField(write_only=True)
    email = serializers.EmailField(required=False, allow_blank=True)

    class Meta:
        model = User
        fields = ["username", "email", "password", "confirm_password"]

    def validate_username(self, value):
        if User.objects.filter(username__iexact=value).exists():
            raise serializers.ValidationError("Username already taken.")
        return value

    def validate(self, attrs):
        if attrs["password"] != attrs.pop("confirm_password"):
            raise serializers.ValidationError({"confirm_password": "Passwords do not match."})
        return attrs

    def create(self, validated_data):
        password = validated_data.pop("password")
        user = User(**validated_data)
        user.set_password(password)
        user.save()
        return user


def create_anonymous_user():
    for _ in range(20):
        suffix = random.randint(1000, 9999)
        username = f"anon_{suffix}_{random.randint(100000, 999999)}"
        try:
            with transaction.atomic():
                user = User.objects.create(
                    username=username,
                    is_anonymous_user=True,
                )
                user.set_unusable_password()
                user.display_name = f"Anonymous #{suffix}"
                user.save(update_fields=["password", "display_name"])
                return user, suffix
        except IntegrityError:
            continue
    raise RuntimeError("Could not allocate anonymous username")
