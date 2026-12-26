from django.conf import settings
from django.urls import path

from . import dashboard, endpoints, views

urlpatterns = [
    path("health", views.health),
    path("jobs/tick", views.tick),
    path("me", views.me),
    path("tenants", endpoints.signup),
    path("tenant", endpoints.tenant),
    path("tenant/close", endpoints.tenant_close),
    path("results/summary", views.results_summary),
    path("results/daily", views.results_daily),
    path("results", views.results_recent),
    path("activity", views.activity),
    path("dashboard", dashboard.dashboard),
    *endpoints.urlpatterns,
]
if settings.DEV_AUTH:
    urlpatterns.append(path("dev/token", views.dev_token))
