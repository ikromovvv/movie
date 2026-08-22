from django.urls import path

from .views import (
    CampaignCommentsView,
    CampaignDetailView,
    CampaignDonationsView,
    CampaignListCreateView,
    CampaignReportView,
    CommentDeleteView,
    DashboardAnalyticsView,
    DashboardCampaignsView,
    DashboardOverviewView,
    DashboardPaymentsView,
    DonateView,
    StatsView,
)

urlpatterns = [
    path("stats/", StatsView.as_view(), name="stats"),
    path("dashboard/", DashboardOverviewView.as_view(), name="dashboard-overview"),
    path("dashboard/campaigns/", DashboardCampaignsView.as_view(), name="dashboard-campaigns"),
    path("dashboard/analytics/", DashboardAnalyticsView.as_view(), name="dashboard-analytics"),
    path("dashboard/payments/", DashboardPaymentsView.as_view(), name="dashboard-payments"),
    path("campaigns/", CampaignListCreateView.as_view(), name="campaign-list"),
    path("campaigns/<str:slug_or_id>/", CampaignDetailView.as_view(), name="campaign-detail"),
    path("campaigns/<int:campaign_id>/donate/", DonateView.as_view(), name="campaign-donate"),
    path("campaigns/<int:campaign_id>/donations/", CampaignDonationsView.as_view(), name="campaign-donations"),
    path("campaigns/<int:campaign_id>/comments/", CampaignCommentsView.as_view(), name="campaign-comments"),
    path("campaigns/<int:campaign_id>/report/", CampaignReportView.as_view(), name="campaign-report"),
    path("comments/<int:pk>/", CommentDeleteView.as_view(), name="comment-delete"),
]
