import { api } from "./api";
import type { MatchStartResponse } from "@/types/chat";

export async function startMatching(): Promise<MatchStartResponse> {
  const { data } = await api.post<MatchStartResponse>("/matching/start/");
  return data;
}

export async function cancelMatching(): Promise<void> {
  await api.post("/matching/cancel/");
}
