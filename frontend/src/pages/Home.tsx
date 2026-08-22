import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { Circle, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { useAuth } from "@/hooks/useAuth";
import * as chatService from "@/services/chat";

export default function Home() {
  const navigate = useNavigate();
  const { isAuthenticated } = useAuth();
  const [onlineCount, setOnlineCount] = useState<number | null>(null);
  const [howItWorksOpen, setHowItWorksOpen] = useState(false);

  useEffect(() => {
    if (!isAuthenticated) return;
    let cancelled = false;
    const load = () =>
      chatService.listOnlineUsers().then((users) => {
        if (!cancelled) setOnlineCount(users.length);
      }).catch(() => {});
    load();
    const interval = setInterval(load, 15000);
    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [isAuthenticated]);

  const handleStart = () => {
    navigate(isAuthenticated ? "/discover" : "/login");
  };

  return (
    <div className="flex-1 flex flex-col items-center justify-center px-6 py-20 text-center gap-8">
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="max-w-xl flex flex-col items-center gap-6"
      >
        <span className="text-xs uppercase tracking-widest text-accent font-medium">
          Online Kapilka
        </span>
        <h1 className="text-3xl sm:text-5xl font-semibold text-primary leading-tight">
          Talk to someone new.
          <br />
          Real people. Real conversations.
        </h1>
        <p className="text-secondary text-base sm:text-lg max-w-md">
          No complicated setup. Jump into an anonymous 1-to-1 chat in seconds.
        </p>

        <div className="flex items-center gap-3 flex-wrap justify-center mt-2">
          <Button size="lg" onClick={handleStart}>
            Start chatting <ArrowRight size={16} />
          </Button>
          <Button size="lg" variant="secondary" onClick={() => setHowItWorksOpen((v) => !v)}>
            How it works
          </Button>
        </div>

        {isAuthenticated && (
          <div className="flex items-center gap-2 text-sm text-secondary mt-2">
            <Circle size={8} className="fill-accent text-accent animate-pulse-soft" />
            {onlineCount === null ? "Loading…" : `${onlineCount} people online`}
          </div>
        )}

        {howItWorksOpen && (
          <motion.ol
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            className="text-sm text-secondary text-left max-w-sm bg-surface border border-border rounded-md p-5 flex flex-col gap-2 mt-2"
          >
            <li>1. Go anonymous or create an account.</li>
            <li>2. Tap Start chatting to enter the matching queue.</li>
            <li>3. Get paired instantly with someone new.</li>
            <li>4. Chat in real time — leave anytime.</li>
          </motion.ol>
        )}
      </motion.div>
    </div>
  );
}
