from asgiref.sync import async_to_sync
from channels.layers import get_channel_layer

from .models import Campaign


def broadcast_donation_created(campaign: Campaign, donation) -> None:
    campaign.refresh_from_db(fields=["collected_amount"])
    layer = get_channel_layer()
    if layer is None:
        return
    async_to_sync(layer.group_send)(
        f"campaign_{campaign.id}",
        {
            "type": "campaign_event",
            "data": {
                "type": "donation_created",
                "campaign_id": campaign.id,
                "collected_amount": str(campaign.collected_amount),
                "progress": campaign.progress,
                "donors_count": campaign.donors_count,
                "donation": {
                    "amount": str(donation.amount),
                    "currency": donation.currency,
                    "display_name": donation.display_name,
                    "message": donation.message,
                },
            },
        },
    )
