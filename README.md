# Online Kapilka

A minimalist, real-time, anonymous 1-to-1 chat platform — Omegle-style random
matching with an original, premium, dark-first UI.

## Tech stack

- **Frontend:** Vite + React + TypeScript + Tailwind CSS + React Router +
  Zustand + Axios + native WebSocket + lucide-react + framer-motion.
- **Backend:** Django + Django REST Framework + Django Channels + Redis
  (channel layer & matchmaking queue) + PostgreSQL + JWT auth
  (`djangorestframework-simplejwt`), served over ASGI by **Daphne**.
- **Infra:** `docker-compose.yml` with `postgres`, `redis`, `backend`
  (Daphne), `frontend` (Vite dev server), and a thin `nginx` reverse proxy.

## Quick start

```bash
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
docker compose up --build
```

- Frontend (dev server): http://localhost:5173
- Backend API directly: http://localhost:8000/api
- Through the nginx reverse proxy (single origin): http://localhost:8080

The backend container runs `python manage.py migrate` automatically on
startup (see `backend/entrypoint.sh`), so the database schema is ready as
soon as Postgres is reachable — no manual migration step needed for a fresh
`docker compose up`.

To create a Django admin superuser:

```bash
docker compose exec backend python manage.py createsuperuser
```

## Environment variables

**`backend/.env`** (see `backend/.env.example`):

| Var | Purpose |
|---|---|
| `SECRET_KEY` | Django secret key |
| `DEBUG` | `True`/`False` |
| `ALLOWED_HOSTS` | comma-separated hosts |
| `DATABASE_URL` | Postgres DSN, e.g. `postgres://kapilka:kapilka@postgres:5432/kapilka` |
| `REDIS_URL` | Redis DSN, used for both the Channels layer and matchmaking queue |
| `CORS_ALLOWED_ORIGINS` | comma-separated origins allowed to call the API |

**`frontend/.env`** (see `frontend/.env.example`):

| Var | Purpose |
|---|---|
| `VITE_API_URL` | REST API base, e.g. `http://localhost:8000/api` |
| `VITE_WS_URL` | WebSocket base, e.g. `ws://localhost:8000/ws` |

## Architecture overview

```
frontend (Vite/React, :5173)  ──REST──▶  backend (Daphne/DRF, :8000)  ──▶  PostgreSQL
        │                                       │
        └──────────── WebSocket ────────────────┤
                                                  ▶  Redis (Channels layer + matchmaking queue)
```

- **Auth:** JWT via `djangorestframework-simplejwt`. The access token is
  kept in memory (Zustand store); the refresh token is kept in
  `localStorage` and silently exchanged for a new access token on 401s or
  app reload. `POST /api/auth/anonymous/` mints a disposable
  `Anonymous #NNNN` account (`is_anonymous_user=True`) with an unusable
  password, so anonymous users authenticate exactly like registered ones.
- **Matchmaking:** `POST /api/matching/start/` is where all pairing logic
  lives — it pops a waiting user id from a Redis list
  (`kapilka:matchmaking_queue`), skips blocked pairs, and either creates a
  `Conversation` + two `ConversationParticipant`s immediately (returning
  `{matched: true, conversation_id}`), or enqueues the caller and returns
  `{matched: false, status: "waiting"}`. The `MatchingConsumer` WebSocket
  (`/ws/matching/`) exists purely so the *waiting* side can be notified
  asynchronously the moment someone else's `start/` call pairs them —
  the REST endpoint does the actual pairing, the socket just delivers the
  `match_found` event.
- **Direct chat from Discover's online list:** starting a chat with a
  specific online user reuses the same `Conversation`/`ConversationParticipant`
  model via `POST /api/conversations/ {user_id}` rather than the queue —
  architecturally this is just "create-or-reuse a 2-person conversation
  outside of the anonymous queue," so it lives on the conversations
  endpoint instead of overloading `/matching/start/` with a target-user
  parameter.
- **Real-time chat:** `ChatConsumer` (`/ws/chat/<conversation_id>/`) verifies
  the connecting user is an active `ConversationParticipant` before
  accepting, then relays `message` / `typing_start` / `typing_stop` /
  `message_read` / `message_deleted` / `conversation_closed` events over a
  per-conversation Channels group. Messages are persisted to Postgres from
  inside the consumer (`database_sync_to_async`) and are also fanned out via
  the same group when sent through the REST endpoint, so REST and WS stay
  in sync.
