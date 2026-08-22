# Online Kapilka

A crowdfunding / fundraising platform ("kapilka" — Uzbek for a collection
jar). Users create fundraising campaigns, get a unique shareable link, and
other people contribute money via Click, Payme, Uzum, or a bank card, with
real-time progress updates.

Stack: **Django + DRF + Channels + Celery** (backend) and **Vite + React +
TypeScript + Tailwind** (frontend), Postgres + Redis for storage/broker,
Daphne as the ASGI server, nginx as a thin reverse proxy.

## Quick start

```bash
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
docker compose up --build
```

- Frontend (via nginx): http://localhost:8080
- Frontend dev server directly: http://localhost:5173
- Backend API directly: http://localhost:8000/api/
- Django admin: http://localhost:8000/admin/

`entrypoint.sh` (LF line endings, enforced by `.gitattributes` — this bit us
on Windows before) runs `migrate` and `collectstatic` on backend container
boot before handing off to Daphne.

Create a superuser once the stack is up:

```bash
docker compose exec backend python manage.py createsuperuser
```

## Environment variables

**Backend** (`backend/.env`, see `backend/.env.example`):

| Var | Purpose |
|---|---|
| `SECRET_KEY` | Django secret key |
| `DEBUG` | `True`/`False` |
| `ALLOWED_HOSTS` | comma-separated |
| `DATABASE_URL` | optional single DSN; otherwise `POSTGRES_*` vars below are used |
| `POSTGRES_DB/USER/PASSWORD/HOST/PORT` | Postgres connection |
| `REDIS_HOST/PORT` / `REDIS_URL` | Redis (Channels layer + Celery broker/result backend) |
| `CORS_ALLOWED_ORIGINS` | comma-separated origins allowed to call the API |
| `FRONTEND_URL` | used to build payment redirect URLs and the `/c/<slug>` bot-shell redirect |
| `CLICK_MERCHANT_ID`, `CLICK_SERVICE_ID`, `CLICK_SECRET_KEY` | Click provider |
| `PAYME_MERCHANT_ID`, `PAYME_SECRET_KEY` | Payme provider |
| `UZUM_API_KEY` | Uzum provider (stubbed, unused for now) |

**Frontend** (`frontend/.env`, see `frontend/.env.example`):

| Var | Purpose |
|---|---|
| `VITE_API_URL` | e.g. `http://localhost:8000/api` |
| `VITE_WS_URL` | e.g. `ws://localhost:8000/ws` |

## Architecture

```
backend/
  config/            settings, urls, asgi (Channels), celery.py, routing.py
  apps/
    users/           custom AbstractUser (avatar, email-unique)
    campaigns/       Campaign, Comment models; list/detail/donate/comments/
                      dashboard/stats views; WebSocket consumer + realtime
                      broadcast helper; celery tasks (expiry, reminders);
                      the /c/<slug> server-rendered OG shell
    donations/       Donation model (campaign + optional user, amount/currency,
                      status)
    payments/        Payment model + the provider abstraction:
                        providers/base.py      PaymentProvider strategy interface
                        providers/click.py     Click-shaped MD5 signature webhook
                        providers/payme.py     Payme-shaped JSON-RPC webhook
                        providers/uzum.py      registered, NotImplementedError stub
                        providers/bank_card.py generic card provider stub
                        providers/registry.py  provider code -> instance
                      services.py: confirm_payment() -- the ONLY place that
                      marks a donation paid and applies it to
                      campaign.collected_amount, idempotently.
    notifications/   Notification model + celery email/donation tasks
    moderation/       CampaignReport model + admin moderation actions
frontend/
  src/
    components/{ui,campaign,payment,dashboard,layout}
    pages/{Home,Login,Register,CreateCampaign,Campaign,Dashboard,Payments,
           Settings,NotFound,Explore}.tsx
    hooks/           useCampaignSocket (WS), useDocumentMeta (client-side OG)
    services/        axios instance w/ refresh flow, campaigns/auth API calls
    store/           zustand: auth, toasts
    utils/           format.ts, qrcode.ts (self-contained QR encoder)
```

