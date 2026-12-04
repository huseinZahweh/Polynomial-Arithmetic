"""HTTP security hardening for the Finite Field Lab: response headers, CORS policy and client identity.

* :func:`add_security_headers` sets the browser security headers on every response
  (Content-Security-Policy, nosniff, frame denial, referrer and permissions policies, HSTS on HTTPS).
* :func:`cors_settings` limits cross-origin browser access to the deployed site and localhost.
  Set ``CORS_ALLOW_ORIGINS`` (comma-separated) to allow other origins.
* :func:`client_ip` identifies a visitor for rate limiting. On Render the app sits behind
  Cloudflare, which sets ``CF-Connecting-IP`` itself, so a visitor cannot spoof it the way
  they can prepend values to ``X-Forwarded-For``.
"""
from __future__ import annotations

import os
from typing import Any

from fastapi import Request
from starlette.types import ASGIApp, Message, Receive, Scope, Send

DEPLOYED_ORIGIN = "https://finite-field-lab.onrender.com"
LOCALHOST_ORIGIN_REGEX = r"^http://(localhost|127\.0\.0\.1)(:\d{1,5})?$"

# The workbench loads only its own scripts, styles, fonts and images; it talks only to its own API.
# 'unsafe-inline' for styles is needed for the style attributes the lab sets on SVG and bit cells;
# scripts stay strict (no inline scripts, no eval).
CONTENT_SECURITY_POLICY = "; ".join([
    "default-src 'self'",
    "script-src 'self'",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self' data:",
    "connect-src 'self'",
    "media-src 'self' blob:",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
])

# FastAPI's interactive docs load Swagger UI / ReDoc from a CDN with inline scripts.
_DOCS_PATHS = ("/docs", "/redoc", "/openapi.json")

SECURITY_HEADERS: dict[str, str] = {
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "Referrer-Policy": "strict-origin-when-cross-origin",
    "Permissions-Policy": "camera=(), microphone=(), geolocation=(), payment=(), usb=()",
    "Cross-Origin-Opener-Policy": "same-origin",
}
HSTS = "max-age=31536000; includeSubDomains"


class SecurityHeadersMiddleware:
    """Pure ASGI middleware that adds :data:`SECURITY_HEADERS` (and CSP / HSTS) to HTTP responses."""

    def __init__(self, app: ASGIApp) -> None:
        self.app = app

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return
        path: str = scope.get("path", "")
        request_headers = {k.decode("latin-1").lower(): v.decode("latin-1") for k, v in scope.get("headers", [])}
        https = scope.get("scheme") == "https" or request_headers.get("x-forwarded-proto", "").lower() == "https"

        async def send_with_headers(message: Message) -> None:
            if message["type"] == "http.response.start":
                headers = list(message.get("headers", []))
                present = {k.decode("latin-1").lower() for k, _ in headers}
                extra = dict(SECURITY_HEADERS)
                if not path.startswith(_DOCS_PATHS):
                    extra["Content-Security-Policy"] = CONTENT_SECURITY_POLICY
                if https:
                    extra["Strict-Transport-Security"] = HSTS
                for name, value in extra.items():
                    if name.lower() not in present:
                        headers.append((name.encode("latin-1"), value.encode("latin-1")))
                message["headers"] = headers
            await send(message)

        await self.app(scope, receive, send_with_headers)


def cors_settings() -> dict[str, Any]:
    """Keyword arguments for :class:`fastapi.middleware.cors.CORSMiddleware`."""
    extra = [o.strip().rstrip("/") for o in os.environ.get("CORS_ALLOW_ORIGINS", "").split(",") if o.strip()]
    return {
        "allow_origins": [DEPLOYED_ORIGIN, *extra],
        "allow_origin_regex": LOCALHOST_ORIGIN_REGEX,
        "allow_credentials": False,
        "allow_methods": ["GET", "POST"],
        "allow_headers": ["Content-Type"],
        "max_age": 600,
    }


def client_ip(request: Request) -> str:
    """Best visitor address for rate limiting.

    Order: ``CF-Connecting-IP`` (set by Cloudflare in front of Render, not spoofable through it),
    then the first ``X-Forwarded-For`` entry (local proxies), then the socket peer.
    """
    for header in ("cf-connecting-ip", "true-client-ip"):
        value = request.headers.get(header, "").strip()
        if value:
            return value[:64]
    forwarded = request.headers.get("x-forwarded-for", "").split(",")[0].strip()
    if forwarded:
        return forwarded[:64]
    return request.client.host if request.client else "anonymous"
