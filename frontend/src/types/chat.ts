import type { Message } from "./message";
import type { PublicUser } from "./user";

export interface ConversationParticipant {
  id: number;
  user: PublicUser;
  joined_at: string;
  left_at: string | null;
  is_active: boolean;
}

export interface Conversation {
  id: number;
  created_at: string;
  updated_at: string;
  is_active: boolean;
  participants: ConversationParticipant[];
  other_participant: PublicUser | null;
  last_message: Message | null;
  unread_count: number;
}

export interface PaginatedResponse<T> {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
}

export type MatchStartResponse =
  | { matched: true; conversation_id: number }
  | { matched: false; status: "waiting" };
