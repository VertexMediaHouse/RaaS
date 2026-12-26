"""The Cloudflare Worker in front of the API (client/worker.js) forwards /api and /auth from the web app's domain. Render
then sees the Worker's address, not the visitor's, so the public rate limits (core.public) would count every visitor as
one. The Worker sends the visitor's IP in X-Client-IP together with PROXY_SECRET; only then is that IP used."""

import hmac

from django.conf import settings


def from_worker(request):
    secret = settings.PROXY_SECRET
    return bool(secret) and hmac.compare_digest(request.headers.get("X-Proxy-Secret", ""), secret)


class TrustedProxy:
    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        if from_worker(request) and request.headers.get("X-Client-IP"):
            request.META["REMOTE_ADDR"] = request.headers["X-Client-IP"]
        return self.get_response(request)
