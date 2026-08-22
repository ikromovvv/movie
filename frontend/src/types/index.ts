export type Currency = "UZS" | "USD" | "EUR";

export type GoalStatus = "active" | "completed" | "withdrawn" | "cancelled";

export type PaymentProviderCode = "click" | "payme" | "uzum" | "bank_card";
export type PaymentType = "deposit" | "withdrawal";
export type PaymentStatus = "pending" | "processing" | "paid" | "failed" | "cancelled" | "refunded";
export type CardBrand = "visa" | "mastercard" | "uzcard" | "humo" | "other";

export interface User {
  id: number;
  username: string;
  first_name: string;
  last_name: string;
  email: string;
  avatar: string | null;
  date_joined: string;
}

export interface Goal {
  id: number;
  slug: string;
  title: string;
  description?: string;
  image: string | null;
  target_amount: string;
  currency: Currency;
  current_amount: string;
  progress: number;
  deadline: string | null;
  status: GoalStatus;
  is_past_deadline?: boolean;
  auto_withdrawn_at?: string | null;
  owner: User;
  created_at: string;
  updated_at?: string;
}

export interface LinkedCard {
  id: number;
  brand: CardBrand;
  last4: string;
  masked_display: string;
  is_default: boolean;
  created_at: string;
}

export interface Payment {
  id: number;
  goal: number;
  type: PaymentType;
  linked_card: number | null;
  provider: PaymentProviderCode;
  provider_transaction_id: string | null;
  amount: string;
  currency: Currency;
  status: PaymentStatus;
  reason: string;
  is_auto: boolean;
  created_at: string;
  paid_at: string | null;
}

export interface Paginated<T> {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
}
