import type { PublicUser } from "./user";

export interface Message {
  id: number;
  conversation: number;
  sender: PublicUser;
  content: string;
  is_read: boolean;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
  is_deleted: boolean;
}
