from django.urls import path
from rest_framework_simplejwt.views import TokenRefreshView

from . import views

urlpatterns = [
    path("auth/register/", views.RegisterView.as_view(), name="register"),
    path("auth/login/", views.LoginView.as_view(), name="login"),
    path("auth/refresh/", TokenRefreshView.as_view(), name="token_refresh"),
    path("auth/logout/", views.LogoutView.as_view(), name="logout"),
    path("auth/anonymous/", views.AnonymousLoginView.as_view(), name="anonymous_login"),
    path("users/me/", views.MeView.as_view(), name="me"),
    path("users/online/", views.OnlineUsersView.as_view(), name="users_online"),
    path("users/<int:user_id>/block/", views.BlockUserView.as_view(), name="block_user"),
    path("users/<int:user_id>/report/", views.ReportUserView.as_view(), name="report_user"),
]
