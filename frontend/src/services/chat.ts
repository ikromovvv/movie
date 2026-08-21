import { api } from "./api";
import type { Conversation, PaginatedResponse } from "@/types/chat";
import type { Message } from "@/types/message";
import type { PublicUser } from "@/types/user";

export async function listConversations(search = ""): Promise<Conversation[]> {
  const { data } = await api.get<PaginatedResponse<Conversation>>("/conversations/", {
    params: search ? { search } : {},
  });
  return data.results;
}

export async function getConversation(id: number | string): Promise<Conversation> {
  const { data } = await api.get<Conversation>(`/conversations/${id}/`);
  return data;
}

export async function leaveConversation(id: number | string): Promise<void> {
  await api.delete(`/conversations/${id}/`);
}

export async function startDirectConversation(userId: number): Promise<Conversation> {
  const { data } = await api.post<Conversation>("/conversations/", { user_id: userId });
  return data;
}

export async function listMessages(
  conversationId: number | string,
  offset = 0
): Promise<PaginatedResponse<Message>> {
  const { data } = await api.get<PaginatedResponse<Message>>(
    `/conversations/${conversationId}/messages/`,
    { params: { limit: 30, offset } }
  );
  return data;
}

export async function sendMessage(
  conversationId: number | string,
  content: string
): Promise<Message> {
  const { data } = await api.post<Message>(`/conversations/${conversationId}/messages/`, {
    content,
  });
  return data;
}

export async function deleteMessage(messageId: number): Promise<void> {
  await api.delete(`/messages/${messageId}/`);
}

export async function listOnlineUsers(): Promise<PublicUser[]> {
  const { data } = await api.get<PaginatedResponse<PublicUser>>("/users/online/");
  return data.results;
}

export async function blockUser(userId: number): Promise<void> {
  await api.post(`/users/${userId}/block/`);
}

export async function reportUser(
  userId: number,
  payload: { reason: string; description?: string; conversation_id?: number }
): Promise<void> {
  await api.post(`/users/${userId}/report/`, payload);
}
