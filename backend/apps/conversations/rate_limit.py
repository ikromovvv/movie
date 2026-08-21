"""Simple Redis-backed sliding-window rate limiter for chat messages."""
import time

import redis
from django.conf import settings

_pool = redis.ConnectionPool.from_url(settings.REDIS_URL)


def _client():
    return redis.Redis(connection_pool=_pool)


def is_rate_limited(user_id: int) -> bool:
    """Returns True if the user has exceeded MESSAGE_RATE_LIMIT_COUNT messages
    within MESSAGE_RATE_LIMIT_WINDOW seconds."""
    key = f"kapilka:msg_rate:{user_id}"
    now = time.time()
    window = settings.MESSAGE_RATE_LIMIT_WINDOW
    limit = settings.MESSAGE_RATE_LIMIT_COUNT
    client = _client()
    pipe = client.pipeline()
    pipe.zremrangebyscore(key, 0, now - window)
    pipe.zcard(key)
    _, count = pipe.execute()
    if count >= limit:
        return True
    pipe = client.pipeline()
    pipe.zadd(key, {str(now): now})
    pipe.expire(key, window)
    pipe.execute()
    return False
