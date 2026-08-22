import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Search } from "lucide-react";
import { Avatar } from "@/components/ui/Avatar";
import * as chatService from "@/services/chat";
import type { Conversation } from "@/types/chat";
import { formatRelativeTime } from "@/utils/formatDate";

export default function Messages() {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [search, setSearch] = useState("");
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    setIsLoading(true);
    const timeout = setTimeout(() => {
      chatService
        .listConversations(search)
        .then((data) => {
          if (!cancelled) setConversations(data);
        })
        .finally(() => {
          if (!cancelled) setIsLoading(false);
        });
    }, 250);
    return () => {
      cancelled = true;
      clearTimeout(timeout);
    };
  }, [search]);

  return (
    <div className="flex-1 max-w-2xl w-full mx-auto px-4 py-6 flex flex-col gap-5">
      <h1 className="text-lg font-semibold text-primary">Messages</h1>

      <div className="relative">
        <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search conversations…"
          className="w-full bg-surface border border-border rounded-md pl-9 pr-3 py-2.5 text-sm text-primary placeholder:text-muted focus:outline-none focus:border-accent/60"
        />
      </div>

      {isLoading ? (
        <div className="flex flex-col gap-2">
          {[...Array(3)].map((_, i) => (
            <div key={i} className="h-16 rounded-md bg-surface border border-border animate-pulse" />
          ))}
        </div>
      ) : conversations.length === 0 ? (
        <p className="text-sm text-muted text-center py-10">
          No conversations yet. Head to Discover to start chatting.
        </p>
      ) : (
        <div className="flex flex-col gap-1">
          {conversations.map((conv) => (
            <Link
              key={conv.id}
              to={`/chat/${conv.id}`}
              className="flex items-center gap-3 p-3 rounded-md hover:bg-surface transition-colors"
            >
              <Avatar
                name={conv.other_participant?.display_name || conv.other_participant?.username || "?"}
                src={conv.other_participant?.avatar}
                online={conv.other_participant?.is_online}
                showStatus
              />
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-medium text-primary truncate">
                    {conv.other_participant?.display_name || conv.other_participant?.username || "Stranger"}
                  </p>
                  <span className="text-[11px] text-muted shrink-0">
                    {formatRelativeTime(conv.last_message?.created_at ?? conv.updated_at)}
                  </span>
                </div>
                <p className="text-xs text-muted truncate">
                  {conv.last_message
                    ? conv.last_message.is_deleted
                      ? "Message deleted"
                      : conv.last_message.content
                    : "No messages yet"}
                </p>
              </div>
              {conv.unread_count > 0 && (
                <span className="w-5 h-5 rounded-full bg-accent text-black text-[11px] font-semibold flex items-center justify-center shrink-0">
                  {conv.unread_count}
                </span>
              )}
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
