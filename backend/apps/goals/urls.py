from django.urls import path

from .views import (
    DashboardAnalyticsView,
    DashboardGoalsView,
    DashboardOverviewView,
    DashboardPaymentsView,
    DepositView,
    GoalDetailView,
    GoalListCreateView,
    WithdrawView,
)

urlpatterns = [
    path("dashboard/", DashboardOverviewView.as_view(), name="dashboard-overview"),
    path("dashboard/goals/", DashboardGoalsView.as_view(), name="dashboard-goals"),
    path("dashboard/analytics/", DashboardAnalyticsView.as_view(), name="dashboard-analytics"),
    path("dashboard/payments/", DashboardPaymentsView.as_view(), name="dashboard-payments"),
    path("goals/", GoalListCreateView.as_view(), name="goal-list"),
    path("goals/<str:slug_or_id>/", GoalDetailView.as_view(), name="goal-detail"),
    path("goals/<int:goal_id>/deposit/", DepositView.as_view(), name="goal-deposit"),
    path("goals/<int:goal_id>/withdraw/", WithdrawView.as_view(), name="goal-withdraw"),
]