## Money handling — how correctness is actually enforced

All money fields are Django `DecimalField`s end to end (`Campaign.goal_amount`,
`collected_amount`, `Donation.amount`, `Payment.amount`) — never `float`.
Currency is stored per campaign/payment; no auto-conversion is performed.

**The single source of truth for "is this donation paid" is
`apps/payments/services.py::confirm_payment()`.** Nothing else — not the
donate endpoint, not any frontend call — ever sets `Donation.status = "paid"`
or touches `Campaign.collected_amount`:

- It's wrapped in `transaction.atomic()` and takes `select_for_update()` locks
  on the `Payment`, then the `Donation`, then updates `Campaign` with an
  `F()`-expression increment (`collected_amount = F('collected_amount') +
  donation.amount`) so concurrent webhooks serialize correctly instead of
  racing a read-modify-write.
- **Idempotency**: if `payment.status` is already `PAID` it returns `False`
  immediately — a duplicate webhook delivery (Click/Payme retry, or the same
  event delivered twice) is a no-op. `Payment.provider_transaction_id` also
  carries a DB-level `unique=True` constraint, so even a race between two
  concurrent requests trying to claim the same provider transaction id for
  two different `Payment` rows is caught by an `IntegrityError` and treated
  as a duplicate rather than double-crediting.
- Webhook views (`apps/payments/views.py::BaseWebhookView`) never touch
  campaign state directly — they verify the provider's signature/auth via
  the provider strategy, then call `confirm_payment()`. The `/donate/`
  endpoint (`apps/campaigns/views.py::DonateView`) only ever creates
  `Donation`/`Payment` rows with `status="pending"`; it never marks anything
  paid, and never trusts an `amount`/`campaign_id` from anywhere except the
  validated request body + URL param checked against the DB.
- Verified end-to-end: `backend/apps/payments/services.py` was exercised via
  the Django shell and the DRF test client during this build — a webhook
  delivered twice for the same `provider_transaction_id` credits
  `collected_amount` exactly once (see the shell transcripts in this
  session; not checked in as an automated test suite, see Simplifications).

## Payment provider abstraction

`apps/payments/providers/registry.py` maps a `provider` code (`click`,
`payme`, `uzum`, `bank_card`) to a `PaymentProvider` strategy instance.
Campaign/donation code (the `/donate/` view) never imports a concrete
provider — it calls `get_provider(code).init_payment(payment)`. Adding a
real gateway later means writing one new class implementing
`init_payment()` + `verify_webhook()` and registering it — no changes to
campaigns/donations.

- **Click** (`providers/click.py`): approximates Click's merchant redirect
  URL shape and its two-stage `Prepare`/`Complete` webhook, with the real
  MD5 `sign_string` formula (`click_trans_id + service_id + SECRET_KEY +
  merchant_trans_id + amount + action + sign_time`) verified server-side.
- **Payme** (`providers/payme.py`): approximates Payme's JSON-RPC 2.0
  webhook (`CheckPerformTransaction` / `CreateTransaction` /
  `PerformTransaction` / `CancelTransaction`) with HTTP Basic
  `Paycom:<key>` auth and the real JSON-RPC response envelope shape.
- **Uzum** (`providers/uzum.py`): registered in the strategy map but both
  methods raise `NotImplementedError` / return HTTP 501 — demonstrates the
  registry accommodating an unfinished provider without touching any other
  code.
- **Bank card** (`providers/bank_card.py`): a generic stub for a card
  processor.

None of these have real merchant credentials — see Simplifications below
for how the demo golden path gets a "paid" state without them.

## WebSocket realtime

`GET /ws/campaign/<id>/` (Channels `CampaignConsumer`, one group per
campaign). `apps/campaigns/realtime.py::broadcast_donation_created()` is
called only from `confirm_payment()`'s callers (webhook views, the
DEBUG-only simulate endpoint) after a donation actually transitions to
paid, and pushes `{"type": "donation_created", "campaign_id",
"collected_amount", "progress", "donors_count", "donation": {...}}` to
every open campaign page.

## SEO for shared campaign links

