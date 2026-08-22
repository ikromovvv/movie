import { useEffect, useRef } from "react";
import { useWebSocket } from "./useWebSocket";
import { useUserStore } from "@/store/userStore";
import { useAuthStore } from "@/store/authStore";

/** Keeps a single presence socket alive for the app shell and updates the
 * online users store as user_online / user_offline events arrive. */
export function usePresence() {
  const isAuthenticated = !!useAuthStore((s) => s.accessToken);
  const markUserStatus = useUserStore((s) => s.markUserStatus);
  const pingInterval = useRef<ReturnType<typeof setInterval> | null>(null);

  const { send } = useWebSocket(
    "/presence/",
    (data) => {
      if (data.type === "user_online" || data.type === "user_offline") {
        markUserStatus(data.user_id, data.type === "user_online");
      }
    },
    isAuthenticated
  );

  useEffect(() => {
    if (!isAuthenticated) return;
    pingInterval.current = setInterval(() => send({ type: "ping" }), 25000);
    return () => {
      if (pingInterval.current) clearInterval(pingInterval.current);
    };
  }, [isAuthenticated, send]);
}
