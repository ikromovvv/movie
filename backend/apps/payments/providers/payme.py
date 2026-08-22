"""Approximation of Payme's JSON-RPC-2.0 merchant webhook.

Real Payme integration: the merchant panel calls our webhook with Basic
auth (`Paycom:<merchant_key>`) and a JSON-RPC body like:

    {"method": "CheckPerformTransaction", "params": {...}, "id": 1}
    {"method": "CreateTransaction", "params": {"id": <payme_txn_id>, "amount": ..., "account": {"payment_id": ...}}, "id": 2}
    {"method": "PerformTransaction", "params": {"id": <payme_txn_id>}, "id": 3}
    {"method": "CancelTransaction", "params": {"id": <payme_txn_id>, "reason": ...}, "id": 4}

and expects a JSON-RPC response envelope back: `{"result": {...}}` or
`{"error": {"code": ..., "message": ...}}`.
"""

import base64
from typing import Any

from django.conf import settings

from apps.payments.models import Payment

from .base import PaymentInitResult, PaymentProvider, WebhookResult


class PaymeErrorCode:
    INVALID_AUTH = -32504
    TRANSACTION_NOT_FOUND = -31003
    AMOUNT_INVALID = -31001
    ACCOUNT_NOT_FOUND = -31050


class PaymeProvider(PaymentProvider):
    code = Payment.Provider.PAYME

    def init_payment(self, payment: Payment) -> PaymentInitResult:
        params = f"m={settings.PAYME_MERCHANT_ID or 'test'};ac.payment_id={payment.id};a={int(payment.amount * 100)}"
        encoded = base64.b64encode(params.encode()).decode()
        redirect_url = f"https://checkout.paycom.uz/{encoded}"
        return PaymentInitResult(
            provider=self.code,
            payment_id=payment.id,
            redirect_url=redirect_url,
            payload={"params": params},
        )

    def _check_auth(self, headers: dict) -> bool:
        auth = headers.get("Authorization", "") or headers.get("HTTP_AUTHORIZATION", "")
        if not auth.startswith("Basic "):
            return False
        try:
            decoded = base64.b64decode(auth.removeprefix("Basic ")).decode()
        except Exception:
            return False
        _, _, key = decoded.partition(":")
        return key == settings.PAYME_SECRET_KEY

    def verify_webhook(self, headers: dict, body: dict[str, Any]) -> WebhookResult:
        rpc_id = body.get("id")
        method = body.get("method")
        params = body.get("params", {})

        if not self._check_auth(headers):
            return WebhookResult(
                ok=False,
                error="auth failed",
                response_body={"error": {"code": PaymeErrorCode.INVALID_AUTH, "message": "Invalid authorization"}, "id": rpc_id},
                http_status=200,
            )

        payment_id = (params.get("account") or {}).get("payment_id") or params.get("payment_id")
        payme_txn_id = params.get("id")

        payment = None
        if payment_id is not None:
            payment = Payment.objects.filter(id=payment_id, provider=self.code).first()
        elif payme_txn_id is not None:
            payment = Payment.objects.filter(provider_transaction_id=str(payme_txn_id), provider=self.code).first()

        if payment is None:
            return WebhookResult(
                ok=False,
                error="not found",
                response_body={
                    "error": {"code": PaymeErrorCode.ACCOUNT_NOT_FOUND, "message": "Payment not found"},
                    "id": rpc_id,
                },
            )

        if method == "CheckPerformTransaction":
            return WebhookResult(
                ok=True,
                payment=payment,
                action="check",
                response_body={"result": {"allow": True}, "id": rpc_id},
            )

        if method == "CreateTransaction":
            return WebhookResult(
                ok=True,
                payment=payment,
                action="create",
                provider_transaction_id=str(payme_txn_id) if payme_txn_id else None,
                response_body={
                    "result": {
                        "create_time": int(payment.created_at.timestamp() * 1000),
                        "transaction": str(payment.id),
                        "state": 1,
                    },
                    "id": rpc_id,
                },
            )

        if method == "PerformTransaction":
            return WebhookResult(
                ok=True,
                payment=payment,
                action="paid",
                provider_transaction_id=str(payme_txn_id) if payme_txn_id else f"payme-{payment.id}",
                response_body={
                    "result": {
                        "transaction": str(payment.id),
                        "perform_time": int(payment.updated_at.timestamp() * 1000),
                        "state": 2,
                    },
                    "id": rpc_id,
                },
            )

        if method == "CancelTransaction":
            return WebhookResult(
                ok=True,
                payment=payment,
                action="cancelled",
                response_body={
                    "result": {"transaction": str(payment.id), "cancel_time": 0, "state": -1},
                    "id": rpc_id,
                },
            )

        return WebhookResult(
            ok=False,
            error="unknown method",
            response_body={"error": {"code": -32601, "message": "Method not found"}, "id": rpc_id},
        )
