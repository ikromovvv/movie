import { useEffect, useRef, useState } from "react";

export interface DonationCreatedEvent {
  type: "donation_created";
  campaign_id: number;
  collected_amount: string;
  progress: number;
  donors_count: number;
  donation: { amount: string; currency: string; display_name: string; message: string };
}

export function useCampaignSocket(campaignId: number | undefined, onEvent: (event: DonationCreatedEvent) => void) {
  const [connected, setConnected] = useState(false);
  const handlerRef = useRef(onEvent);
  handlerRef.current = onEvent;

  useEffect(() => {
    if (!campaignId) return;
    const base = import.meta.env.VITE_WS_URL || "ws://localhost:8000/ws";
    const socket = new WebSocket(`${base}/campaign/${campaignId}/`);

    socket.onopen = () => setConnected(true);
    socket.onclose = () => setConnected(false);
    socket.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data) as DonationCreatedEvent;
        if (data.type === "donation_created") handlerRef.current(data);
      } catch {
        // ignore malformed frames
      }
    };

    return () => socket.close();
  }, [campaignId]);

  return { connected };
}
