import { useCallback, useEffect, useRef, useState } from "react";
import { useWebSocket } from "./useWebSocket";
import { useChatStore } from "@/store/chatStore";
import { useAuthStore } from "@/store/authStore";
import * as chatService from "@/services/chat";
import type { Message } from "@/types/message";

const TYPING_DEBOUNCE_MS = 1500;

export function useChat(conversationId: number | null) {
  const [isLoading, setIsLoading] = useState(true);
  const [conversationClosed, setConversationClosed] = useState<number | null>(null);
  const currentUserId = useAuthStore((s) => s.user?.id);

  const messages = useChatStore((s) =>
    conversationId ? s.messagesByConversation[conversationId] || [] : []
  );
  const typingUserIds = useChatStore((s) =>
    conversationId ? Array.from(s.typingUsers[conversationId] || []) : []
  );
  const { setMessages, addMessage, markMessageDeleted, setTyping } = useChatStore();

  const typingTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isTypingSent = useRef(false);

  const { send } = useWebSocket(
    conversationId ? `/chat/${conversationId}/` : null,
    (data) => {
      if (!conversationId) return;
      switch (data.type) {
        case "message":
          addMessage(conversationId, data.message as Message);
          break;
        case "typing_start":
          setTyping(conversationId, data.user_id, true);
          break;
        case "typing_stop":
          setTyping(conversationId, data.user_id, false);
          break;
        case "message_deleted":
          markMessageDeleted(conversationId, data.message_id);
          break;
        case "conversation_closed":
          setConversationClosed(data.left_user_id);
          break;
        default:
          break;
      }
    },
    !!conversationId
  );

  useEffect(() => {
    if (!conversationId) return;
    let cancelled = false;
    setIsLoading(true);
    setConversationClosed(null);
    chatService
      .listMessages(conversationId)
      .then((page) => {
        if (!cancelled) setMessages(conversationId, page.results);
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [conversationId, setMessages]);

  const sendMessage = useCallback(
    (content: string) => {
      const trimmed = content.trim();
      if (!trimmed) return;
      send({ type: "message", content: trimmed });
      if (isTypingSent.current) {
        send({ type: "typing_stop" });
        isTypingSent.current = false;
      }
      if (typingTimeout.current) clearTimeout(typingTimeout.current);
    },
    [send]
  );

  const notifyTyping = useCallback(() => {
    if (!isTypingSent.current) {
      send({ type: "typing_start" });
      isTypingSent.current = true;
    }
    if (typingTimeout.current) clearTimeout(typingTimeout.current);
    typingTimeout.current = setTimeout(() => {
      send({ type: "typing_stop" });
      isTypingSent.current = false;
    }, TYPING_DEBOUNCE_MS);
  }, [send]);

  const deleteMessage = useCallback(
    async (messageId: number) => {
      if (!conversationId) return;
      await chatService.deleteMessage(messageId);
      markMessageDeleted(conversationId, messageId);
    },
    [conversationId, markMessageDeleted]
  );

  const otherTypingUserIds = typingUserIds.filter((id) => id !== currentUserId);

  return {
    messages,
    isLoading,
    isOtherTyping: otherTypingUserIds.length > 0,
    conversationClosed,
    sendMessage,
    notifyTyping,
    deleteMessage,
  };
}
