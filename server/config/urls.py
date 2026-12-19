from django.urls import include, path

urlpatterns = [
    path("api/", include("core.urls")),
    path("api/crm/", include("modules.crm.urls")),
    path("api/marketing/", include("modules.marketing.urls")),
    path("api/tasks/", include("modules.tasks.urls")),
    path("api/support/", include("modules.support.urls")),
    path("api/accounting/", include("modules.accounting.urls")),
    path("api/inventory/", include("modules.inventory.urls")),
    path("api/sales/", include("modules.sales.urls")),
    path("api/subscriptions/", include("modules.subscriptions.urls")),
    path("api/booking/", include("modules.booking.urls")),
    path("api/service/", include("modules.service.urls")),
    path("api/sites/", include("modules.sites.urls")),
    path("api/hrms/", include("modules.hrms.urls")),
    path("api/events/", include("modules.events.urls")),
    path("api/marketplace/", include("modules.marketplace.urls")),
]
