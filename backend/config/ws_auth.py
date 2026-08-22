"""Channels has no built-in JWT auth -- `AuthMiddlewareStack` only
recognizes the Django session cookie. This SPA authenticates with JWT
bearer tokens instead, and a browser `WebSocket` can't set an
`Authorization` header, so the client passes the access token as a
`?token=` query param on the socket URL and this middleware validates it
the same way DRF's `JWTAuthentication` would, populating `scope["user"]`
so `apps.goals.consumers.GoalConsumer` can reject anyone but the goal's
owner."""

from urllib.parse import parse_qs

from channels.db import database_sync_to_async
from channels.middleware import BaseMiddleware
from django.contrib.auth.models import AnonymousUser
from rest_framework_simplejwt.exceptions import InvalidToken, TokenError
from rest_framework_simplejwt.tokens import AccessToken


@database_sync_to_async
def _get_user_from_token(token: str):
    from django.contrib.auth import get_user_model

    User = get_user_model()
    try:
        validated = AccessToken(token)
        return User.objects.get(pk=validated["user_id"])
    except (InvalidToken, TokenError, User.DoesNotExist, KeyError):
        return AnonymousUser()


class JWTAuthMiddleware(BaseMiddleware):
    async def __call__(self, scope, receive, send):
        query_string = scope.get("query_string", b"").decode()
        token = parse_qs(query_string).get("token", [None])[0]
        scope["user"] = await _get_user_from_token(token) if token else AnonymousUser()
        return await super().__call__(scope, receive, send)
