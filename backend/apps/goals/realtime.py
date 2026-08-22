from asgiref.sync import async_to_sync
from channels.layers import get_channel_layer

from .models import Goal


def broadcast_goal_event(goal: Goal, payment) -> None:
    """Push a deposit/withdrawal update to the owner's own open goal page(s).
    Only ever called after `confirm_payment` actually applies a payment --
    see apps.payments.views."""
    goal.refresh_from_db(fields=["current_amount", "status"])
    layer = get_channel_layer()
    if layer is None:
        return
    async_to_sync(layer.group_send)(
        f"goal_{goal.id}",
        {
            "type": "goal_event",
            "data": {
                "type": "deposit_confirmed" if payment.type == "deposit" else "withdrawal_confirmed",
                "goal_id": goal.id,
                "current_amount": str(goal.current_amount),
                "progress": goal.progress,
                "status": goal.status,
                "payment": {
                    "id": payment.id,
                    "type": payment.type,
                    "amount": str(payment.amount),
                    "currency": payment.currency,
                    "provider": payment.provider,
                },
            },
        },
    )
