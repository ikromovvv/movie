import secrets

from django.utils.text import slugify


def generate_unique_slug(model_cls, title: str) -> str:
    """Slugify the title; on collision (or empty slug) append a random suffix,
    e.g. `pc-uchun-pul` -> `pc-uchun-pul-7f4a91`. Falls back to a pure random
    slug (e.g. `7f4a91`) when the title has no sluggable characters at all.
    """
    base = slugify(title)[:60].strip("-")
    if not base:
        base = secrets.token_hex(3)

    slug = base
    while model_cls.objects.filter(slug=slug).exists():
        slug = f"{base}-{secrets.token_hex(3)}"
    return slug
