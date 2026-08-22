from rest_framework import permissions


class IsOwner(permissions.BasePermission):
    """Goals are private to their owner -- there is no public/read-only
    access path for anyone else, unlike the old campaign model."""

    def has_object_permission(self, request, view, obj):
        owner = getattr(obj, "owner", None)
        return owner == request.user
