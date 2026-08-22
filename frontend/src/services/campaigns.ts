import { api } from "./api";
import type { Campaign, Comment, Donation, Paginated, SiteStats } from "../types";

export interface CampaignListParams {
  search?: string;
  category?: string;
  sort?: "newest" | "popular" | "almost_completed" | "ending_soon";
  page?: number;
}

export async function listCampaigns(params: CampaignListParams = {}): Promise<Paginated<Campaign>> {
  const { data } = await api.get<Paginated<Campaign>>("/campaigns/", { params });
  return data;
}

export async function getCampaign(slugOrId: string | number): Promise<Campaign> {
  const { data } = await api.get<Campaign>(`/campaigns/${slugOrId}/`);
  return data;
}

export interface CreateCampaignPayload {
  title: string;
  description: string;
  goal_amount: string;
  currency: string;
  deadline?: string | null;
  category: string;
  allow_anonymous: boolean;
  show_donors: boolean;
  show_collected_amount: boolean;
  allow_comments: boolean;
  image?: File | null;
}

export async function createCampaign(payload: CreateCampaignPayload): Promise<Campaign> {
  const form = new FormData();
  Object.entries(payload).forEach(([key, value]) => {
    if (value === undefined || value === null) return;
    if (key === "image" && value instanceof File) {
      form.append("image", value);
    } else if (key !== "image") {
      form.append(key, String(value));
    }
  });
  const { data } = await api.post<Campaign>("/campaigns/", form, {
    headers: { "Content-Type": "multipart/form-data" },
  });
  return data;
}

export async function getCampaignDonations(campaignId: number): Promise<Donation[]> {
  const { data } = await api.get<Paginated<Donation> | Donation[]>(`/campaigns/${campaignId}/donations/`);
  return Array.isArray(data) ? data : data.results;
}

export async function getCampaignComments(campaignId: number): Promise<Comment[]> {
  const { data } = await api.get<Paginated<Comment> | Comment[]>(`/campaigns/${campaignId}/comments/`);
  return Array.isArray(data) ? data : data.results;
}

export async function postComment(campaignId: number, text: string): Promise<Comment> {
  const { data } = await api.post<Comment>(`/campaigns/${campaignId}/comments/`, { text });
  return data;
}

export async function deleteComment(commentId: number): Promise<void> {
  await api.delete(`/comments/${commentId}/`);
}

export interface DonatePayload {
  amount: string;
  provider: string;
  donor_name?: string;
  is_anonymous: boolean;
  message?: string;
}

export interface DonateResponse {
  donation_id: number;
  payment: { id: number; provider: string; status: string; amount: string };
  provider: string;
  redirect_url: string | null;
  payload: Record<string, unknown> | null;
}

export async function donateToCampaign(campaignId: number, payload: DonatePayload): Promise<DonateResponse> {
  const { data } = await api.post<DonateResponse>(`/campaigns/${campaignId}/donate/`, payload);
  return data;
}

export async function getSiteStats(): Promise<SiteStats> {
  const { data } = await api.get<SiteStats>("/stats/");
  return data;
}

export async function getPayment(paymentId: number) {
  const { data } = await api.get(`/payments/${paymentId}/`);
  return data;
}

/**
 * DEBUG-only convenience: without real Click/Payme/Uzum merchant sandbox
 * credentials, nothing will call our webhooks back for real. This hits a
 * backend endpoint that stands in for that callback -- but still only
 * transitions the donation through the same idempotent `confirm_payment`
 * service a genuine webhook uses. The frontend never marks a donation
 * paid directly; see `getPayment` polling below for the real
 * backend-confirmed status the UI actually renders.
 */
export async function simulateProviderCallback(paymentId: number): Promise<void> {
  await api.post(`/payments/${paymentId}/simulate/`);
}

export interface DashboardOverview {
  total_campaigns: number;
  active_campaigns: number;
  total_collected: string;
  total_donations: number;
}

export async function getDashboardOverview(): Promise<DashboardOverview> {
  const { data } = await api.get<DashboardOverview>("/dashboard/");
  return data;
}

export async function getDashboardCampaigns(): Promise<Campaign[]> {
  const { data } = await api.get<Paginated<Campaign> | Campaign[]>("/dashboard/campaigns/");
  return Array.isArray(data) ? data : data.results;
}

export interface DashboardAnalytics {
  campaigns: { slug: string; title: string; collected_amount: string; goal_amount: string; progress: number; created_at: string }[];
  recent_donations: Donation[];
}

export async function getDashboardAnalytics(): Promise<DashboardAnalytics> {
  const { data } = await api.get<DashboardAnalytics>("/dashboard/analytics/");
  return data;
}

export async function getDashboardPayments() {
  const { data } = await api.get("/dashboard/payments/");
  return Array.isArray(data) ? data : data.results;
}
