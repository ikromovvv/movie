import { useEffect, useRef, useState } from "react";

import { getStoredTokens } from "../store/authStore";

export interface GoalSocketEvent {
  type: "deposit_confirmed" | "withdrawal_confirmed";
  goal_id: number;
  current_amount: string;
  progress: number;
  status: string;
  payment: { id: number; type: string; amount: string; currency: string; provider: string };
}

/** A goal is private to its owner, so the socket carries the JWT access
 * token as a `?token=` query param (a browser WebSocket can't set an
 * Authorization header) -- see config/ws_auth.py on the backend. */
export function useGoalSocket(goalId: number | undefined, onEvent: (event: GoalSocketEvent) => void) {
  const [connected, setConnected] = useState(false);
  const handlerRef = useRef(onEvent);
  handlerRef.current = onEvent;

  useEffect(() => {
    if (!goalId) return;
    const { access } = getStoredTokens();
    if (!access) return;
    const base = import.meta.env.VITE_WS_URL || "ws://localhost:8000/ws";
    const socket = new WebSocket(`${base}/goal/${goalId}/?token=${encodeURIComponent(access)}`);

    socket.onopen = () => setConnected(true);
    socket.onclose = () => setConnected(false);
    socket.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data) as GoalSocketEvent;
        if (data.type === "deposit_confirmed" || data.type === "withdrawal_confirmed") handlerRef.current(data);
      } catch {
        // ignore malformed frames
      }
    };

    return () => socket.close();
  }, [goalId]);

  return { connected };
}
