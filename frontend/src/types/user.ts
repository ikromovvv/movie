export interface PublicUser {
  id: number;
  username: string;
  display_name: string;
  avatar: string;
  bio: string;
  is_anonymous_user: boolean;
  is_online: boolean;
  last_seen: string | null;
  age: number | null;
  country: string;
}

export interface Me extends PublicUser {
  email: string;
  allow_anonymous_chats: boolean;
  show_online_status: boolean;
  allow_messages_from_strangers: boolean;
  date_joined: string;
  conversations_count: number;
}

export interface AuthTokens {
  access: string;
  refresh: string;
}

export interface AuthResponse extends AuthTokens {
  user: Me;
}