- **Presence:** `PresenceConsumer` (`/ws/presence/`) flips `User.is_online`
  and `last_seen` on connect/disconnect and broadcasts `user_online` /
  `user_offline` to a global presence group.
- **Rate limiting:** a Redis sorted-set sliding window
  (`apps/conversations/rate_limit.py`) caps chat messages at 10 per 10
  seconds per user, enforced identically in both the REST message endpoint
  (429 response) and the WS consumer (inline `error` frame).
- **Security:** every "who is this" decision uses `request.user` /
  `scope["user"]` (from the validated JWT) — the frontend never gets to
  assert an identity via a body/query param. Conversation membership is
  checked via `ConversationParticipant.is_active` before any message
  read/send or WS `accept()`.

## Directory layout

```
/frontend   Vite + React + TS app (see src/{components,pages,hooks,services,store,types,utils,router})
/backend    Django project (config/ + apps/{users,conversations,matching,moderation})
/nginx      Thin reverse-proxy config used by the "nginx" compose service
docker-compose.yml
```

## Simplifications made vs. the full spec (and why)

The full spec is very large; this MVP focuses on the golden path end-to-end
(register/login/anonymous → Discover → matching → `/chat/:id` → real-time
messaging with typing + presence → leave → back to Discover) and keeps
everything else honest and documented rather than half-stubbed:

- **Presence is disconnect-based, not heartbeat-timeout-based.** The
  frontend pings every 25s to keep the socket alive through proxies, but
  `is_online` flips to `False` as soon as the socket actually disconnects
  rather than after a missed-heartbeat grace window. This was explicitly
  called out as an acceptable simplification in the spec.
- **Messages/Report/Block models live in `apps/conversations` and
  `apps/moderation`** as suggested by the spec's own "reasonable
  simplification" note (messages inside conversations instead of a
  separate app).
- **Pagination** uses DRF's `LimitOffsetPagination` (`?limit=&offset=`)
  rather than a custom cursor scheme — messages are returned oldest-first
  (ascending `created_at`), which is what the frontend needs to render a
  scrolling transcript top-to-bottom.
- **Emoji support** is "type any emoji you like" — no dedicated emoji
  picker component was built, per the spec's own "optional/nice-to-have,
  don't block on it" carve-out.
- **Settings → Privacy** toggles are wired to real `User` model fields and
  actually `PATCH /api/users/me/` (not local-only stubs), since it was low
  additional risk once the anonymous-write-block logic already existed.
  Notifications is left as a visible, disabled/decorative stub, since no
  notification delivery mechanism exists in this MVP.
- **No light/system theme toggle** — dark-only, as explicitly permitted.
- **No voice/video, file sharing, virtualized message lists, or full
  accessibility audit** — all explicitly out of scope per the spec.
- **`nginx` is included but optional in practice**: in dev, the frontend
  (`:5173`) and backend (`:8000`) are reachable directly and that's what
  the frontend's `.env` points at by default; `nginx` (`:8080`) is there as
  a working example of a single-origin reverse proxy (routing `/api/`,
  `/admin/`, and `/ws/` to the backend and everything else to the Vite dev
  server) for anyone who wants one, without being load-bearing for local
  development.
- **Dev-mode frontend in Docker** (`vite dev` server, not a production
  build) — simpler and faster for an MVP; a `npm run build` + static-serve
  stage would be the natural next step for a production image.

## Verification performed

- `python manage.py check` — no issues.
- `python manage.py makemigrations` — generates clean initial migrations for
  `users`, `conversations`, and `moderation` with no further changes
  detected on a second run.
- `python manage.py migrate` against a real PostgreSQL instance — applies
  cleanly.
- Manual end-to-end smoke test against a running Daphne instance + local
  Postgres/Redis: anonymous signup → `/api/users/me/` → `/api/users/online/`
  → `/api/matching/start/` pairing two users → `/ws/matching/` delivering
  `match_found` to the waiting side → `/ws/chat/<id>/` delivering
  `typing_start` and `message` events in real time between both sides.
- `npm run build` (`tsc -b && vite build`) — compiles with zero TypeScript
  errors and produces a production bundle.

(Docker Compose itself could not be exercised inside this sandbox — no
Docker daemon was available — so the above was verified by running Daphne,
a local PostgreSQL 16 server, and a local Redis server directly, which
exercises the exact same Django/Channels code paths the containers run.)
