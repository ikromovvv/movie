"""GET /c/<slug>/ -- a lightweight server-rendered shell with real Open
Graph tags, per README's SEO section (option b): link-preview bots (Telegram,
Facebook, Twitter/X, Slack, WhatsApp, ...) get server-rendered OG meta so a
shared campaign link unfurls correctly; real browsers get redirected to the
SPA route, which then injects the same tags client-side (see
frontend/src/hooks/useDocumentMeta.ts) for in-app navigation/back-forward.
This does NOT make the SPA itself crawlable by generic search engines --
that would need full SSR, out of scope for this MVP.
"""

import re

from django.conf import settings
from django.http import HttpResponseRedirect
from django.shortcuts import get_object_or_404, render

from .models import Campaign

BOT_USER_AGENTS = re.compile(
    r"(telegrambot|facebookexternalhit|twitterbot|slackbot|whatsapp|vkshare|linkedinbot|discordbot|embedly|"
    r"pinterest|redditbot|skypeuripreview)",
    re.IGNORECASE,
)


def campaign_share_view(request, slug: str):
    campaign = get_object_or_404(Campaign, slug=slug)
    user_agent = request.META.get("HTTP_USER_AGENT", "")

    if not BOT_USER_AGENTS.search(user_agent):
        return HttpResponseRedirect(f"{settings.FRONTEND_URL}/c/{slug}")

    description = (campaign.description or "")[:200]
    image_url = campaign.image.url if campaign.image else ""
    if image_url and not image_url.startswith("http"):
        image_url = request.build_absolute_uri(image_url)

    return render(
        request,
        "campaign_share.html",
        {
            "campaign": campaign,
            "description": description,
            "image_url": image_url,
            "page_url": request.build_absolute_uri(),
            "app_url": f"{settings.FRONTEND_URL}/c/{slug}",
        },
    )
