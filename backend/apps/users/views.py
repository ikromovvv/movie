from django.contrib.auth import get_user_model
from django.utils import timezone
from rest_framework import generics, permissions, status
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.tokens import RefreshToken

from apps.moderation.models import Block, Report

from .serializers import (
    RegisterSerializer,
    UserMeSerializer,
    UserPublicSerializer,
    create_anonymous_user,
)

User = get_user_model()


def tokens_for_user(user):
    refresh = RefreshToken.for_user(user)
    return {"access": str(refresh.access_token), "refresh": str(refresh)}


class RegisterView(generics.CreateAPIView):
    serializer_class = RegisterSerializer
    permission_classes = [permissions.AllowAny]

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.save()
        user.is_online = True
        user.last_seen = timezone.now()
        user.save(update_fields=["is_online", "last_seen"])
        data = tokens_for_user(user)
        data["user"] = UserMeSerializer(user).data
        return Response(data, status=status.HTTP_201_CREATED)


class LoginView(APIView):
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        username = request.data.get("username", "")
        password = request.data.get("password", "")
        try:
            user = User.objects.get(username__iexact=username)
        except User.DoesNotExist:
            return Response({"detail": "Invalid credentials."}, status=status.HTTP_401_UNAUTHORIZED)
        if not user.check_password(password):
            return Response({"detail": "Invalid credentials."}, status=status.HTTP_401_UNAUTHORIZED)
        user.is_online = True
        user.last_seen = timezone.now()
        user.save(update_fields=["is_online", "last_seen"])
        data = tokens_for_user(user)
        data["user"] = UserMeSerializer(user).data
        return Response(data)


class AnonymousLoginView(APIView):
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        user, _suffix = create_anonymous_user()
        user.is_online = True
        user.last_seen = timezone.now()
        user.save(update_fields=["is_online", "last_seen"])
        data = tokens_for_user(user)
        data["user"] = UserMeSerializer(user).data
        return Response(data, status=status.HTTP_201_CREATED)


class LogoutView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        refresh = request.data.get("refresh")
        try:
            if refresh:
                token = RefreshToken(refresh)
                token.blacklist()
        except Exception:
            pass
        request.user.is_online = False
        request.user.last_seen = timezone.now()
        request.user.save(update_fields=["is_online", "last_seen"])
        return Response(status=status.HTTP_205_RESET_CONTENT)


class MeView(generics.RetrieveUpdateAPIView):
    serializer_class = UserMeSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_object(self):
        return self.request.user

    def update(self, request, *args, **kwargs):
        if request.user.is_anonymous_user:
            return Response(
                {"detail": "Anonymous accounts cannot edit their profile."},
                status=status.HTTP_403_FORBIDDEN,
            )
        return super().update(request, *args, **kwargs)


class OnlineUsersView(generics.ListAPIView):
    serializer_class = UserPublicSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        blocked_ids = Block.objects.filter(blocker=self.request.user).values_list(
            "blocked_id", flat=True
        )
        return (
            User.objects.filter(is_online=True, show_online_status=True)
            .exclude(id=self.request.user.id)
            .exclude(id__in=blocked_ids)
            .order_by("-last_seen")[:100]
        )


class BlockUserView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, user_id):
        if int(user_id) == request.user.id:
            return Response({"detail": "You cannot block yourself."}, status=400)
        try:
            target = User.objects.get(id=user_id)
        except User.DoesNotExist:
            return Response({"detail": "User not found."}, status=404)
        Block.objects.get_or_create(blocker=request.user, blocked=target)
        return Response({"detail": "User blocked."}, status=201)


class ReportUserView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, user_id):
        try:
            target = User.objects.get(id=user_id)
        except User.DoesNotExist:
            return Response({"detail": "User not found."}, status=404)
        reason = request.data.get("reason", "other")
        description = request.data.get("description", "")
        conversation_id = request.data.get("conversation_id")
        Report.objects.create(
            reporter=request.user,
            reported_user=target,
            conversation_id=conversation_id if conversation_id else None,
            reason=reason,
            description=description,
        )
        return Response({"detail": "Report submitted."}, status=201)
