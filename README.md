# Online Kapilka

A personal savings-goal platform ("kapilka" — Uzbek for a collection jar,
here used for your own jar). **This is not a crowdfunding/donation
platform** — there is no public campaign browsing, no strangers
contributing, no donor lists or comments. One user deposits their own
money into their own savings goal over time via Click, Payme, Uzum, or a
bank card, and can withdraw it back to their own linked card at any time
(with real-time progress updates on their own goal page).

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
| `FRONTEND_URL` | used to build payment redirect URLs |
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
  config/            settings, urls, asgi (Channels), celery.py, routing.py,
                      ws_auth.py (JWT auth middleware for WebSocket)
  apps/
    users/           custom AbstractUser (avatar, email-unique)
    goals/           Goal model (private to its owner); list/detail/deposit/
                      withdraw/dashboard views; WebSocket consumer + realtime
                      broadcast helper; celery task for deadline auto-withdrawal
    payments/        Payment model (deposit or withdrawal) + LinkedCard model,
                      plus the provider abstraction:
                        providers/base.py      PaymentProvider strategy interface
                        providers/click.py     Click-shaped MD5 signature webhook
                        providers/payme.py     Payme-shaped JSON-RPC webhook
                        providers/uzum.py      registered, NotImplementedError stub
                        providers/bank_card.py generic card provider stub
                        providers/registry.py  provider code -> instance
                      services.py: confirm_payment() -- the ONLY place that
                      marks a deposit/withdrawal paid and applies it to
                      goal.current_amount, idempotently (for both directions).
    notifications/   Notification model + celery email/deposit/withdrawal tasks
frontend/
  src/
    components/{ui,payment,dashboard,layout}
    pages/{Home,Login,Register,CreateGoal,GoalDetail,Dashboard,Payments,
           Settings,NotFound}.tsx
    hooks/           useGoalSocket (WS, JWT via ?token=), useDocumentMeta
    services/        axios instance w/ refresh flow, goals/auth API calls
    store/           zustand: auth, toasts
    utils/           format.ts
