import { api } from "./api";
import type { Goal, LinkedCard, Paginated, Payment } from "../types";

export async function listGoals(): Promise<Goal[]> {
  const { data } = await api.get<Paginated<Goal> | Goal[]>("/goals/");
  return Array.isArray(data) ? data : data.results;
}

export async function getGoal(slugOrId: string | number): Promise<Goal> {
  const { data } = await api.get<Goal>(`/goals/${slugOrId}/`);
  return data;
}

export interface CreateGoalPayload {
  title: string;
  description: string;
  target_amount: string;
  currency: string;
  deadline?: string | null;
  image?: File | null;
}

export async function createGoal(payload: CreateGoalPayload): Promise<Goal> {
  const form = new FormData();
  Object.entries(payload).forEach(([key, value]) => {
    if (value === undefined || value === null) return;
    if (key === "image" && value instanceof File) {
      form.append("image", value);
    } else if (key !== "image") {
      form.append(key, String(value));
    }
  });
  const { data } = await api.post<Goal>("/goals/", form, {
    headers: { "Content-Type": "multipart/form-data" },
  });
  return data;
}

export interface DepositPayload {
  amount: string;
  provider: string;
}

export interface DepositResponse {
  payment: Payment;
  provider: string;
  redirect_url: string | null;
  payload: Record<string, unknown> | null;
}

export async function depositToGoal(goalId: number, payload: DepositPayload): Promise<DepositResponse> {
  const { data } = await api.post<DepositResponse>(`/goals/${goalId}/deposit/`, payload);
  return data;
}

export interface WithdrawPayload {
  amount?: string;
  reason?: string;
  linked_card_id?: number;
}

export interface WithdrawResponse {
  payment: Payment;
  provider: string;
  payload: Record<string, unknown> | null;
}

export async function withdrawFromGoal(goalId: number, payload: WithdrawPayload): Promise<WithdrawResponse> {
  const { data } = await api.post<WithdrawResponse>(`/goals/${goalId}/withdraw/`, payload);
  return data;
}

export async function getPayment(paymentId: number): Promise<Payment> {
  const { data } = await api.get<Payment>(`/payments/${paymentId}/`);
  return data;
}

/**
 * DEBUG-only convenience: without real Click/Payme/Uzum merchant sandbox
 * credentials, nothing will call our webhooks back for real. This hits a
 * backend endpoint that stands in for that callback -- but still only
 * transitions the payment through the same idempotent `confirm_payment`
 * service a genuine webhook uses. The frontend never marks a payment paid
 * directly; see `getPayment` polling below for the real backend-confirmed
 * status the UI actually renders.
 */
export async function simulateProviderCallback(paymentId: number): Promise<void> {
  await api.post(`/payments/${paymentId}/simulate/`);
}

export async function listLinkedCards(): Promise<LinkedCard[]> {
  const { data } = await api.get<Paginated<LinkedCard> | LinkedCard[]>("/payments/cards/");
  return Array.isArray(data) ? data : data.results;
}

export interface AddCardPayload {
  brand: string;
  last4: string;
  is_default?: boolean;
}

export async function addLinkedCard(payload: AddCardPayload): Promise<LinkedCard> {
  const { data } = await api.post<LinkedCard>("/payments/cards/", payload);
  return data;
}

export async function deleteLinkedCard(cardId: number): Promise<void> {
  await api.delete(`/payments/cards/${cardId}/`);
}

export interface DashboardOverview {
  total_goals: number;
  active_goals: number;
  total_saved: string;
  total_deposits: number;
}

export async function getDashboardOverview(): Promise<DashboardOverview> {
  const { data } = await api.get<DashboardOverview>("/dashboard/");
  return data;
}

export async function getDashboardGoals(): Promise<Goal[]> {
  const { data } = await api.get<Paginated<Goal> | Goal[]>("/dashboard/goals/");
  return Array.isArray(data) ? data : data.results;
}

export interface DashboardAnalytics {
  goals: { slug: string; title: string; current_amount: string; target_amount: string; progress: number; created_at: string }[];
  recent_payments: Payment[];
}

export async function getDashboardAnalytics(): Promise<DashboardAnalytics> {
  const { data } = await api.get<DashboardAnalytics>("/dashboard/analytics/");
  return data;
}

export async function getDashboardPayments(): Promise<Payment[]> {
  const { data } = await api.get<Paginated<Payment> | Payment[]>("/dashboard/payments/");
  return Array.isArray(data) ? data : data.results;
}
