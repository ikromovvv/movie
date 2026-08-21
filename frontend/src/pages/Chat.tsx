import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { ChatHeader } from "@/components/chat/ChatHeader";
import { MessageList } from "@/components/chat/MessageList";
import { ChatInput } from "@/components/chat/ChatInput";
import { useChat } from "@/hooks/useChat";
import { useAuth } from "@/hooks/useAuth";
import * as chatService from "@/services/chat";
import * as matchingService from "@/services/matching";
import type { Conversation } from "@/types/chat";

export default function Chat() {
  const { id } = useParams();
  const conversationId = id ? Number(id) : null;
  const navigate = useNavigate();
  const { user } = useAuth();

  const [conversation, setConversation] = useState<Conversation | null>(null);
  const [loadingConversation, setLoadingConversation] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const { messages, isOtherTyping, conversationClosed, sendMessage, notifyTyping, deleteMessage } =
    useChat(conversationId);

  useEffect(() => {
    if (!conversationId) return;
    let cancelled = false;
    setLoadingConversation(true);
    setLoadError(null);
    chatService
      .getConversation(conversationId)
      .then((data) => {
        if (!cancelled) setConversation(data);
      })
      .catch(() => {
        if (!cancelled) setLoadError("This conversation is not available.");
      })
      .finally(() => {
        if (!cancelled) setLoadingConversation(false);
      });
    return () => {
      cancelled = true;
    };
  }, [conversationId]);

  const handleLeave = async () => {
    if (!conversationId) return;
    try {
      await chatService.leaveConversation(conversationId);
    } finally {
      navigate("/discover");
    }
  };

  const handleFindSomeoneElse = async () => {
    if (!conversationId) return;
    try {
      await chatService.leaveConversation(conversationId);
    } finally {
      const result = await matchingService.startMatching();
      if (result.matched) {
        navigate(`/chat/${result.conversation_id}`, { replace: true });
      } else {
        navigate("/discover");
      }
    }
  };

  if (!conversationId) {
    return null;
  }

  if (loadingConversation) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <div className="w-8 h-8 rounded-full border-2 border-border border-t-accent animate-spin" />
      </div>
    );
  }

  if (loadError || !conversation) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center gap-3 px-4 text-center">
        <p className="text-primary font-medium">{loadError || "Conversation not found."}</p>
        <button onClick={() => navigate("/discover")} className="text-accent text-sm hover:underline">
          Back to Discover
        </button>
      </div>
    );
  }

  const otherUser = conversation.other_participant;
  const disabled = conversationClosed !== null || !conversation.is_active;

  return (
    <div className="flex-1 flex flex-col h-[calc(100vh-0px)] md:h-[calc(100vh-65px)]">
      <ChatHeader
        otherUser={otherUser}
        conversationId={conversationId}
        onLeave={handleLeave}
        onFindSomeoneElse={handleFindSomeoneElse}
      />

      {conversationClosed !== null && (
        <div className="bg-surface border-b border-border text-center text-xs text-muted py-2 px-4">
          The other person left this conversation.
        </div>
      )}

      <MessageList
        messages={messages}
        currentUserId={user?.id}
        onDelete={deleteMessage}
        isOtherTyping={isOtherTyping}
        otherUserName={otherUser?.display_name || otherUser?.username || "They"}
      />

      <ChatInput onSend={sendMessage} onTyping={notifyTyping} disabled={disabled} />
    </div>
  );
}
