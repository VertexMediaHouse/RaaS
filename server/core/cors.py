"""CORS for one origin, the web app (FRONTEND_URL), with cookies. Every other origin gets no CORS headers."""

from django.conf import settings
from django.http import HttpResponse
from django.utils.cache import patch_vary_headers


class FrontendCors:
    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        ours = request.headers.get("Origin") == settings.FRONTEND_URL
        preflight = ours and request.method == "OPTIONS" and "Access-Control-Request-Method" in request.headers
        response = HttpResponse(status=204) if preflight else self.get_response(request)
        patch_vary_headers(response, ["Origin"])
        if ours:
            response["Access-Control-Allow-Origin"] = settings.FRONTEND_URL
            response["Access-Control-Allow-Credentials"] = "true"
        if preflight:
            response["Access-Control-Allow-Methods"] = "GET, POST, PUT, PATCH, DELETE"
            response["Access-Control-Allow-Headers"] = "Authorization, Content-Type, X-Tenant-ID"
            response["Access-Control-Max-Age"] = "600"
        return response
