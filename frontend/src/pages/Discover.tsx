import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { Shuffle } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { MatchingOverlay } from "@/components/matching/MatchingOverlay";
import { OnlineUserList } from "@/components/users/OnlineUserList";
import { useMatching } from "@/hooks/useMatching";
import * as chatService from "@/services/chat";
import type { PublicUser } from "@/types/user";

export default function Discover() {
  const navigate = useNavigate();
  const { status, error, start, cancel } = useMatching();
  const [onlineUsers, setOnlineUsers] = useState<PublicUser[]>([]);
  const [loadingUsers, setLoadingUsers] = useState(true);

  useEffect(() => {
    let cancelled = false;
    const load = () =>
      chatService
        .listOnlineUsers()
        .then((users) => {
          if (!cancelled) setOnlineUsers(users);
        })
        .finally(() => {
          if (!cancelled) setLoadingUsers(false);
        });
    load();
    const interval = setInterval(load, 15000);
    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, []);

  const handleChatWithUser = async (user: PublicUser) => {
    const conversation = await chatService.startDirectConversation(user.id);
    navigate(`/chat/${conversation.id}`);
  };

  return (
    <div className="flex-1 max-w-2xl w-full mx-auto px-4 py-8 flex flex-col gap-8">
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        className="bg-surface border border-border rounded-lg p-8 flex flex-col items-center text-center gap-4"
      >
        <div className="w-14 h-14 rounded-full bg-accent-soft border border-accent/30 flex items-center justify-center">
          <Shuffle size={22} className="text-accent" />
        </div>
        <div>
          <h2 className="text-lg font-semibold text-primary">Ready to meet someone new?</h2>
          <p className="text-sm text-muted mt-1">
            We&rsquo;ll match you with a random person for a 1-to-1 chat.
          </p>
        </div>
        {error && <p className="text-sm text-red-400">{error}</p>}
        <Button size="lg" onClick={start}>
          Start conversation
        </Button>
      </motion.div>

      <div>
        <h3 className="text-sm font-medium text-secondary mb-3">Online now</h3>
        <OnlineUserList users={onlineUsers} isLoading={loadingUsers} onChat={handleChatWithUser} />
      </div>

      {status === "waiting" && <MatchingOverlay onCancel={cancel} />}
    </div>
  );
}