```

## Money handling — how correctness is actually enforced

All money fields are Django `DecimalField`s end to end (`Goal.target_amount`,
`current_amount`, `Payment.amount`) — never `float`. Currency is stored per
goal/payment; no auto-conversion is performed.

**The single source of truth for "is this deposit/withdrawal paid" is
`apps/payments/services.py::confirm_payment()`.** Nothing else — not the
deposit/withdraw endpoints, not any frontend call — ever sets
`Payment.status = "paid"` or touches `Goal.current_amount`:

- It's wrapped in `transaction.atomic()` and takes `select_for_update()`
  locks on the `Payment`, then the `Goal`, then updates the goal with an
  `F()`-expression increment or decrement (`current_amount = F('current_amount')
  + payment.amount` for a deposit, `- payment.amount` for a withdrawal) so
  concurrent webhooks serialize correctly instead of racing a
  read-modify-write. This applies to **both directions** — a withdrawal
  webhook/confirmation firing twice cannot debit the goal twice, exactly
  like a deposit webhook firing twice cannot credit it twice.
- **Idempotency**: if `payment.status` is already `PAID` it returns `False`
  immediately — a duplicate webhook delivery (Click/Payme retry, or the same
  event delivered twice) is a no-op. `Payment.provider_transaction_id` also
  carries a DB-level `unique=True` constraint, so even a race between two
  concurrent requests trying to claim the same provider transaction id for
  two different `Payment` rows is caught by an `IntegrityError` and treated
  as a duplicate rather than double-crediting/debiting.
- **Overdraft guard on withdrawals**: `apps.payments.services.available_balance()`
  subtracts the sum of any other still-`pending`/`processing` withdrawal on
  the same goal from `current_amount` before a new withdrawal request is
  accepted (`apps/goals/views.py::WithdrawView`, under a `select_for_update()`
  on the `Goal` row), so two concurrent withdrawal requests can't jointly
  overdraw a goal before either is confirmed.
- Webhook views (`apps/payments/views.py::BaseWebhookView`) never touch goal
  state directly — they verify the provider's signature/auth via the
  provider strategy, then call `confirm_payment()`. The `/deposit/` and
  `/withdraw/` endpoints (`apps/goals/views.py`) only ever create `Payment`
  rows with `status="pending"`; they never mark anything paid, and never
  trust an amount/goal id from anywhere except the validated request body +
  URL param checked against the DB (and ownership: only the goal's own
  owner may deposit into or withdraw from it).
- Verified end-to-end during this build (Django shell + DRF test client
  against a real Postgres 16): register → create goal → deposit → simulated
  webhook confirms → **duplicate confirmation does not double-credit** →
  add linked card → early withdrawal without a reason is rejected →
  withdrawal with a reason succeeds → **duplicate confirmation does not
  double-debit** → the deadline auto-withdrawal Celery task processes a
  past-deadline goal exactly once even when run twice in a row.

## Withdrawals

`POST /api/goals/:id/withdraw/` — body: `{ amount?, reason?, linked_card_id? }`.

- `amount` defaults to the goal's full available balance if omitted.
- `reason` is **required** for an early withdrawal (before the goal's
  deadline) and just recorded for the owner's own reference — there is no
  review/approval step, since it's the user's own money. It's optional
  once the deadline has passed.
- Goes through the exact same pending → processing → paid/failed state
  machine as a deposit, confirmed only by `confirm_payment()`.

**Automatic withdrawal at the deadline**: `apps/goals/tasks.py::auto_withdraw_due_goals`
is a Celery-beat periodic task (see `config/celery.py`, runs every 5
minutes) that scans `Goal`s where `deadline <= now()`, `status == "active"`,
and `auto_withdrawn_at` is still `NULL`. For each one it creates a
`Payment(type="withdrawal", is_auto=True)` for the full balance to the
owner's default (or first) linked card, stamps `auto_withdrawn_at`
immediately under a row lock so a concurrent/overlapping run can't process
the same goal twice, then confirms the payment through the same
`confirm_payment()` service a manual withdrawal or webhook would use. A
goal with no linked card yet is left for the next sweep once the owner adds
one. To run it manually: `docker compose exec celery-worker celery -A
config call apps.goals.tasks.auto_withdraw_due_goals`, or just wait for
`celery-beat` (already wired into `docker-compose.yml`) to fire it.

## Payment provider abstraction

`apps/payments/providers/registry.py` maps a `provider` code (`click`,
`payme`, `uzum`, `bank_card`) to a `PaymentProvider` strategy instance.
Goal/deposit code (the `/deposit/` and `/withdraw/` views) never imports a
concrete provider — it calls `get_provider(code).init_payment(payment)`.
Adding a real gateway later means writing one new class implementing
`init_payment()` + `verify_webhook()` and registering it — no changes to
`apps.goals`.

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
  processor, used both for manual withdrawals and the deadline
  auto-withdrawal task.

None of these have real merchant credentials — see Simplifications below
for how the demo golden path gets a "paid" state without them.

## Linked cards

`LinkedCard` (`apps/payments/models.py`) stores only a masked display value
(`brand` + `last4`) and an opaque `provider_token` placeholder — **never a
full card number or CVV**. `POST /api/payments/cards/` accepts only
`{brand, last4, is_default}`; it's a mock/stub add-card flow, not a real
PCI-compliant card capture, appropriate for this MVP. Deposits and
withdrawals reference a `LinkedCard` only for the withdrawal direction
(where the money actually needs a destination); deposit providers other
than `bank_card` don't need one.

## WebSocket realtime

`GET /ws/goal/<id>/?token=<jwt-access-token>` (Channels `GoalConsumer`, one
group per goal). A goal is private to its owner, so the connection is
authenticated via a small custom JWT middleware
(`config/ws_auth.py` — Channels' built-in `AuthMiddlewareStack` only
understands the Django session cookie, and a browser `WebSocket` can't set
an `Authorization` header, hence the `?token=` query param) and rejected
unless the connecting user actually owns the goal.
`apps/goals/realtime.py::broadcast_goal_event()` is called only from
`confirm_payment()`'s callers (webhook views, the DEBUG-only simulate
endpoint, the auto-withdrawal task) after a deposit or withdrawal actually
transitions to paid, and pushes `{"type": "deposit_confirmed" |
"withdrawal_confirmed", "goal_id", "current_amount", "progress", "status",
"payment": {...}}` to the owner's open goal page(s).

## Simplifications vs. the full spec

The spec is intentionally larger than one MVP build. Priorities were: golden
path correctness, money/idempotency correctness (in both directions), and
the payment abstraction — over breadth. Cut/simplified:

- **No real payment gateway sandboxes.** Click/Payme/Uzum stubs are
  structurally faithful (signatures, JSON-RPC shapes) but nothing has real
  merchant credentials. The frontend demo flow calls a **DEBUG-only**
  endpoint (`POST /api/payments/:id/simulate/`, disabled when `DEBUG=False`)
  that stands in for "the gateway called our webhook" — but it still only
  transitions state through the same idempotent `confirm_payment()` a real
  webhook would use, and the UI polls the real `GET /api/payments/:id/`
  status rather than trusting a client-side timer or optimistic update.
- **Card capture is a stub.** `LinkedCard` only ever stores `brand` +
  `last4`; there is no real tokenization vault behind `provider_token` in
  this MVP. Never send/store a full PAN or CVV.
- **JWT logout doesn't blacklist.** `SIMPLE_JWT.BLACKLIST_AFTER_ROTATION`
  is off and the token blacklist app isn't installed; `/api/auth/logout/`
  just returns 205 and the frontend drops its local tokens. A stolen
  refresh token before its natural ~14-day expiry isn't revoked server-side.
- **No automated test suite checked in.** Correctness (migrations, golden
  path, idempotency in both directions, `manage.py check`, `npm run build`)
  was verified interactively during this build (Django shell + DRF test
  client against real Postgres) rather than via `pytest`/Jest suites, given
  the scope.
- **Sparkline chart is a dependency-free inline SVG**, not a charting
  library, per the spec's own steer away from heavy chart deps.
- **No image thumbnailing/CDN** — goal/avatar images are served straight
  from Django `MEDIA_ROOT` in dev; production would want object storage +
  a CDN.
- **No fraud/misuse moderation.** Since goals are private to their owner
  (no public content, no cross-user contribution), the old
  campaign-report/moderation flow was dropped entirely rather than
  adapted — there is nothing public left to report.
- **Auto-withdrawal sweep interval is fixed at 5 minutes** in
  `config/celery.py`'s beat schedule rather than being configurable per
  goal; a goal can sit for up to ~5 minutes past its deadline before the
  sweep picks it up.

## Verified locally during this build

- `python manage.py makemigrations` → clean, no manual edits needed
  (fresh migrations for `goals`/`payments`/`notifications`; no data
  migration from the old campaign/donation schema, since this was
  pre-production).
- `python manage.py migrate` → ran clean against a real local Postgres 16.
- `python manage.py check` → 0 issues.
- Golden path exercised via the Django test client against real Postgres:
  register → create goal → deposit → simulated webhook confirms →
  **duplicate confirmation does not double-credit** → add a linked card →
  early withdrawal without a reason is rejected (400) → withdrawal with a
  reason succeeds → **duplicate confirmation does not double-debit** →
  `Goal.current_amount` reflects the net balance correctly.
- The deadline auto-withdrawal task (`apps.goals.tasks.auto_withdraw_due_goals`)
  was run directly against a goal with a past deadline: it withdrew the
  full balance to the linked card, marked the goal `withdrawn`, and running
  it again immediately afterward was a correct no-op.
- `npm install && npm run build` (`tsc -b && vite build`) → succeeds with
  zero TypeScript errors.
