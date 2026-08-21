import { useCallback, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useWebSocket } from "./useWebSocket";
import * as matchingService from "@/services/matching";

type MatchingStatus = "idle" | "waiting" | "matched" | "error";

export function useMatching() {
  const [status, setStatus] = useState<MatchingStatus>("idle");
  const [error, setError] = useState<string | null>(null);
  const navigate = useNavigate();
  const navigatedRef = useRef(false);

  useWebSocket(
    "/matching/",
    (data) => {
      if (data.type === "match_found" && !navigatedRef.current) {
        navigatedRef.current = true;
        setStatus("matched");
        navigate(`/chat/${data.conversation_id}`);
      }
    },
    status === "waiting"
  );

  const start = useCallback(async () => {
    setError(null);
    navigatedRef.current = false;
    try {
      const result = await matchingService.startMatching();
      if (result.matched) {
        navigatedRef.current = true;
        setStatus("matched");
        navigate(`/chat/${result.conversation_id}`);
      } else {
        setStatus("waiting");
      }
    } catch (err) {
      setStatus("error");
      setError("Could not start matching. Please try again.");
    }
  }, [navigate]);

  const cancel = useCallback(async () => {
    navigatedRef.current = true;
    setStatus("idle");
    try {
      await matchingService.cancelMatching();
    } catch {
      // best effort
    }
  }, []);

  return { status, error, start, cancel };
}