Chosen approach: **(b)** — the Django backend serves a lightweight
server-rendered HTML shell with real Open Graph tags at `GET /c/<slug>/`
(`apps/campaigns/public_views.py` + `templates/campaign_share.html`).
It inspects the request's `User-Agent`; known link-preview bots (Telegram,
Facebook, Twitter/X, Slack, WhatsApp, Discord, ...) get the server-rendered
OG shell so a shared link actually unfurls with the campaign's title,
description, and image. Real browsers get an immediate redirect to the SPA
route (`FRONTEND_URL/c/<slug>`), where `useDocumentMeta` re-applies the
same `document.title`/meta tags client-side for in-app navigation.
**Limitation**: this does not make the SPA generally crawlable by search
engines — only the specific bot user-agents in `public_views.py`'s regex
get server-rendered content; a full SSR/prerender solution was out of
scope for this MVP.

## Simplifications vs. the full 58-section spec

The spec is intentionally larger than one MVP build. Priorities were: golden
path correctness, money/idempotency correctness, and the payment
abstraction — over breadth. Cut/simplified:

- **No real payment gateway sandboxes.** Click/Payme/Uzum stubs are
  structurally faithful (signatures, JSON-RPC shapes) but nothing has real
  merchant credentials. The frontend demo flow calls a **DEBUG-only**
  endpoint (`POST /api/payments/:id/simulate/`, disabled when `DEBUG=False`)
  that stands in for "the gateway called our webhook" — but it still only
  transitions state through the same idempotent `confirm_payment()` a real
  webhook would use, and the UI polls the real `GET /api/payments/:id/`
  status rather than trusting a client-side timer or optimistic update.
- **JWT logout doesn't blacklist.** `SIMPLE_JWT.BLACKLIST_AFTER_ROTATION`
  is off and the token blacklist app isn't installed; `/api/auth/logout/`
  just returns 205 and the frontend drops its local tokens. A stolen
  refresh token before its natural ~14-day expiry isn't revoked server-side.
- **No automated test suite checked in.** Correctness (migrations, golden
  path, idempotency, `manage.py check`, `npm run build`) was verified
  interactively during this build (see transcripts) rather than via
  `pytest`/Jest suites, given the scope.
- **QR code is a small hand-rolled encoder** (`utils/qrcode.ts`, byte mode,
  error-correction level L only) so campaign pages never depend on a
  third-party QR image API. It renders structurally correct finder/timing/
  format patterns; it has not been exhaustively verified against every
  real-world scanner.
- **Sparkline chart is a dependency-free inline SVG**, not a charting
  library, per the spec's own steer away from heavy chart deps.
- **`django-filter` is in requirements but campaign search/category/sort
  filtering is implemented directly in the view** (simpler than wiring a
  `FilterSet` for the small set of query params actually needed).
- **Celery beat schedule is fixed in `config/celery.py`** (30-min expiry
  sweep, daily 09:00 deadline reminders, nightly stats) rather than
  admin-editable via `django-celery-beat`'s DB scheduler UI, even though
  that package is installed and used as the scheduler backend.
- **No image thumbnailing/CDN** — campaign/avatar images are served
  straight from Django `MEDIA_ROOT` in dev; production would want
  object storage + a CDN.
- **Category list is a small fixed enum**, not admin-editable taxonomy.
- **Moderation is admin-only**: block/unblock campaign, block/unblock user,
  refund payment, verify campaign, resolve/reject reports, delete comments
  are all Django admin actions (see `apps/*/admin.py`) rather than a
  separate staff-facing UI in the SPA.

## Verified locally during this build

- `python manage.py makemigrations` → clean, no manual edits needed.
- `python manage.py migrate` → ran clean against a real local Postgres 16.
- `python manage.py check` → 0 issues.
- Golden path exercised via the DRF test client against real Postgres:
  register → create campaign → list/detail by slug → donate → webhook
  (Click, signed) confirms → **duplicate webhook delivery does not
  double-credit** → `/api/stats/` reflects real aggregates.
- `npm install && npm run build` (`tsc -b && vite build`) → succeeds with
  zero TypeScript errors.
