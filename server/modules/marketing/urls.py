from django.conf import settings
from django.urls import path

from . import google_views, views

urlpatterns = [
    path("conversations", views.conversations),
    path("conversations/<uuid:conversation_id>", views.conversation),
    path("conversations/<uuid:conversation_id>/messages", views.messages),
    path("conversations/<uuid:conversation_id>/read", views.mark_read),
    path("google/oauth/start", google_views.oauth_start),
    path("google/oauth/callback", google_views.oauth_callback),
    path("google/status", google_views.google_status),
    path("google/ads-accounts", google_views.google_ads_accounts),
    path("google/config", google_views.google_config),
    path("google/analytics", google_views.google_analytics),
    path("google/reviews/reply", google_views.google_reply_review),
    path("google/profile", google_views.google_profile),
    path("google/photos", google_views.google_photos),
    path("google/health", google_views.google_health),
    path("google/disconnect", google_views.google_disconnect),
    path("review-requests", views.ask_review),
    path("summary", views.summary),
    *views.r.urls,
]
if settings.DEV_AUTH:
    urlpatterns.append(path("dev/inbound", views.dev_inbound))
