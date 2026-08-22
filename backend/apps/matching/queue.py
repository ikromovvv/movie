"""Redis-backed matchmaking queue.

The queue is a simple Redis LIST of waiting user ids (kept small/MVP-scale).
`try_match` pops the oldest *other* waiting user (skipping blocked pairs) and
pairs them with the requesting user. This keeps all pairing logic on the
REST request path, as specified: WebSocket (MatchingConsumer) is only used
to notify the user who was already waiting once a match is made.
"""
import redis
from django.conf import settings

_pool = redis.ConnectionPool.from_url(settings.REDIS_URL)


def _client():
    return redis.Redis(connection_pool=_pool, decode_responses=True)


def enqueue(user_id: int):
    client = _client()
    client.lrem(settings.MATCHMAKING_QUEUE_KEY, 0, str(user_id))
    client.rpush(settings.MATCHMAKING_QUEUE_KEY, str(user_id))


def dequeue(user_id: int):
    client = _client()
    client.lrem(settings.MATCHMAKING_QUEUE_KEY, 0, str(user_id))


def is_waiting(user_id: int) -> bool:
    client = _client()
    return str(user_id) in client.lrange(settings.MATCHMAKING_QUEUE_KEY, 0, -1)


def pop_candidate(exclude_ids):
    """Pop and return the first waiting user id not in exclude_ids, or None."""
    client = _client()
    exclude = {str(i) for i in exclude_ids}
    waiting = client.lrange(settings.MATCHMAKING_QUEUE_KEY, 0, -1)
    for uid in waiting:
        if uid not in exclude:
            client.lrem(settings.MATCHMAKING_QUEUE_KEY, 0, uid)
            return int(uid)
    return None
