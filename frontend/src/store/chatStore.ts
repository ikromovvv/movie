import { create } from "zustand";
import type { Message } from "@/types/message";

interface ChatState {
  messagesByConversation: Record<number, Message[]>;
  typingUsers: Record<number, Set<number>>;
  setMessages: (conversationId: number, messages: Message[]) => void;
  addMessage: (conversationId: number, message: Message) => void;
  updateMessage: (conversationId: number, message: Message) => void;
  markMessageDeleted: (conversationId: number, messageId: number) => void;
  setTyping: (conversationId: number, userId: number, isTyping: boolean) => void;
  clearConversation: (conversationId: number) => void;
}

export const useChatStore = create<ChatState>((set, get) => ({
  messagesByConversation: {},
  typingUsers: {},
  setMessages: (conversationId, messages) =>
    set((state) => ({
      messagesByConversation: { ...state.messagesByConversation, [conversationId]: messages },
    })),
  addMessage: (conversationId, message) =>
    set((state) => {
      const existing = state.messagesByConversation[conversationId] || [];
      if (existing.some((m) => m.id === message.id)) return state;
      return {
        messagesByConversation: {
          ...state.messagesByConversation,
          [conversationId]: [...existing, message],
        },
      };
    }),
  updateMessage: (conversationId, message) =>
    set((state) => {
      const existing = state.messagesByConversation[conversationId] || [];
      return {
        messagesByConversation: {
          ...state.messagesByConversation,
          [conversationId]: existing.map((m) => (m.id === message.id ? message : m)),
        },
      };
    }),
  markMessageDeleted: (conversationId, messageId) =>
    set((state) => {
      const existing = state.messagesByConversation[conversationId] || [];
      return {
        messagesByConversation: {
          ...state.messagesByConversation,
          [conversationId]: existing.map((m) =>
            m.id === messageId ? { ...m, is_deleted: true, content: "Message deleted" } : m
          ),
        },
      };
    }),
  setTyping: (conversationId, userId, isTyping) => {
    const state = get();
    const current = new Set(state.typingUsers[conversationId] || []);
    if (isTyping) current.add(userId);
    else current.delete(userId);
    set({ typingUsers: { ...state.typingUsers, [conversationId]: current } });
  },
  clearConversation: (conversationId) =>
    set((state) => {
      const next = { ...state.messagesByConversation };
      delete next[conversationId];
      return { messagesByConversation: next };
    }),
}));
