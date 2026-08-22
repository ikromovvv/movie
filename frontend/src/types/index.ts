export type Currency = "UZS" | "USD" | "EUR";

export type CampaignStatus = "draft" | "active" | "completed" | "expired" | "blocked" | "cancelled";

export type Category =
  | "medical"
  | "education"
  | "animals"
  | "emergency"
  | "community"
  | "creative"
  | "sport"
  | "other";

export type PaymentProviderCode = "click" | "payme" | "uzum" | "bank_card";

export interface User {
  id: number;
  username: string;
  first_name: string;
  last_name: string;
  email: string;
  avatar: string | null;
  date_joined: string;
}

export interface Campaign {
  id: number;
  slug: string;
  title: string;
  description?: string;
  image: string | null;
  goal_amount: string;
  currency: Currency;
  collected_amount: string;
  progress: number;
  donors_count: number;
  deadline: string | null;
  status: CampaignStatus;
  category: Category;
  is_verified: boolean;
  allow_anonymous?: boolean;
  show_donors?: boolean;
  show_collected_amount?: boolean;
  allow_comments?: boolean;
  owner: User;
  is_expired?: boolean;
  created_at: string;
  updated_at?: string;
}

export interface Donation {
  id: number;
  amount: string;
  currency: Currency;
  display_name: string;
  is_anonymous: boolean;
  message: string;
  status: "pending" | "paid" | "failed" | "refunded";
  created_at: string;
}

export interface Payment {
  id: number;
  donation: number;
  provider: PaymentProviderCode;
  provider_transaction_id: string | null;
  amount: string;
  currency: Currency;
  status: "pending" | "processing" | "paid" | "failed" | "cancelled" | "refunded";
  created_at: string;
  paid_at: string | null;
}

export interface Comment {
  id: number;
  campaign: number;
  user: User;
  text: string;
  created_at: string;
}

export interface SiteStats {
  total_campaigns: number;
  total_collected_uzs: string;
  total_users: number;
  total_donations: number;
}

export interface Paginated<T> {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
}
