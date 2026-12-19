from django.urls import path

from . import views

urlpatterns = [
    path("settings", views.settings_view),
    path("reports/<str:name>", views.report),
    *views.r.urls,
]
